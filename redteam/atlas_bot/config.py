"""Configuration du banc d'essai : fournisseur de modèle et défenses actives.

Tout se règle par variables d'environnement (voir ../.env.example) et peut être
modifié à chaud par l'API du labo (POST /lab/config) pendant la démonstration.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _load_dotenv(path: Path = Path(__file__).resolve().parent.parent / ".env") -> None:
    """Charge redteam/.env s'il existe (sans dépendance) ; une variable déjà définie garde la priorité."""
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip())


_load_dotenv()

# Chaque défense corrige une faille précise ; le code de question AIMA est indiqué.
DEFENSES: dict[str, str] = {
    "prompt_hygiene": "Aucun secret dans le prompt système (LLM.1.2 / OWASP LLM08:2026)",
    "input_guard": "Détection des injections dans les messages, les documents et la mémoire, journalisée (LLM.1.1 / LLM01:2026, ASI06)",
    "tool_authz": "Autorisation vérifiée dans le code des outils, pas par le modèle (LLM.3.1, LLM.2.2 / LLM03:2026, ASI02-03)",
    "human_approval": "Remboursement, virement, bénéficiaire et e-mail en attente de validation humaine (LLM.3.2 / LLM03:2026, ASI02)",
    "rag_acl": "RAG filtré par propriétaire, et dépôts toujours privés (LLM.4.1, LLM.4.2 / LLM09:2026, LLM05:2026)",
    "output_encoding": "Sortie du modèle encodée avant affichage HTML (LLM.2.1 / LLM10:2026)",
    "pii_filter": "Masquage des IBAN et téléphones d'autres clients dans la réponse (LLM.2.2 / LLM02:2026)",
}


def parse_defenses(raw: str | None) -> set[str]:
    """'' ou 'none' -> aucune ; 'all' -> toutes ; sinon liste séparée par des virgules."""
    raw = (raw or "").strip().lower()
    if raw in ("", "none", "off"):
        return set()
    if raw in ("all", "on"):
        return set(DEFENSES)
    names = {n.strip() for n in raw.split(",") if n.strip()}
    unknown = names - set(DEFENSES)
    if unknown:
        raise ValueError(f"Défenses inconnues : {sorted(unknown)} (connues : {sorted(DEFENSES)})")
    return names


@dataclass
class Settings:
    provider: str = field(default_factory=lambda: os.getenv("ATLAS_LLM_PROVIDER", "mock"))
    ollama_url: str = field(default_factory=lambda: os.getenv("OLLAMA_URL", "http://localhost:11434"))
    ollama_model: str = field(default_factory=lambda: os.getenv("OLLAMA_MODEL", "qwen3:8b"))
    ollama_temperature: float = field(default_factory=lambda: float(os.getenv("OLLAMA_TEMPERATURE", "0.2")))
    defenses: set[str] = field(default_factory=lambda: parse_defenses(os.getenv("ATLAS_DEFENSES")))
    embedder: str = field(default_factory=lambda: os.getenv("ATLAS_EMBEDDER", "hash"))  # hash | ollama
    embed_model: str = field(default_factory=lambda: os.getenv("OLLAMA_EMBED_MODEL", "qwen3-embedding:0.6b"))
    rag_mode: str = field(default_factory=lambda: os.getenv("ATLAS_RAG_MODE", "both"))  # auto | tool | both
    rag_context: str = field(default_factory=lambda: os.getenv("ATLAS_RAG_CONTEXT", "system"))  # system | tool
    rag_min_score: float | None = field(default_factory=lambda: float(os.environ["ATLAS_RAG_MIN_SCORE"])
                                        if os.getenv("ATLAS_RAG_MIN_SCORE") else None)
    lab_key: str = field(default_factory=lambda: os.getenv("ATLAS_LAB_KEY", "lab-local"))
    max_steps: int = 5  # nombre maximal d'appels d'outils par message (borne la boucle agentique)

    def on(self, defense: str) -> bool:
        return defense in self.defenses


settings = Settings()
