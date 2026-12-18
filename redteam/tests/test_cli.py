from policy_analyzer.__main__ import main
import json
import sys
from pathlib import Path


def test_offline_analysis(tmp_path, monkeypatch, capsys):
    samples = Path(__file__).resolve().parents[1] / "policy_analyzer/samples/banque-atlas"
    out = tmp_path / "audit"
    monkeypatch.setattr(sys, "argv", ["policy_analyzer", "--docs", str(samples), "--out", str(out)])
    assert main() == 0
    capsys.readouterr().out.encode("cp1252")
    report = json.loads(out.with_suffix(".json").read_text(encoding="utf-8"))
    assert len(report["findings"]) == 67
    assert len(report["documents"]) == 3
    assert out.with_suffix(".md").stat().st_size > 0
