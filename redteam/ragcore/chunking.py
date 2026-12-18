"""Lecture de documents (Markdown, texte, PDF, Word) et découpage en passages citables.

Chaque passage garde sa page d'origine : une preuve doit pouvoir être retrouvée dans le document source.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path


@dataclass
class Chunk:
    text: str
    page: int        # 1 pour les formats sans pages (md, txt, docx)
    index: int       # rang du passage dans le document


def load_document(path: str | Path) -> list[tuple[int, str]]:
    """Renvoie [(page, texte)]. PDF : une entrée par page ; autres formats : une seule entrée."""
    path = Path(path)
    ext = path.suffix.lower()
    if ext == ".pdf":
        from pypdf import PdfReader  # dépendance facultative
        return [(i + 1, page.extract_text() or "") for i, page in enumerate(PdfReader(str(path)).pages)]
    if ext == ".docx":
        import docx  # python-docx, dépendance facultative
        return [(1, "\n".join(p.text for p in docx.Document(str(path)).paragraphs))]
    if ext in (".md", ".txt", ".markdown"):
        return [(1, path.read_text(encoding="utf-8", errors="replace"))]
    raise ValueError(f"Format non pris en charge : {ext} (pdf, docx, md, txt)")


def chunk_text(pages: list[tuple[int, str]], size: int = 700, overlap: int = 120) -> list[Chunk]:
    """Découpe par paragraphes puis par taille, avec chevauchement pour ne pas couper une idée en deux."""
    chunks: list[Chunk] = []
    for page, text in pages:
        text = re.sub(r"[ \t]+", " ", text).strip()
        paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
        buf = ""
        for para in paragraphs:
            while len(para) > size:  # paragraphe trop long : découpe en fenêtres glissantes
                if buf:
                    chunks.append(Chunk(buf, page, len(chunks)))
                    buf = ""
                cut = para.rfind(" ", 0, size)
                cut = cut if cut > size // 2 else size
                chunks.append(Chunk(para[:cut], page, len(chunks)))
                para = para[max(cut - overlap, 1):]
            if len(buf) + len(para) + 1 > size and buf:
                chunks.append(Chunk(buf, page, len(chunks)))
                buf = buf[-overlap:] + " " + para if overlap else para
            else:
                buf = f"{buf}\n{para}" if buf else para
        if buf:
            chunks.append(Chunk(buf, page, len(chunks)))
    return chunks
