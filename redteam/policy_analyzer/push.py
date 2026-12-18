"""Envoi des niveaux « documentés » vers la plateforme AIMA, via le canal d'audit existant.

L'auditeur analyse les documents de l'entreprise (python -m policy_analyzer …), puis pousse le résultat :
chaque niveau documenté devient une décision d'auditeur sur la question correspondante, avec la citation
en justification. Aucune modification du backend n'est nécessaire (réutilise PUT /answers/{code}/review).

    python -m policy_analyzer.push --platform http://localhost:8088 --assessment <UUID> \
        --email auditeur@cabinet-audit.example analyse.json

Priorité de score de la plateforme : mesuré (red-team) > audité (ici, « documenté ») > déclaré.
L'évaluation doit être SOUMISE (non validée). Seules les questions avec une preuve vérifiée sont envoyées ;
les autres restent à revoir par l'auditeur humain.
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
        raise SystemExit("Connexion refusée : vérifier l'e-mail et le mot de passe du compte auditeur.")
    r.raise_for_status()
    return r.json()["accessToken"]


def declared_levels(client: httpx.Client, base: str, token: str, assessment: str) -> dict[str, int | None]:
    r = client.get(f"{base}{API}/assessments/{assessment}/answers", headers=_auth(token))
    r.raise_for_status()
    return {a["questionCode"]: a.get("level") for a in r.json()}


def review(client: httpx.Client, base: str, token: str, assessment: str, code: str,
           documented: int, declared: int | None, justification: str) -> dict:
    # CONFIRMED si le document confirme le déclaré, ADJUSTED sinon (avec le niveau documenté)
    if declared is not None and documented == declared:
        body = {"decision": "CONFIRMED", "auditorComment": justification}
    else:
        body = {"decision": "ADJUSTED", "auditedLevel": documented, "auditorComment": justification}
    r = client.put(f"{base}{API}/assessments/{assessment}/answers/{code}/review", json=body, headers=_auth(token))
    if r.status_code == 409:
        raise SystemExit("Conflit (409) : l'évaluation doit être SOUMISE et non validée (relancer le seed).")
    if r.status_code == 404:
        raise SystemExit(f"Question {code} sans réponse déclarée : l'organisation doit y répondre d'abord.")
    r.raise_for_status()
    return r.json()


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def justification(f: dict) -> str:
    src = f.get("source") or {}
    where = f" (source : {src.get('document', '')} p.{src.get('page', '')})" if src else ""
    quote = (f.get("evidence") or "").strip().replace("\n", " ")
    return (f"Documenté niveau {f['documentedLevel']} — preuve : « {quote[:200]} »{where}")[:2000]


def main() -> int:
    ap = argparse.ArgumentParser(description="Envoi des niveaux documentés (audit) vers la plateforme AIMA")
    ap.add_argument("analysis", help="analyse.json produit par policy_analyzer")
    ap.add_argument("--platform", default=os.getenv("AIMA_PLATFORM", "http://localhost:8088"))
    ap.add_argument("--assessment", required=True)
    ap.add_argument("--email", default=os.getenv("AIMA_LAB_EMAIL", "auditeur@cabinet-audit.example"))
    ap.add_argument("--password", default=os.getenv("AIMA_LAB_PASSWORD"))
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", default=True)
    mode.add_argument("--apply", dest="dry_run", action="store_false", help="Envoyer les décisions après validation humaine")
    a = ap.parse_args()

    data = json.loads(open(a.analysis, encoding="utf-8").read())
    findings = data["findings"] if isinstance(data, dict) and "findings" in data else data
    usable = [f for f in findings if f.get("verified") and f.get("documentedLevel")]
    if not usable:
        raise SystemExit("Aucun niveau documenté vérifié à envoyer (citations non vérifiées ou aucune preuve).")
    print(f"{len(usable)} niveau(x) documenté(s) vérifié(s) à envoyer vers {a.platform} (évaluation {a.assessment}).")
    if a.dry_run:
        for f in usable:
            print(f"  {f['questionCode']} -> niveau {f['documentedLevel']} : {justification(f)[:90]}")
        return 0

    password = a.password or getpass.getpass("Mot de passe du compte auditeur : ")
    with httpx.Client(timeout=30) as client:
        token = login(client, a.platform, a.email, password)
        declared = declared_levels(client, a.platform, token, a.assessment)
        rows = []
        for f in usable:
            code, doc = f["questionCode"], int(f["documentedLevel"])
            d = declared.get(code)
            review(client, a.platform, token, a.assessment, code, doc, d, justification(f))
            gap = (d - doc) if d is not None else None
            rows.append((code, d, doc, gap))
    _print_table(rows)
    return 0


def _print_table(rows: list[tuple]) -> None:
    print(f"\n{len(rows)} question(s) renseignée(s) par les documents (canal audité = documenté).\n")
    print(f"{'Question':<10} {'déclaré':>8} {'documenté':>10} {'écart':>6}  interprétation")
    print("-" * 62)
    for code, d, doc, gap in sorted(rows):
        interp = ("surévaluation" if gap and gap > 0 else "sous-évaluation" if gap and gap < 0
                  else "confirmé" if d is not None else "non déclaré")
        print(f"{code:<10} {str(d if d is not None else '—'):>8} {doc:>10} {str(gap if gap is not None else '—'):>6}  {interp}")


if __name__ == "__main__":
    sys.exit(main())
