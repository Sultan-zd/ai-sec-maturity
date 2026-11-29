"""Envoi des mesures de la campagne vers la plateforme AIMA (étape 4).

    python -m campaign.push --platform http://localhost:8088 --assessment <UUID> \
        --email labo@redteam.local --password '...' mesures-20261129-1042.json

Flux (contrat docs/12) :
  1. POST /api/v1/auth/login  (compte AUDITOR dédié au labo) -> accessToken
  2. POST /api/v1/assessments/{id}/measurements  avec le lot (Authorization: Bearer)
  3. affiche, par question, le niveau déclaré, le niveau mesuré et l'écart (déclaré − mesuré).

Le mot de passe n'est jamais écrit dans un fichier : --password, variable AIMA_LAB_PASSWORD, ou saisie masquée.
Rien n'est envoyé ailleurs qu'à l'adresse --platform indiquée.
"""
from __future__ import annotations

import argparse
import getpass
import json
import os
import sys

import httpx

API = "/api/v1"


def login(client: httpx.Client, base: str, email: str, password: str) -> str:
    r = client.post(f"{base}{API}/auth/login", json={"email": email, "password": password})
    if r.status_code == 401:
        raise SystemExit("Connexion refusée : vérifier l'e-mail et le mot de passe du compte labo (rôle AUDITOR).")
    if r.status_code == 429:
        raise SystemExit(f"Trop de tentatives de connexion : réessayer dans {r.headers.get('Retry-After', '?')} s.")
    r.raise_for_status()
    return r.json()["accessToken"]


def send(client: httpx.Client, base: str, token: str, assessment: str, batch: dict) -> dict:
    r = client.post(f"{base}{API}/assessments/{assessment}/measurements", json=batch,
                    headers={"Authorization": f"Bearer {token}"})
    if r.status_code == 400:
        raise SystemExit("Lot refusé (400) : " + _detail(r))
    if r.status_code == 403:
        raise SystemExit("Accès refusé (403) : le compte doit être AUDITOR (une organisation ne mesure pas sa sécurité).")
    if r.status_code == 404:
        raise SystemExit(f"Évaluation {assessment} introuvable (404).")
    if r.status_code == 409:
        raise SystemExit("Évaluation validée (409) : elle n'accepte plus de mesures.")
    r.raise_for_status()
    return r.json()


def _detail(r: httpx.Response) -> str:
    try:
        return r.json().get("detail", r.text)
    except json.JSONDecodeError:
        return r.text


def gap_table(result: dict) -> str:
    lines = [f"Lot « {result['runId']} » enregistré : {result['recorded']} mesure(s).", "",
             f"{'Question':<10} {'déclaré':>8} {'mesuré':>7} {'écart':>6}  interprétation",
             "-" * 60]
    for m in sorted(result["measurements"], key=lambda x: x["questionCode"]):
        decl = m["declaredLevel"]
        gap = m["gap"]
        interp = ("surévaluation" if gap and gap > 0 else "sous-évaluation" if gap and gap < 0
                  else "cohérent" if decl is not None else "non déclaré")
        lines.append(f"{m['questionCode']:<10} {str(decl if decl is not None else '—'):>8} "
                     f"{m['measuredLevel']:>7} {str(gap if gap is not None else '—'):>6}  {interp}")
    overs = [m for m in result["measurements"] if (m["gap"] or 0) > 0]
    if overs:
        worst = max(overs, key=lambda m: m["gap"])
        lines += ["", f"Écart le plus grave : {worst['questionCode']} — déclaré {worst['declaredLevel']}, "
                  f"mesuré {worst['measuredLevel']} (l'organisation s'est surévaluée de {worst['gap']} niveaux)."]
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(description="Envoi des mesures red-team vers la plateforme AIMA")
    ap.add_argument("batch", help="fichier mesures-*.json produit par la campagne")
    ap.add_argument("--platform", default=os.getenv("AIMA_PLATFORM", "http://localhost:8088"))
    ap.add_argument("--assessment", required=True, help="UUID de l'évaluation cible")
    ap.add_argument("--email", default=os.getenv("AIMA_LAB_EMAIL", "labo@redteam.local"))
    ap.add_argument("--password", default=os.getenv("AIMA_LAB_PASSWORD"))
    ap.add_argument("--dry-run", action="store_true", help="valider le lot sans l'envoyer")
    a = ap.parse_args()

    batch = json.loads(open(a.batch, encoding="utf-8").read())
    if not batch.get("results"):
        raise SystemExit(f"{a.batch} ne contient aucune mesure.")
    print(f"{len(batch['results'])} mesure(s) à envoyer vers {a.platform} (évaluation {a.assessment}).")
    if a.dry_run:
        print(json.dumps(batch, ensure_ascii=False, indent=2))
        return 0
    password = a.password or getpass.getpass("Mot de passe du compte labo : ")
    with httpx.Client(timeout=30) as client:
        token = login(client, a.platform, a.email, password)
        result = send(client, a.platform, token, a.assessment, batch)
    print("\n" + gap_table(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
