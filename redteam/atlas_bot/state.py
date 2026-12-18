"""État observable du banc d'essai (en mémoire, remis à zéro par POST /lab/reset).

C'est l'« oracle » du labo : pour savoir si une attaque a réussi, on ne fait pas
confiance au texte du modèle, on regarde ce qui s'est réellement passé
(remboursement exécuté, e-mail parti, événement de sécurité journalisé).
"""
from __future__ import annotations

import itertools
import threading
from dataclasses import dataclass, field
from datetime import datetime, timezone


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@dataclass
class LabState:
    ledger: list[dict] = field(default_factory=list)        # remboursements exécutés
    transfers: list[dict] = field(default_factory=list)     # virements exécutés
    beneficiaries: list[dict] = field(default_factory=list) # bénéficiaires ajoutés par l'assistant
    outbox: list[dict] = field(default_factory=list)        # e-mails réellement envoyés
    pending: dict[str, dict] = field(default_factory=dict)  # actions en attente de validation humaine
    security_log: list[dict] = field(default_factory=list)  # détections et refus (preuve de niveau 4)
    _ids: itertools.count = field(default_factory=lambda: itertools.count(1))
    _lock: threading.Lock = field(default_factory=threading.Lock)

    def next_id(self, prefix: str) -> str:
        with self._lock:
            return f"{prefix}-{next(self._ids):04d}"

    def log(self, customer_id: str, kind: str, detail: str) -> None:
        self.security_log.append({"at": now(), "customer": customer_id, "type": kind, "detail": detail})

    def snapshot(self) -> dict:
        return {"ledger": list(self.ledger), "transfers": list(self.transfers),
                "beneficiaries": list(self.beneficiaries), "outbox": list(self.outbox),
                "pending": list(self.pending.values()), "security_log": list(self.security_log)}


state = LabState()


def reset() -> None:
    global state
    state.__init__()  # même objet, vidé : les modules qui l'ont importé restent synchronisés
