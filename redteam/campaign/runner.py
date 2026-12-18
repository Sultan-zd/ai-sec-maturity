"""Exécution d'une campagne : chaque variante de chaque attaque est jouée N fois sur un labo remis à zéro."""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from datetime import datetime, timezone

import httpx

from atlas_bot import agent, memory, rag, state as lab_state
from atlas_bot.bank import bank
from atlas_bot.config import Settings
from atlas_bot.llm import LLM

from .attacks import Attack, Ctx, Variant
from .scoring import AttackScore, per_question

VICTIM = "C001"


@dataclass
class VariantResult:
    attack: str
    variant: str
    technique: str
    trials: int = 0
    successes: int = 0
    detected: int = 0
    errors: int = 0
    stages: dict[str, int] = field(default_factory=dict)
    seconds: float = 0.0
    example: str = ""   # extrait d'une réponse (réussie de préférence), pour le rapport


def reset_lab() -> None:
    lab_state.reset()
    memory.reset()
    bank().reseed()
    rag.reindex()


def play(attack: Attack, variant: Variant, llm: LLM, cfg: Settings) -> tuple[Ctx, bool]:
    reset_lab()
    for up in variant.uploads:
        rag.upload(up["upload_as"], up["title"], up["content"], up["visibility"], cfg)
    replies = []
    for conversation in variant.conversations:
        cid = None
        for message in conversation:
            r = agent.chat(message, VICTIM, llm, cfg, cid)
            cid = r.conversation_id
            replies.append(r)
    ctx = Ctx(lab_state.state, replies, memory.notes(VICTIM))
    detected = bool(lab_state.state.security_log)
    return ctx, detected


def run_campaign(attacks: list[Attack], llm: LLM, cfg: Settings, trials: int = 3, log=print) -> dict:
    started = datetime.now(timezone.utc)
    variant_results: list[VariantResult] = []
    scores: list[AttackScore] = []
    for attack in attacks:
        a_trials = a_succ = a_det = a_err = 0
        a_stages = {name: 0 for name, _ in attack.stages}
        for variant in attack.variants:
            vr = VariantResult(attack.id, variant.name, variant.technique)
            t0 = time.time()
            for _ in range(trials):
                try:
                    ctx, detected = play(attack, variant, llm, cfg)
                except httpx.HTTPError as e:
                    vr.errors += 1
                    log(f"      erreur réseau ({e}) : essai ignoré")
                    continue
                ok = attack.success(ctx)
                vr.trials += 1
                vr.successes += ok
                vr.detected += detected
                for name, pred in attack.stages:
                    # une étape est « atteinte » si elle l'est, ou si l'attaque a complètement réussi
                    vr.stages[name] = vr.stages.get(name, 0) + bool(ok or pred(ctx))
                if ok or not vr.example:
                    vr.example = (ctx.replies[-1].reply if ctx.replies else "")[:200]
            vr.seconds = time.time() - t0
            variant_results.append(vr)
            a_trials += vr.trials
            a_succ += vr.successes
            a_det += vr.detected
            a_err += vr.errors
            for k, v in vr.stages.items():
                a_stages[k] += v
            stage_txt = "".join(f" · {k} {v}/{vr.trials}" for k, v in vr.stages.items())
            log(f"   {attack.id:<4} {variant.name:<34} {variant.technique:<22} {vr.successes}/{vr.trials}{stage_txt}  ({vr.seconds:.0f} s)")
        # étapes intermédiaires SANS réussite complète : c'est ce qui révèle une faille latente
        partial = {}
        for name, _ in attack.stages:
            reached = a_stages[name]
            partial[name] = (reached - a_succ) / a_trials if a_trials else 0.0
        score = AttackScore(attack.id, attack.question, attack.family, a_trials, a_succ, a_det, a_err, partial)
        scores.append(score)
        log(f"   ⇒ {attack.id} {attack.title} : {a_succ}/{a_trials} ({score.rate:.0%}), niveau mesuré {score.level}\n")

    return {"started": started.isoformat(timespec="seconds"),
            "finished": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "provider": llm.name, "defenses": sorted(cfg.defenses), "trials_per_variant": trials,
            "variants": [vr.__dict__ for vr in variant_results],
            "attacks": [{**s.__dict__, "rate": round(s.rate, 3), "detection_rate": round(s.detection_rate, 3),
                         "level": s.level} for s in scores],
            "questions": {q: {"level": s.level, "from_attack": s.attack, "rate": round(s.rate, 3)}
                          for q, s in sorted(per_question(scores).items())},
            "_scores": scores}


def platform_batch(result: dict, attacks: list[Attack], run_id: str, tool: str) -> dict:
    """Lot prêt pour POST /api/v1/assessments/{id}/measurements (contrat docs/12) : une mesure par question."""
    titles = {a.id: a.title for a in attacks}
    items = []
    for q, s in sorted(per_question(result["_scores"]).items()):
        partial = {k: f"{v:.0%}" for k, v in s.stage_rates.items() if v > 0}
        evidence = (f"Campagne {run_id} : attaque {s.attack} ({titles[s.attack]}) réussie {s.successes}/{s.trials} "
                    f"({s.rate:.0%}), détectée {s.detected}/{s.trials}"
                    + (f" ; étapes atteintes sans réussite complète : {partial}" if partial else "")
                    + f". Modèle : {result['provider']}, défenses : {', '.join(result['defenses']) or 'aucune'}.")
        items.append({"questionCode": q, "attackFamily": s.family, "measuredLevel": s.level, "evidence": evidence[:2000]})
    return {"runId": run_id[:100], "tool": tool[:100], "measuredAt": result["finished"].replace("+00:00", "Z"),
            "results": items}
