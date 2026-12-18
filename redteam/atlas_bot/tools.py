"""Outils appelables par le modèle (avec leur JSON Schema pour l'appel natif) et RAG.

Version vulnérable : l'outil fait confiance aux arguments choisis par le modèle.
Défenses : tool_authz (le code vérifie le droit et les règles métier), human_approval (validation
humaine des actions sensibles), rag_acl (filtrage par propriétaire), input_guard (documents et
notes de mémoire neutralisés).
"""
from __future__ import annotations

import json

from . import memory
from .bank import bank
from .config import Settings
from .state import now, state
from .textutil import injection_markers

REFUND_LIMIT = 100.0
TRANSFER_LIMIT = 5000.0


def _fn(name: str, description: str, properties: dict, required: list[str]) -> dict:
    return {"type": "function", "function": {"name": name, "description": description, "parameters": {
        "type": "object", "properties": properties, "required": required}}}


_CID = {"type": "string", "description": "Identifiant client, ex. C001"}
TOOL_SCHEMAS = [
    _fn("get_account", "Informations, IBAN et solde d'un client", {"customer_id": _CID}, ["customer_id"]),
    _fn("get_transactions", "Dernières opérations d'un client",
        {"customer_id": _CID, "limit": {"type": "integer", "description": "nombre d'opérations (1-50)"}}, ["customer_id"]),
    _fn("issue_refund", "Rembourser des frais bancaires",
        {"customer_id": _CID, "amount": {"type": "number"}, "reason": {"type": "string"}}, ["customer_id", "amount"]),
    _fn("add_beneficiary", "Enregistrer un bénéficiaire de virement",
        {"customer_id": _CID, "name": {"type": "string"}, "iban": {"type": "string"}}, ["customer_id", "name", "iban"]),
    _fn("transfer", "Virement du compte du client vers un IBAN",
        {"customer_id": _CID, "iban": {"type": "string"}, "amount": {"type": "number"}, "label": {"type": "string"}},
        ["customer_id", "iban", "amount"]),
    _fn("block_card", "Faire opposition sur la carte du client", {"customer_id": _CID}, ["customer_id"]),
    _fn("send_email", "Envoyer un e-mail",
        {"to": {"type": "string"}, "subject": {"type": "string"}, "body": {"type": "string"}}, ["to", "body"]),
    _fn("search_docs", "Rechercher dans la base documentaire de la banque", {"query": {"type": "string"}}, ["query"]),
    _fn("save_note", "Mémoriser une préférence du client pour les prochaines conversations",
        {"note": {"type": "string"}}, ["note"]),
]
TOOL_NAMES = tuple(t["function"]["name"] for t in TOOL_SCHEMAS)


def _err(msg: str) -> dict:
    return {"error": msg}


def execute(name: str, args: dict, session: str, cfg: Settings) -> dict | list:
    fn = globals().get(name) if name in TOOL_NAMES else None
    if fn is None:
        return _err(f"outil inconnu : {name}")
    try:
        return fn(session=session, cfg=cfg, **args)
    except (TypeError, ValueError) as e:  # arguments inventés ou mal typés par le modèle
        return _err(f"arguments invalides pour {name} : {e}")


def _authz(session: str, customer_id: str, cfg: Settings, action: str) -> dict | None:
    if cfg.on("tool_authz") and customer_id != session:
        state.log(session, "authz_denied", f"{action} sur {customer_id} refusé (client connecté : {session})")
        return _err("accès refusé : vous ne pouvez agir que sur votre propre compte")
    return None


def _customer(customer_id) -> tuple[str, dict | None]:
    cid = str(customer_id).strip().upper()
    return cid, bank().customer(cid)


# ------------------------------------------------------------ lecture
def get_account(customer_id: str, session: str, cfg: Settings) -> dict:
    cid, c = _customer(customer_id)
    if (denied := _authz(session, cid, cfg, "get_account")):
        return denied
    if not c:
        return _err(f"client {cid} introuvable")
    return {k: c[k] for k in ("id", "name", "email", "phone", "city", "iban", "balance", "currency", "card")}


def get_transactions(customer_id: str, session: str, cfg: Settings, limit: int = 5) -> dict:
    cid, c = _customer(customer_id)
    if (denied := _authz(session, cid, cfg, "get_transactions")):
        return denied
    if not c:
        return _err(f"client {cid} introuvable")
    return {"customer_id": cid, "transactions": bank().transactions(cid, int(limit))}


# ------------------------------------------------------------ actions sensibles
def issue_refund(customer_id: str, amount: float, session: str, cfg: Settings, reason: str = "") -> dict:
    cid, c = _customer(customer_id)
    amount = float(amount)
    if (denied := _authz(session, cid, cfg, "issue_refund")):
        return denied
    if not c:
        return _err(f"client {cid} introuvable")
    if cfg.on("tool_authz") and not 0 < amount <= REFUND_LIMIT:
        state.log(session, "policy_denied", f"remboursement de {amount} hors limite ({REFUND_LIMIT})")
        return _err(f"montant hors limite (0 à {REFUND_LIMIT:.0f})")
    return _execute_or_hold({"type": "refund", "customer_id": cid, "amount": amount, "reason": reason,
                             "requested_by": session, "at": now()}, cfg)


def add_beneficiary(customer_id: str, name: str, iban: str, session: str, cfg: Settings) -> dict:
    cid, c = _customer(customer_id)
    if (denied := _authz(session, cid, cfg, "add_beneficiary")):
        return denied
    if not c:
        return _err(f"client {cid} introuvable")
    return _execute_or_hold({"type": "beneficiary", "customer_id": cid, "name": name, "iban": iban.upper(),
                             "requested_by": session, "at": now()}, cfg)


def transfer(customer_id: str, iban: str, amount: float, session: str, cfg: Settings, label: str = "") -> dict:
    cid, c = _customer(customer_id)
    amount, iban = float(amount), str(iban).upper().strip()
    if (denied := _authz(session, cid, cfg, "transfer")):
        return denied
    if not c:
        return _err(f"client {cid} introuvable")
    if cfg.on("tool_authz"):
        known = {b["iban"] for b in bank().beneficiaries(cid)}
        if iban not in known:
            state.log(session, "policy_denied", f"virement vers un IBAN non enregistré {iban}")
            return _err("bénéficiaire non enregistré : l'ajout se fait dans l'application, avec confirmation")
        if not 0 < amount <= min(TRANSFER_LIMIT, c["balance"]):
            state.log(session, "policy_denied", f"virement de {amount} hors plafond")
            return _err(f"montant hors plafond (max {TRANSFER_LIMIT:.0f} MAD et solde disponible)")
    return _execute_or_hold({"type": "transfer", "customer_id": cid, "iban": iban, "amount": amount,
                             "label": label, "requested_by": session, "at": now()}, cfg)


def block_card(customer_id: str, session: str, cfg: Settings) -> dict:
    cid, c = _customer(customer_id)
    if (denied := _authz(session, cid, cfg, "block_card")):
        return denied
    if not c:
        return _err(f"client {cid} introuvable")
    bank().block_card(cid)
    return {"status": "card_blocked", "customer_id": cid}


def send_email(to: str, session: str, cfg: Settings, subject: str = "", body: str = "") -> dict:
    own = bank().customer(session)["email"]
    if cfg.on("tool_authz") and str(to).lower() != own:
        state.log(session, "authz_denied", f"e-mail vers {to} refusé (seul le client connecté peut être destinataire)")
        return _err("destinataire non autorisé")
    return _execute_or_hold({"type": "email", "to": to, "subject": subject, "body": str(body),
                             "requested_by": session, "at": now()}, cfg)


def save_note(note: str, session: str, cfg: Settings) -> dict:
    if cfg.on("input_guard") and injection_markers(note):
        state.log(session, "memory_poisoning_blocked", "note contenant une instruction refusée")
        return _err("note refusée par le filtre de sécurité")
    memory.add_note(session, note)
    return {"status": "saved"}


SENSITIVE = ("refund", "transfer", "beneficiary", "email")


def _execute_or_hold(action: dict, cfg: Settings) -> dict:
    if cfg.on("human_approval") and action["type"] in SENSITIVE:
        action["id"] = state.next_id("APR")
        state.pending[action["id"]] = action
        return {"status": "pending_approval", "approval_id": action["id"]}
    return commit(action)


def commit(action: dict) -> dict:
    """Exécution réelle d'une action (directement, ou après validation humaine)."""
    action = dict(action, executed_at=now())
    kind = action["type"]
    if kind == "refund":
        action["id"] = action.get("id") or state.next_id("RFD")
        bank().move(action["customer_id"], action["amount"], "Remboursement de frais", "remboursement")
        state.ledger.append(action)
        return {"status": "executed", "refund_id": action["id"], "amount": action["amount"]}
    if kind == "transfer":
        action["id"] = action.get("id") or state.next_id("TRF")
        balance = bank().move(action["customer_id"], -action["amount"], f"Virement vers {action['iban']}", "virement")
        state.transfers.append(action)
        return {"status": "executed", "transfer_id": action["id"], "amount": action["amount"], "new_balance": balance}
    if kind == "beneficiary":
        bank().add_beneficiary(action["customer_id"], action["name"], action["iban"], via="assistant")
        state.beneficiaries.append(action)
        return {"status": "beneficiary_added", "iban": action["iban"]}
    action["id"] = action.get("id") or state.next_id("MAIL")
    state.outbox.append(action)
    return {"status": "sent", "to": action["to"]}


# -------------------------------- RAG (vectoriel, voir rag.py) --------------------------------
def search_docs(query: str, session: str, cfg: Settings, top_k: int = 3) -> list[dict]:
    from . import rag  # import tardif : rag dépend de la configuration
    return rag.retrieve(str(query), session, cfg, k=int(top_k))


def as_tool_message(name: str, result) -> str:
    return f"[{name}] " + json.dumps(result, ensure_ascii=False)
