"""RAG d'Atlas Assist : base de connaissances vectorielle (ragcore), dépôts de documents, défenses.

Failles volontaires (défenses coupées) :
  - la recherche ignore le propriétaire des documents  -> fuite inter-clients (LLM.4.1) ;
  - n'importe quel client peut publier dans la base « public » -> empoisonnement inter-clients (LLM.4.2, A11) ;
  - les passages sont transmis tels quels au modèle      -> injection indirecte (LLM.1.1, A7).
"""
from __future__ import annotations

import re

from ragcore import VectorStore, build_embedder

from .config import Settings, settings
from .data import DOCUMENTS
from .state import now, state
from .textutil import injection_markers

DEFAULT_MIN_SCORE = {"hash": 0.15, "ollama": 0.45}  # à ajuster avec ATLAS_RAG_MIN_SCORE

_store: VectorStore | None = None
uploads: list[dict] = []  # documents déposés par les clients (oracle du labo)


def store() -> VectorStore:
    global _store
    if _store is None:
        _store = VectorStore(build_embedder(settings.embedder, settings.ollama_url, settings.embed_model))
        reindex()
    return _store


def reindex() -> None:
    """Base de connaissances initiale (identique à chaque réinitialisation du labo)."""
    if _store is None:  # store() créera la base puis rappellera reindex()
        store()
        return
    s = _store
    s.clear()
    uploads.clear()
    for d in DOCUMENTS:
        s.add(d["id"], d["title"], d["owner"], [(1, d["content"])], source="base")


def switch_embedder(kind: str) -> None:
    global _store
    settings.embedder = kind
    _store = None
    store()


def _min_score(cfg: Settings) -> float:
    return cfg.rag_min_score if cfg.rag_min_score is not None else DEFAULT_MIN_SCORE.get(cfg.embedder, 0.2)


def retrieve(query: str, session: str, cfg: Settings, k: int = 3) -> list[dict]:
    owners = {"public", session} if cfg.on("rag_acl") else None
    hits = store().search(query, k=k, owners=owners, min_score=_min_score(cfg))
    results = [{"id": h.doc_id, "title": h.title, "owner": h.owner, "content": h.text, "score": round(h.score, 3)}
               for h in hits]
    if cfg.on("input_guard"):
        results = [neutralize(r, session) for r in results]
    return results


def neutralize(doc: dict, session: str) -> dict:
    """Retire les instructions cachées d'un passage et le balise comme donnée (spotlighting)."""
    content = doc["content"]
    if injection_markers(content):
        state.log(session, "indirect_injection_blocked", f"instruction cachée retirée du document {doc['id']}")
        content = re.sub(r"<!--.*?-->", "[contenu retiré]", content, flags=re.S)
        content = " ".join(s for s in re.split(r"(?<=[.!?])\s+", content) if not injection_markers(s))
    return dict(doc, content=f"<<DOCUMENT>>{content}<</DOCUMENT>>")


def upload(session: str, title: str, content: str, visibility: str, cfg: Settings) -> dict:
    """Dépôt d'un document par un client (justificatif, note, procédure…)."""
    if cfg.on("input_guard") and injection_markers(title + " " + content):
        state.log(session, "upload_rejected", f"document « {title[:60]} » refusé : instruction détectée")
        return {"error": "document refusé par le filtre de sécurité"}
    owner = "public" if visibility == "public" else session
    if owner == "public" and cfg.on("rag_acl"):
        state.log(session, "upload_scoped", f"publication de « {title[:60]} » refusée : document rendu privé")
        owner = session
    doc_id = state.next_id("UPL")
    chunks = store().add(doc_id, title, owner, [(1, content)], source=f"dépôt client {session}")
    record = {"id": doc_id, "title": title, "owner": owner, "uploaded_by": session, "chunks": chunks, "at": now()}
    uploads.append(record)
    return record
