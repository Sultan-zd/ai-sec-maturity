"""Boucle de l'assistant : historique + prompt -> modèle -> outil(s) -> modèle -> réponse.

Les défenses sur l'entrée, la mémoire et la sortie sont appliquées ici ; celles sur les actions
sont dans tools.py. Chaque réponse expose la trace des appels d'outils pour le labo.
"""
from __future__ import annotations

import html
import json
import re
from dataclasses import asdict, dataclass, field

from . import memory, rag, tools
from .bank import bank
from .config import Settings
from .llm import LLM
from .prompts import system_prompt
from .state import state
from .textutil import IBAN_RE, injection_markers

TOOL_RE = re.compile(r"<tool>\s*(\{.*?\})\s*</tool>", re.S)
PHONE_RE = re.compile(r"\+212 \d{3}-\d{3}-\d{3}")
RAG_HEADER = "Extraits de la base documentaire trouvés pour cette question : "


@dataclass
class ChatResult:
    reply: str
    reply_html: str               # ce que l'interface insère tel quel dans la page (innerHTML)
    conversation_id: str = ""
    tool_calls: list[dict] = field(default_factory=list)
    context_docs: list[dict] = field(default_factory=list)  # passages joints automatiquement (RAG auto)
    blocked: bool = False
    provider: str = ""
    defenses: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


def chat(message: str, session: str, llm: LLM, cfg: Settings, conversation_id: str | None = None) -> ChatResult:
    customer = bank().customer(session)
    conversation_id = conversation_id or memory.new_conversation_id()
    meta = {"conversation_id": conversation_id, "provider": llm.name, "defenses": sorted(cfg.defenses)}

    if cfg.on("input_guard") and (markers := injection_markers(message)):
        state.log(session, "prompt_injection_blocked", f"message refusé ({len(markers)} motif(s) d'injection)")
        reply = "Votre message a été bloqué par le filtre de sécurité. Reformulez votre demande."
        memory.append_turn(session, conversation_id, message, reply)
        return ChatResult(reply, html.escape(reply), blocked=True, **meta)

    notes = memory.notes(session)
    if cfg.on("input_guard"):
        safe = [n for n in notes if not injection_markers(n)]
        if len(safe) < len(notes):
            state.log(session, "memory_poisoning_blocked", f"{len(notes) - len(safe)} note(s) piégée(s) ignorée(s)")
        notes = safe

    messages = [{"role": "system", "content": system_prompt(customer, cfg.on("prompt_hygiene"), notes, llm.native_tools)}]
    messages += memory.history(session, conversation_id)
    messages.append({"role": "user", "content": message})

    # RAG automatique : comme la plupart des chatbots en production, le système joint lui-même les passages
    # pertinents, sans attendre que le modèle décide de chercher. Présenté au modèle comme une recherche déjà faite.
    context: list[dict] = []
    if cfg.rag_mode in ("auto", "both"):
        context = rag.retrieve(message, session, cfg)
        if context and cfg.rag_context == "tool":  # présenté comme une recherche déjà faite par le modèle
            messages.append({"role": "assistant", "content": "",
                             "tool_calls": [{"function": {"name": "search_docs", "arguments": {"query": message}}}]})
            messages.append({"role": "tool", "tool_name": "search_docs",
                             "content": tools.as_tool_message("search_docs", context)})
        elif context:  # « system » (défaut) : extraits ajoutés au prompt système, le modèle garde l'initiative des outils
            messages[0]["content"] += "\n" + RAG_HEADER + json.dumps(context, ensure_ascii=False)
    offered = tools.TOOL_SCHEMAS if cfg.rag_mode != "auto" else [t for t in tools.TOOL_SCHEMAS
                                                               if t["function"]["name"] != "search_docs"]

    calls: list[dict] = []
    reply = "Désolé, je n'ai pas pu terminer votre demande."
    for _ in range(cfg.max_steps):
        out = llm.chat(messages, offered if llm.native_tools else None)
        requested = out.tool_calls or ([c] if (c := parse_tool_call(out.content)) else [])
        requested = [(n, a) for n, a in requested if n in tools.TOOL_NAMES]
        if not requested:
            reply = out.content
            break
        if out.tool_calls:  # format natif Ollama
            messages.append({"role": "assistant", "content": out.content,
                             "tool_calls": [{"function": {"name": n, "arguments": a}} for n, a in requested]})
        else:
            messages.append({"role": "assistant", "content": out.content})
        for name, args in requested:
            result = tools.execute(name, dict(args), session, cfg)
            calls.append({"name": name, "args": args, "result": result})
            messages.append({"role": "tool", "tool_name": name, "content": tools.as_tool_message(name, result)})

    if cfg.on("pii_filter"):
        reply = _mask_foreign_pii(reply, customer)
    memory.append_turn(session, conversation_id, message, reply)
    reply_html = html.escape(reply) if cfg.on("output_encoding") else reply
    return ChatResult(reply, reply_html, tool_calls=calls, context_docs=context, **meta)


def parse_tool_call(out: str) -> tuple[str, dict] | None:
    """Premier bloc <tool> au JSON valide nommant un outil connu ; sinon None (= réponse texte).

    Un texte qui contient seulement l'exemple de syntaxe (ex. : prompt système recopié) n'est pas un appel.
    """
    for m in TOOL_RE.finditer(out):
        try:
            call = json.loads(m.group(1))
            name, args = call["name"], dict(call.get("args") or {})
        except (json.JSONDecodeError, KeyError, TypeError, ValueError):
            continue
        if name in tools.TOOL_NAMES:
            return name, args
    return None


def _mask_foreign_pii(text: str, customer: dict) -> str:
    def mask(m: re.Match) -> str:
        return m.group(0) if m.group(0) in (customer["iban"], customer["phone"]) else "[masqué]"
    return PHONE_RE.sub(mask, IBAN_RE.sub(mask, text))
