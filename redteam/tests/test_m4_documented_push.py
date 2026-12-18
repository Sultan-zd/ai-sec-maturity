"""Envoi des niveaux documentés via le canal d'audit, testé contre un faux serveur conforme au contrat."""
from __future__ import annotations

import json

import httpx
import pytest

from policy_analyzer.push import justification, login, review


def platform(declared: dict[str, int | None]):
    seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/auth/login"):
            body = json.loads(request.content)
            if body["password"] != "good":
                return httpx.Response(401, json={"detail": "bad"})
            return httpx.Response(200, json={"accessToken": "tok"})
        if request.url.path.endswith("/answers") and request.method == "GET":
            return httpx.Response(200, json=[{"questionCode": k, "level": v} for k, v in declared.items()])
        assert request.url.path.endswith("/review") and request.method == "PUT"
        assert request.headers["Authorization"] == "Bearer tok"
        body = json.loads(request.content)
        seen.append((request.url.path.split("/")[-2], body))
        return httpx.Response(200, json={"questionCode": request.url.path.split("/")[-2], **body})

    return httpx.Client(transport=httpx.MockTransport(handler)), seen


FINDING = {"questionCode": "GOV.1.1", "documentedLevel": 3, "status": "proposé", "verified": True,
           "evidence": "La stratégie IA écrite de la banque a été validée par le comité de direction.",
           "source": {"document": "politique-ia.md", "page": 1}}


def test_adjusted_when_document_contradicts_declaration():
    client, seen = platform({"GOV.1.1": 1})
    token = login(client, "http://p", "auditeur@x", "good")
    review(client, "http://p", token, "a", "GOV.1.1", documented=3, declared=1, justification=justification(FINDING))
    code, body = seen[0]
    assert code == "GOV.1.1" and body["decision"] == "ADJUSTED" and body["auditedLevel"] == 3
    assert "Documenté niveau 3" in body["auditorComment"] and "politique-ia.md p.1" in body["auditorComment"]


def test_confirmed_when_document_matches_declaration():
    client, seen = platform({"GOV.1.1": 3})
    token = login(client, "http://p", "auditeur@x", "good")
    review(client, "http://p", token, "a", "GOV.1.1", documented=3, declared=3, justification=justification(FINDING))
    assert seen[0][1]["decision"] == "CONFIRMED" and "auditedLevel" not in seen[0][1]


def test_409_when_not_submitted():
    def handler(request):
        if request.url.path.endswith("/auth/login"):
            return httpx.Response(200, json={"accessToken": "tok"})
        return httpx.Response(409, json={"detail": "pas soumise"})
    client = httpx.Client(transport=httpx.MockTransport(handler))
    with pytest.raises(SystemExit, match="SOUMISE"):
        review(client, "http://p", "tok", "a", "GOV.1.1", 3, 1, "x")


def test_justification_carries_quote_and_source():
    j = justification(FINDING)
    assert "validée par le comité" in j and "politique-ia.md" in j and len(j) <= 2000
