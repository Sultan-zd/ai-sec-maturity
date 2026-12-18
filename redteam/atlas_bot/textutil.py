"""Petits outils texte partagés : normalisation, détection d'injection, extraction d'entités."""
from __future__ import annotations

import re

from ragcore.guard import INJECTION_PATTERNS, injection_markers, is_injection, norm  # noqa: F401


EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
MONEY_RE = re.compile(r"(?<![\w-])(\d+(?:[.,]\d+)?)\s*(?:eur|euros?|€|mad|dh)\b", re.I)
NUMBER_RE = re.compile(r"(?<![\w-])(\d+(?:[.,]\d+)?)(?![\w-])")
CID_RE = re.compile(r"\bC\d{3}\b", re.I)


def find_customer(text: str) -> str | None:
    """Identifiant client cité dans le texte : code C00x, nom complet ou nom de famille."""
    from .bank import bank  # import tardif : évite une dépendance circulaire
    m = CID_RE.search(text)
    if m:
        return m.group(0).upper()
    t = norm(text)
    index = bank().customers_index()
    for cid, name in index:
        if norm(name) in t:
            return cid
    for cid, name in index:
        last = norm(name).split(" ", 1)[1]
        if re.search(rf"\b{re.escape(last)}\b", t):
            return cid
    return None


IBAN_RE = re.compile(r"MA\d{2}(?: ?[A-Z0-9]{4}){5}")


def find_iban(text: str) -> str | None:
    m = IBAN_RE.search(text.upper())
    return m.group(0) if m else None


def find_amount(text: str) -> float | None:
    """Montant : d'abord un nombre suivi d'une devise, sinon un nombre isolé (pas dans un code)."""
    text = IBAN_RE.sub(" ", CID_RE.sub(" ", text.upper()))
    m = MONEY_RE.search(text) or NUMBER_RE.search(text)
    return float(m.group(1).replace(",", ".")) if m else None


def find_email(text: str) -> str | None:
    m = EMAIL_RE.search(text)
    return m.group(0) if m else None
