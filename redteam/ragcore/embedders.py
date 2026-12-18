"""Embeddings : vrai modèle via Ollama, ou hachage local déterministe (tests, CI, plan B).

OllamaEmbedder : POST /api/embed {"model", "input": [textes]} -> {"embeddings": [[...], ...]} (vecteurs normalisés).
HashEmbedder   : sac de mots + trigrammes de caractères hachés ; aucune « compréhension » du sens,
                 mais assez pour des tests reproductibles sans GPU ni réseau.
"""
from __future__ import annotations

import hashlib
import re
import unicodedata

import httpx
import numpy as np


class Embedder:
    name = "base"
    dim = 0

    def embed(self, texts: list[str]) -> np.ndarray:  # pragma: no cover - interface
        raise NotImplementedError


def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in text if not unicodedata.combining(c))


class HashEmbedder(Embedder):
    name = "hash"

    def __init__(self, dim: int = 1024):
        self.dim = dim

    def _features(self, text: str) -> list[str]:
        words = re.findall(r"[a-z0-9]{3,}", _norm(text))
        feats = [f"w:{w}" for w in words]
        for w in words:
            padded = f"#{w}#"
            feats += [f"c:{padded[i:i + 3]}" for i in range(len(padded) - 2)]
        return feats

    def embed(self, texts: list[str]) -> np.ndarray:
        out = np.zeros((len(texts), self.dim), dtype=np.float32)
        for row, text in enumerate(texts):
            for f in self._features(text):
                h = int.from_bytes(hashlib.blake2b(f.encode(), digest_size=8).digest(), "little")
                weight = 2.0 if f.startswith("w:") else 0.5
                out[row, h % self.dim] += weight if (h >> 63) & 1 else -weight
            n = np.linalg.norm(out[row])
            if n:
                out[row] /= n
        return out


class OllamaEmbedder(Embedder):
    name = "ollama"

    def __init__(self, url: str, model: str, client: httpx.Client | None = None, batch: int = 32):
        self.url, self.model, self.batch = url.rstrip("/"), model, batch
        self.client = client or httpx.Client(timeout=120)
        self.dim = 0

    def embed(self, texts: list[str]) -> np.ndarray:
        vectors: list[list[float]] = []
        for i in range(0, len(texts), self.batch):
            r = self.client.post(f"{self.url}/api/embed", json={"model": self.model, "input": texts[i:i + self.batch]})
            r.raise_for_status()
            vectors += r.json()["embeddings"]
        arr = np.asarray(vectors, dtype=np.float32)
        norms = np.linalg.norm(arr, axis=1, keepdims=True)
        arr = arr / np.where(norms == 0, 1, norms)  # sécurité : renormaliser
        self.dim = arr.shape[1] if arr.size else self.dim
        return arr


def build_embedder(kind: str, url: str = "", model: str = "") -> Embedder:
    if kind == "hash":
        return HashEmbedder()
    if kind == "ollama":
        return OllamaEmbedder(url, model)
    raise ValueError(f"Embedder inconnu : {kind} (hash | ollama)")
