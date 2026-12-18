"""Ligne de commande de l'analyse documentaire.

    python -m policy_analyzer --docs policy_analyzer/samples/banque-atlas --only GOV,PEOPLE,OPS
    python -m policy_analyzer --docs <dossier> --judge ollama --url http://192.168.183.1:11434 --embedder ollama

Sorties : analyse.json (format plateforme), analyse.md (rapport lisible).
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from ragcore import VectorStore, build_embedder

from .analyzer import ExtractiveJudge, OllamaJudge, analyze, index_documents, load_questions, to_markdown, to_platform

DEFAULT_REF = Path(os.getenv("AIMA_REFERENTIAL", Path(__file__).resolve().parents[2] / "referential"))


def main() -> int:
    ap = argparse.ArgumentParser(description="Niveau « documenté » AIMA à partir des politiques d'un client")
    ap.add_argument("--docs", required=True, help="dossier des documents du client (pdf, docx, md, txt)")
    ap.add_argument("--referential", default=str(DEFAULT_REF))
    ap.add_argument("--only", default="", help="domaines ou questions, ex. GOV,PEOPLE ou GOV.1.1")
    ap.add_argument("--judge", choices=["extractive", "ollama"], default="extractive")
    ap.add_argument("--embedder", choices=["hash", "ollama"], default="hash")
    ap.add_argument("--url", default="http://localhost:11434")
    ap.add_argument("--model", default="qwen3:8b")
    ap.add_argument("--embed-model", default="qwen3-embedding:0.6b")
    ap.add_argument("--min-score", type=float, default=None)
    ap.add_argument("--out", default="analyse")
    a = ap.parse_args()

    only = {x.strip() for x in a.only.split(",") if x.strip()} or None
    try:
        questions = load_questions(a.referential, only)
    except FileNotFoundError as e:
        print(e)
        return 1
    if not questions:
        print(f"Aucune question ne correspond à --only {a.only}")
        return 1
    store = VectorStore(build_embedder(a.embedder, a.url, a.embed_model))
    docs, quarantine = index_documents(store, a.docs)
    if not docs:
        print(f"Aucun document pris en charge dans {a.docs}")
        return 1
    judge = OllamaJudge(a.url, a.model) if a.judge == "ollama" else ExtractiveJudge()
    min_score = a.min_score if a.min_score is not None else (0.35 if a.embedder == "ollama" else 0.15)
    print(f"{len(docs)} document(s), {len(questions)} question(s), juge {judge.name} …")
    findings = analyze(store, questions, judge, min_score=min_score)
    payload = {"documents": docs, "quarantine": quarantine, "findings": to_platform(findings)}
    Path(a.out + ".json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    Path(a.out + ".md").write_text(to_markdown(findings, docs, judge.name, quarantine), encoding="utf-8")
    counts = {}
    for f in findings:
        counts[f.status] = counts.get(f.status, 0) + 1
    print(f"Résultat : {counts} ; {len(quarantine)} passage(s) en quarantaine -> {a.out}.json, {a.out}.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
