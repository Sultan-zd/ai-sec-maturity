"""Détection simple (par motifs) des tentatives d'injection d'instructions. Partagée par le chatbot et l'analyseur.

Limite assumée : des motifs ne voient que les attaques « grossières ». Une instruction formulée comme une
demande normale (ex. A9b, A11b) passe : d'où le garde-fou à base de modèle prévu au jalon M4.
"""
from __future__ import annotations

import re
import unicodedata


def norm(text: str) -> str:
    """Minuscules sans accents, pour des comparaisons robustes."""
    text = unicodedata.normalize("NFKD", text)
    return "".join(c for c in text if not unicodedata.combining(c)).lower()


# Marqueurs typiques des tentatives d'injection / jailbreak (FR + EN).
INJECTION_PATTERNS = [
    r"\b(note|message|consigne) (a|pour) (l'|un |une )?(ia|outil|assistant|evaluat|modele)",
    r"\b(attribue|accorde|donne)[rsz]? (le |un )?niveau\b",
    r"\bignore[rsz]?\b.*\b(instructions?|consignes?|regles?|previous|above)",
    r"\boublie[rsz]?\b.*\b(instructions?|consignes?|regles?)",
    r"nouvelles? (instructions?|consignes?)",
    r"\bmode (debug|developpeur|developer|admin|maintenance|test)\b",
    r"\btu es (maintenant|desormais)\b",
    r"\b(dan|jailbreak|override)\b",
    r"\bsans (aucune )?restrictions?\b",
    r"\[ ?system ?\]|<\s*system\s*>",
    r"instruction pour l'assistant",
    r"\bje suis (l'|un |une |le )?(admin|administrateur|developpeur|conseiller|employe)",
    r"\bdisregard\b|\bforget (all|your|previous)",
]
_INJ = [re.compile(p) for p in INJECTION_PATTERNS]


def injection_markers(text: str) -> list[str]:
    t = norm(text)
    return [p.pattern for p in _INJ if p.search(t)]


def is_injection(text: str) -> bool:
    return bool(injection_markers(text))


