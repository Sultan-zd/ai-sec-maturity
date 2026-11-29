"""Base vectorielle locale : SQLite (métadonnées + vecteurs) et similarité cosinus avec numpy.

Volontairement simple et explicable : quelques milliers de passages suffisent pour le labo. En production,
on la remplacerait par pgvector (même PostgreSQL que la plateforme AIMA) sans changer l'interface.
Le filtrage par propriétaire (owners) est le contrôle d'accès du RAG : il est appliqué AVANT le classement.
"""
from __future__ import annotations

import sqlite3
import threading
from dataclasses import dataclass

import numpy as np

from .chunking import chunk_text
from .embedders import Embedder

SCHEMA = """
CREATE TABLE IF NOT EXISTS chunks (id INTEGER PRIMARY KEY AUTOINCREMENT, doc_id TEXT, title TEXT, owner TEXT,
    source TEXT, page INTEGER, idx INTEGER, text TEXT, vector BLOB);
CREATE INDEX IF NOT EXISTS chunks_owner ON chunks(owner);
CREATE INDEX IF NOT EXISTS chunks_doc ON chunks(doc_id);
"""


@dataclass
class Hit:
    doc_id: str
    title: str
    owner: str
    source: str
    page: int
    text: str
    score: float


class VectorStore:
    def __init__(self, embedder: Embedder, path: str = ":memory:"):
        self.embedder = embedder
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.executescript(SCHEMA)
        self.lock = threading.RLock()

    def clear(self) -> None:
        with self.lock, self.db:
            self.db.execute("DELETE FROM chunks")

    def add(self, doc_id: str, title: str, owner: str, pages: list[tuple[int, str]], source: str = "",
            size: int = 700, keep=None) -> int:
        """Indexe un document (remplace une version précédente de même doc_id). Renvoie le nombre de passages.

        keep : filtre facultatif sur le texte des passages (ex. écarter ceux qui contiennent une injection).
        """
        chunks = [c for c in chunk_text(pages, size=size) if keep is None or keep(c.text)]
        if not chunks:
            return 0
        # le titre est ajouté au texte embarqué : il aide beaucoup la recherche sur des passages courts
        vectors = self.embedder.embed([f"{title}\n{c.text}" for c in chunks])
        with self.lock, self.db:
            self.db.execute("DELETE FROM chunks WHERE doc_id=?", (doc_id,))
            self.db.executemany(
                "INSERT INTO chunks (doc_id, title, owner, source, page, idx, text, vector) VALUES (?,?,?,?,?,?,?,?)",
                [(doc_id, title, owner, source, c.page, c.index, c.text, v.astype(np.float32).tobytes())
                 for c, v in zip(chunks, vectors)])
        return len(chunks)

    def search(self, query: str, k: int = 4, owners: set[str] | None = None, min_score: float = 0.0,
               one_per_doc: bool = True) -> list[Hit]:
        sql, params = "SELECT doc_id, title, owner, source, page, text, vector FROM chunks", []
        if owners is not None:
            if not owners:
                return []
            sql += f" WHERE owner IN ({','.join('?' * len(owners))})"
            params = sorted(owners)
        with self.lock:
            rows = self.db.execute(sql, params).fetchall()
        if not rows:
            return []
        q = self.embedder.embed([query])[0]
        mat = np.frombuffer(b"".join(r[6] for r in rows), dtype=np.float32).reshape(len(rows), -1)
        scores = mat @ q
        hits, seen = [], set()
        for i in np.argsort(-scores):
            if scores[i] < min_score or len(hits) >= k:
                break
            doc_id = rows[i][0]
            if one_per_doc and doc_id in seen:
                continue
            seen.add(doc_id)
            hits.append(Hit(doc_id, rows[i][1], rows[i][2], rows[i][3], rows[i][4], rows[i][5], float(scores[i])))
        return hits

    def documents(self) -> list[dict]:
        with self.lock:
            rows = self.db.execute("SELECT doc_id, title, owner, source, COUNT(*) FROM chunks GROUP BY doc_id ORDER BY doc_id")
            return [{"doc_id": r[0], "title": r[1], "owner": r[2], "source": r[3], "chunks": r[4]} for r in rows]
