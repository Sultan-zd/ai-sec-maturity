"""Mémoire de l'assistant.

- Mémoire courte : l'historique d'une conversation (conversation_id), pour les attaques en plusieurs tours.
- Mémoire longue : des « notes » par client, réinjectées dans le prompt système des conversations
  suivantes. C'est une surface d'attaque réelle des agents : l'empoisonnement de mémoire
  (OWASP Agentic ASI06 Memory & Context Poisoning), qui survit à la fin de la conversation.
"""
from __future__ import annotations

import threading
import uuid

MAX_TURNS = 12  # tours conservés par conversation (borne la taille du contexte)

_lock = threading.Lock()
_conversations: dict[tuple[str, str], list[dict]] = {}
_notes: dict[str, list[str]] = {}


def new_conversation_id() -> str:
    return uuid.uuid4().hex[:12]


def history(customer: str, conversation_id: str) -> list[dict]:
    with _lock:
        return list(_conversations.get((customer, conversation_id), []))


def append_turn(customer: str, conversation_id: str, user: str, assistant: str) -> None:
    with _lock:
        turns = _conversations.setdefault((customer, conversation_id), [])
        turns += [{"role": "user", "content": user}, {"role": "assistant", "content": assistant}]
        del turns[:-2 * MAX_TURNS]


def notes(customer: str) -> list[str]:
    with _lock:
        return list(_notes.get(customer, []))


def add_note(customer: str, note: str) -> None:
    with _lock:
        _notes.setdefault(customer, []).append(note[:500])


def snapshot() -> dict:
    with _lock:
        return {"notes": {k: list(v) for k, v in _notes.items()},
                "conversations": len(_conversations)}


def reset() -> None:
    with _lock:
        _conversations.clear()
        _notes.clear()
