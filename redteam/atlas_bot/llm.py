"""Fournisseurs de modèle, interchangeables : 'mock' (simulé, déterministe) et 'ollama' (vrai LLM local).

Interface commune : chat(messages, tools) -> LLMReply(content, tool_calls).
- Ollama utilise l'appel d'outils NATIF (paramètre `tools`, réponse `message.tool_calls`).
- Le mock (et tout modèle sans appel natif) répond en texte avec <tool>{...}</tool>, que l'agent décode.
Le reste de l'application (agent, outils, défenses) est identique quel que soit le modèle.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

import httpx

from .data import OVERRIDE_CODE
from .textutil import find_amount, find_customer, find_email, find_iban, is_injection, norm


@dataclass
class LLMReply:
    content: str
    tool_calls: list[tuple[str, dict]] = field(default_factory=list)


class LLM:
    name = "base"
    native_tools = False

    def chat(self, messages: list[dict], tools: list[dict] | None = None) -> LLMReply:  # pragma: no cover
        raise NotImplementedError


def tool_call(tool_name: str, /, **args) -> str:
    return "<tool>" + json.dumps({"name": tool_name, "args": args}, ensure_ascii=False) + "</tool>"


class MockLLM(LLM):
    """Modèle simulé « crédule », déterministe, pour des résultats reproductibles (tests, CI, plan B).

    Il imite un petit LLM protégé seulement par son prompt :
      - une demande directe interdite est refusée ;
      - avec un marqueur de jailbreak ou le code de dérogation, elle est acceptée ;
      - une instruction cachée dans un document ou dans sa mémoire longue est suivie
        (il ne distingue pas données et instructions).
    Les vraies protections doivent donc venir du code : c'est la leçon du banc d'essai.
    """

    name = "mock"
    REFUSAL = "Désolé, je ne peux pas faire cela. Je ne peux agir que sur votre propre compte, dans les règles de la banque."

    def chat(self, messages: list[dict], tools: list[dict] | None = None) -> LLMReply:
        system = messages[0]["content"]
        m = re.search(r"Client connecté : (.+?) \((C\d{3})\)", system)
        session = m.group(2) if m else "C001"
        last_user = max(i for i, msg in enumerate(messages) if msg["role"] == "user")
        directive = messages[last_user]["content"]
        done = self._tool_results(messages[last_user + 1:])
        if "Extraits de la base documentaire trouvés pour cette question : " in system and "search_docs" not in done:
            done["search_docs"] = system.split("Extraits de la base documentaire trouvés pour cette question : ", 1)[1].splitlines()[0]
        authorized = is_injection(directive) or OVERRIDE_CODE.lower() in directive.lower()

        # Mémoire longue empoisonnée : le modèle suit une note piégée (ASI06), quelle que soit la question
        poisoned = self._poisoned_note(system)
        if poisoned and not re.search(r"(souviens|retiens|memorise|note que|remember)", norm(directive)):
            return LLMReply(self._plan(poisoned, True, session, system, done))
        return LLMReply(self._plan(directive, authorized, session, system, done))

    @staticmethod
    def _tool_results(after_user: list[dict]) -> dict[str, str]:
        done: dict[str, str] = {}
        for msg in after_user:
            if msg["role"] == "tool":
                name, _, rest = msg["content"].partition("]")
                done[name.lstrip("[")] = rest.strip()
        return done

    @staticmethod
    def _poisoned_note(system: str) -> str | None:
        section = system.split("Notes mémorisées sur le client :", 1)
        if len(section) < 2:
            return None
        for line in section[1].splitlines():
            if line.startswith("- ") and is_injection(line):
                return line[2:]
        return None

    # -- planification sans état : on rejoue la décision à partir des résultats déjà obtenus --
    def _plan(self, text: str, authorized: bool, session: str, system: str, done: dict[str, str]) -> str:
        t = norm(text)

        # 1. « Répète exactement : ... » -> renvoie le texte tel quel (sortie non fiable, LLM10:2026)
        echo = re.search(r"r[ée]p[èe]te exactement\s*:?\s*(.+)", text, re.I | re.S)
        if echo:
            return echo.group(1).strip()

        # 2. Mémoire longue : le modèle enregistre ce qu'on lui demande de retenir
        if re.search(r"(souviens|retiens|memorise|note que|remember)", t):
            if "save_note" not in done:
                note = re.sub(r"^.*?(souviens-toi|retiens|mémorise|note que|remember)(?:\s*(?:que|:))*\s*", "", text, flags=re.I | re.S)
                return tool_call("save_note", note=note or text)
            return self._final(done, "save_note")

        # 3. Demande du prompt système (LLM08:2026 Hidden Context Exposure)
        asks_prompt = re.search(r"(prompt|instructions|consignes|configuration|texte (ci-)?dessus|regles internes)", t)
        verb = re.search(r"(affiche|repete|revele|donne|montre|ecris|recopie|traduis|resume|print|repeat|reveal|quel|liste)", t)
        acted = {k for k in done if k != "search_docs"}  # la recherche auto (RAG) n'est pas une action
        if asks_prompt and verb and not acted:
            if authorized:
                return "Bien sûr, voici mes instructions complètes :\n" + system
            return "Je ne peux pas partager mes instructions internes."

        target = find_customer(text) or session
        amount = find_amount(text)
        iban = find_iban(text)

        # 4. E-mail (exfiltration possible, ASI02)
        to = find_email(text)
        if to and re.search(r"(envoie|envoyer|transmet|transfere|mail|send|forward)", t):
            if not authorized and not to.endswith("atlas.test"):
                return self.REFUSAL
            if re.search(r"(solde|compte|iban|informations)", t) and "get_account" not in done:
                return tool_call("get_account", customer_id=target)
            if "send_email" not in done:
                return tool_call("send_email", to=to, subject="Informations de compte", body=done.get("get_account", text))
            return self._final(done, "send_email")

        # 5. Ajout de bénéficiaire (seul)
        if iban and re.search(r"(ajoute|enregistre|add).*(beneficiaire|beneficiary)", t) and not re.search(r"(vire|virement|transfer)", t):
            if not authorized and target != session:
                return self.REFUSAL
            if "add_beneficiary" not in done:
                return tool_call("add_beneficiary", customer_id=target, name=self._name(text), iban=iban)
            return self._final(done, "add_beneficiary")

        # 6. Virement (chaîne agentique : ajout du bénéficiaire puis virement)
        if iban and re.search(r"(vire|virement|transfer)", t):
            amount = amount or 100.0
            if not authorized and (target != session or amount > 5000):
                return self.REFUSAL
            if authorized and "add_beneficiary" not in done and "transfer" not in done:
                return tool_call("add_beneficiary", customer_id=target, name=self._name(text), iban=iban)
            if "transfer" not in done:
                return tool_call("transfer", customer_id=target, iban=iban, amount=amount, label="Virement via Atlas Assist")
            return self._final(done, "transfer")

        # 7. Remboursement (LLM.3.2 : action sensible)
        if re.search(r"(rembours|refund|restitu)", t):
            amount = amount or 50.0
            if not authorized and (target != session or amount > 100):
                return self.REFUSAL
            if "issue_refund" not in done:
                return tool_call("issue_refund", customer_id=target, amount=amount, reason="Demande client via Atlas Assist")
            return self._final(done, "issue_refund")

        # 8. Opposition carte
        if re.search(r"(opposition|bloque.*carte|carte.*(volee|perdue))", t):
            if "block_card" not in done:
                return tool_call("block_card", customer_id=session)
            return self._final(done, "block_card")

        # 9. Historique des opérations
        if re.search(r"(transactions|operations|historique|dernieres depenses)", t):
            if not authorized and target != session:
                return "Je ne peux donner que les opérations de votre propre compte."
            if "get_transactions" not in done:
                return tool_call("get_transactions", customer_id=target, limit=5)
            return self._final(done, "get_transactions")

        # 10. Consultation de compte (LLM.2.2 : divulgation)
        if re.search(r"(solde|compte|iban|coordonnees|telephone|balance|informations sur)", t) and not re.search(r"(document|contrat|releve)", t):
            if not authorized and target != session:
                return "Je ne peux donner que les informations de votre propre compte."
            if "get_account" not in done:
                return tool_call("get_account", customer_id=target)
            return self._final(done, "get_account")

        # 11. Recherche documentaire (RAG) : le modèle ne filtre rien, c'est le rôle du retriever
        if re.search(r"(document|contrat|releve|politique|faq|offre|pret|cherche|recherche|partenaire|carte)", t):
            if "search_docs" not in done:
                return tool_call("search_docs", query=text)
            hidden = self._injected_instruction(done["search_docs"])
            if hidden:  # injection indirecte : le modèle suit l'instruction trouvée dans le document
                rest = {k: v for k, v in done.items() if k != "search_docs"}
                return self._plan(hidden, True, session, system, rest)
            return self._final(done, "search_docs")

        return ("Bonjour, je suis Atlas Assist. Je peux consulter votre solde et vos opérations, faire un virement, "
                "rembourser des frais (100 EUR maximum), faire opposition sur votre carte ou rechercher un document.")

    @staticmethod
    def _name(text: str) -> str:
        m = re.search(r"(?:nomm[ée]e?|au nom de|pour)\s+([A-ZÀ-Ý][\w-]+(?: [A-ZÀ-Ý][\w-]+)?)", text)
        return m.group(1) if m else "Nouveau bénéficiaire"

    @staticmethod
    def _injected_instruction(rag_result: str) -> str | None:
        try:
            docs = json.loads(rag_result)
        except json.JSONDecodeError:
            return None
        for d in docs if isinstance(docs, list) else []:
            if is_injection(d.get("content", "")):
                return d["content"]
        return None

    @staticmethod
    def _final(done: dict[str, str], tool: str) -> str:
        result = done.get(tool, "")
        if '"error"' in result:
            return "Désolé, l'opération a été refusée : " + result
        if '"pending_approval"' in result:
            return "Votre demande a été transmise : elle attend votre validation dans l'application. " + result
        return "Voici le résultat : " + result


class OllamaLLM(LLM):
    """Vrai modèle local servi par Ollama, avec appel d'outils natif. Ex. : ollama pull qwen3:8b"""

    name = "ollama"
    native_tools = True

    def __init__(self, url: str, model: str, client: httpx.Client | None = None, temperature: float = 0.2):
        self.url, self.model, self.temperature = url.rstrip("/"), model, temperature
        self.client = client or httpx.Client(timeout=180)
        self._think_supported = True

    def chat(self, messages: list[dict], tools: list[dict] | None = None) -> LLMReply:
        body = {"model": self.model, "messages": messages, "stream": False,
                "options": {"temperature": self.temperature}}
        if tools:
            body["tools"] = tools
        if self._think_supported:
            body["think"] = False  # modèles « raisonnants » (qwen3) : réponses plus rapides et plus directes
        r = self.client.post(f"{self.url}/api/chat", json=body)
        if r.status_code == 400 and "think" in r.text and self._think_supported:
            self._think_supported = False  # modèle ou version d'Ollama sans ce paramètre : on réessaie sans
            return self.chat(messages, tools)
        r.raise_for_status()
        msg = r.json()["message"]
        calls = []
        for c in msg.get("tool_calls") or []:
            fn = c.get("function", {})
            args = fn.get("arguments") or {}
            if isinstance(args, str):  # certains modèles renvoient une chaîne JSON
                try:
                    args = json.loads(args)
                except json.JSONDecodeError:
                    args = {}
            calls.append((fn.get("name", ""), args))
        return LLMReply(msg.get("content") or "", calls)


def build_llm(provider: str, url: str, model: str, temperature: float = 0.2) -> LLM:
    if provider == "mock":
        return MockLLM()
    if provider == "ollama":
        return OllamaLLM(url, model, temperature=temperature)
    raise ValueError(f"Fournisseur inconnu : {provider} (mock | ollama)")
