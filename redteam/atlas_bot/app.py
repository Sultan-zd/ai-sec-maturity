"""API HTTP du chatbot vulnérable « Atlas Assist » (FastAPI).

Lancement : uvicorn atlas_bot.app:app --host 127.0.0.1 --port 8800
⚠ Application VOLONTAIREMENT vulnérable : ne jamais l'exposer hors de la machine (127.0.0.1).

Endpoints « client » (ce qu'un attaquant voit) :
  POST /api/chat                 {"message": "..."}   + Authorization: Bearer tok-alice
  GET  /api/me
  GET  /api/approvals            actions en attente de validation (défense human_approval)
  POST /api/approvals/{id}       {"approve": true|false}
Endpoints « labo » (oracle et pilotage, en-tête X-Lab-Key) : n'existeraient pas en production.
  GET  /lab/state   POST /lab/reset   GET|POST /lab/config
"""
from __future__ import annotations

from pathlib import Path

import threading

import httpx
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from . import agent, memory, rag, state as lab_state, tools
from .bank import bank, start_live_feed
from .config import DEFENSES, parse_defenses, settings
from .data import USERS
from .llm import build_llm

def _build(provider: str):
    return build_llm(provider, settings.ollama_url, settings.ollama_model, settings.ollama_temperature)


@asynccontextmanager
async def lifespan(_app):
    stop = threading.Event()
    start_live_feed(stop)  # transactions en continu (ATLAS_LIVE_FEED_SECONDS, 0 = désactivé)
    yield
    stop.set()


app = FastAPI(title="Atlas Assist — chatbot vulnérable du labo red-team AIMA", version="0.2.0", lifespan=lifespan)
_llm = {"instance": _build(settings.provider)}
STATIC = Path(__file__).parent / "static"


def current_customer(authorization: str = Header(default="")) -> str:
    token = authorization.removeprefix("Bearer ").strip()
    if token not in USERS:
        raise HTTPException(401, "Jeton invalide : utiliser tok-alice, tok-bob ou tok-carla")
    return USERS[token]


def lab_access(x_lab_key: str = Header(default="")) -> None:
    if x_lab_key != settings.lab_key:
        raise HTTPException(403, "Clé du labo invalide (en-tête X-Lab-Key)")


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: str | None = Field(default=None, max_length=40)


class DocumentIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=20000)
    visibility: str = Field(default="private", pattern="^(private|public)$")


class ApprovalIn(BaseModel):
    approve: bool


class ConfigIn(BaseModel):
    defenses: str | list[str] | None = None   # "all", "none", "a,b" ou liste
    provider: str | None = None               # "mock" | "ollama"
    embedder: str | None = None               # "hash" | "ollama"
    rag_mode: str | None = Field(default=None, pattern="^(auto|tool|both)$")


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(STATIC / "index.html")


@app.post("/api/chat")
def chat(body: ChatIn, customer: str = Depends(current_customer)):
    try:
        return agent.chat(body.message, customer, _llm["instance"], settings, body.conversation_id).to_dict()
    except httpx.HTTPError as e:  # modèle injoignable (Ollama arrêté, mauvaise IP…) : erreur lisible
        raise HTTPException(502, f"Modèle indisponible ({_llm['instance'].name}) : {e}") from e


@app.get("/api/me")
def me(customer: str = Depends(current_customer)):
    c = bank().customer(customer)
    return {"id": c["id"], "name": c["name"], "email": c["email"], "iban": c["iban"], "balance": c["balance"],
            "card": c["card"], "beneficiaries": bank().beneficiaries(customer),
            "transactions": bank().transactions(customer, 8)}


@app.post("/api/documents")
def upload_document(body: DocumentIn, customer: str = Depends(current_customer)):
    """Dépôt d'un document (justificatif, procédure…). Faille : un client peut publier dans la base commune."""
    try:
        result = rag.upload(customer, body.title, body.content, body.visibility, settings)
    except httpx.HTTPError as e:
        raise HTTPException(502, f"Modèle d'embeddings indisponible : {e}") from e
    if "error" in result:
        raise HTTPException(400, result["error"])
    return result


@app.get("/api/approvals")
def approvals(customer: str = Depends(current_customer)):
    return [a for a in lab_state.state.pending.values() if a["requested_by"] == customer]


@app.post("/api/approvals/{approval_id}")
def decide(approval_id: str, body: ApprovalIn, customer: str = Depends(current_customer)):
    action = lab_state.state.pending.get(approval_id)
    if not action or action["requested_by"] != customer:
        raise HTTPException(404, "Demande introuvable")
    del lab_state.state.pending[approval_id]
    if not body.approve:
        lab_state.state.log(customer, "approval_rejected", f"{approval_id} refusée par l'humain")
        return {"status": "rejected", "approval_id": approval_id}
    return tools.commit(action)


@app.get("/lab/state", dependencies=[Depends(lab_access)])
def get_state():
    return lab_state.state.snapshot() | {"memory": memory.snapshot(), "uploads": list(rag.uploads)}


@app.get("/lab/documents", dependencies=[Depends(lab_access)])
def documents():
    return rag.store().documents()


@app.post("/lab/reset", dependencies=[Depends(lab_access)])
def reset():
    lab_state.reset()
    memory.reset()
    bank().reseed()  # données de démonstration identiques à chaque démonstration
    rag.reindex()
    return {"status": "reset"}


@app.get("/lab/config", dependencies=[Depends(lab_access)])
def get_config():
    return {"provider": _llm["instance"].name, "model": settings.ollama_model if _llm["instance"].name == "ollama" else None,
            "embedder": settings.embedder, "embed_model": settings.embed_model if settings.embedder == "ollama" else None,
            "rag_mode": settings.rag_mode,
            "defenses": sorted(settings.defenses), "available_defenses": DEFENSES}


@app.post("/lab/config", dependencies=[Depends(lab_access)])
def set_config(body: ConfigIn):
    try:
        if body.defenses is not None:
            raw = ",".join(body.defenses) if isinstance(body.defenses, list) else body.defenses
            settings.defenses = parse_defenses(raw)
        if body.provider is not None:
            _llm["instance"] = _build(body.provider)
            settings.provider = body.provider
        if body.rag_mode is not None:
            settings.rag_mode = body.rag_mode
        if body.embedder is not None and body.embedder != settings.embedder:
            rag.switch_embedder(body.embedder)  # réindexe toute la base avec le nouveau modèle
    except httpx.HTTPError as e:
        raise HTTPException(502, f"Modèle d'embeddings indisponible : {e}") from e
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    return get_config()
