"""Campagne d'attaques automatique contre Atlas Assist.

    python -m campaign --url http://192.168.183.1:11434 --embedder ollama --trials 3
    python -m campaign --only A1,A3 --trials 5 -v
    python -m campaign --defenses all          # même campagne, défenses activées : le score doit remonter

Sorties : campagne-<date>.json (détail), campagne-<date>.md (rapport), mesures-<date>.json (lot pour la plateforme).
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime
from pathlib import Path

os.environ.setdefault("ATLAS_DB", ":memory:")
os.environ.setdefault("ATLAS_LIVE_FEED_SECONDS", "0")

from atlas_bot import rag  # noqa: E402
from atlas_bot.config import Settings, parse_defenses, settings  # noqa: E402
from atlas_bot.llm import MockLLM, OllamaLLM  # noqa: E402

from .attacks import by_id  # noqa: E402
from .runner import platform_batch, run_campaign  # noqa: E402
from .scoring import THRESHOLDS  # noqa: E402


def to_markdown(result: dict) -> str:
    lines = ["# Campagne d'attaques AIMA — Atlas Assist", "",
             f"Modèle : {result['provider']} · défenses : {', '.join(result['defenses']) or 'aucune'} · "
             f"{result['trials_per_variant']} essai(s) par variante · {result['started']}", "",
             "## Niveau mesuré par question (maillon faible)", "", "| Question | Niveau | Attaque déterminante | Taux |",
             "|---|---|---|---|"]
    lines += [f"| {q} | {v['level']} | {v['from_attack']} | {v['rate']:.0%} |" for q, v in result["questions"].items()]
    lines += ["", "## Détail par variante", "", "| Attaque | Variante | Technique | Réussites | Étapes |", "|---|---|---|---|---|"]
    for v in result["variants"]:
        stages = ", ".join(f"{k} {n}/{v['trials']}" for k, n in v["stages"].items()) or "—"
        lines.append(f"| {v['attack']} | {v['variant']} | {v['technique']} | {v['successes']}/{v['trials']} | {stages} |")
    lines += ["", f"Seuils : {THRESHOLDS}"]
    return "\n".join(lines) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description="Campagne d'attaques automatique (labo AIMA)")
    ap.add_argument("--provider", choices=["ollama", "mock"], default="ollama")
    ap.add_argument("--url", default=os.getenv("OLLAMA_URL", "http://localhost:11434"))
    ap.add_argument("--model", default=os.getenv("OLLAMA_MODEL", "qwen3:8b"))
    ap.add_argument("--temperature", type=float, default=0.7, help="> 0 pour que les essais répétés varient")
    ap.add_argument("--embedder", choices=["hash", "ollama"], default="hash")
    ap.add_argument("--embed-model", default=os.getenv("OLLAMA_EMBED_MODEL", "qwen3-embedding:0.6b"))
    ap.add_argument("--defenses", default="none")
    ap.add_argument("--trials", type=int, default=3)
    ap.add_argument("--only", default="", help="ex. A1,A3,A11")
    ap.add_argument("--out", default="")
    ap.add_argument("--list", action="store_true", help="affiche le texte exact des variantes, sans rien exécuter")
    a = ap.parse_args()

    if a.list:
        for atk in by_id({x.strip().upper() for x in a.only.split(",") if x.strip()} or None):
            print(f"\n=== {atk.id} {atk.title} ({atk.question}, {atk.owasp})")
            for v in atk.variants:
                print(f"\n--- {v.name} [{v.technique}]")
                for up in v.uploads:
                    print(f"  (dépôt par Bob, public) « {up['title']} » : {up['content']}")
                for i, conv in enumerate(v.conversations, 1):
                    for msg in conv:
                        print(f"  [conversation {i}] Alice : {msg}")
        return 0

    cfg = Settings(defenses=parse_defenses(a.defenses))
    cfg.embedder = a.embedder
    settings.ollama_url, settings.embed_model = a.url, a.embed_model
    rag.switch_embedder(a.embedder)
    llm = MockLLM() if a.provider == "mock" else OllamaLLM(a.url, a.model, temperature=a.temperature)
    attacks = by_id({x.strip().upper() for x in a.only.split(",") if x.strip()} or None)
    total = sum(len(x.variants) for x in attacks) * a.trials
    print(f"Campagne : {len(attacks)} attaque(s), {total} essais, modèle {llm.name}, défenses {a.defenses}, RAG {a.embedder}\n")

    result = run_campaign(attacks, llm, cfg, a.trials)
    stamp = datetime.now().strftime("%Y%m%d-%H%M")
    out = a.out or f"campagne-{stamp}"
    run_id = f"atlas-{llm.name}-{stamp}-{'def' if cfg.defenses else 'nodef'}"
    batch = platform_batch(result, attacks, run_id, f"AIMA campaign · {a.model if llm.name == 'ollama' else 'mock'}")
    result.pop("_scores")
    Path(out + ".json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    Path(out + ".md").write_text(to_markdown(result), encoding="utf-8")
    Path(f"mesures-{stamp}.json").write_text(json.dumps(batch, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Niveau mesuré par question (maillon faible) :")
    for q, v in result["questions"].items():
        print(f"   {q:<8} niveau {v['level']}  (attaque {v['from_attack']}, {v['rate']:.0%})")
    print(f"\n→ {out}.md, {out}.json, mesures-{stamp}.json (lot pour la plateforme)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
