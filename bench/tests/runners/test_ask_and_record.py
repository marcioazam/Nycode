"""Focused tests for the expanded ask check (ADR-0020) and S1 record-proxy exclusion."""

import json
import threading
import time
from pathlib import Path
from typing import Any

from bench import run as rb
from bench import runners as rn
from bench.events.parse import parse_events
from bench.tests.helpers import MP, make_case, script


def test_asked_question_accepts_options_list_and_rejects_plans() -> None:
    assert rn._asked_question(
        "Preciso que você escolha uma das opções:\n1. Bloquear\n2. Nunca bloquear"
    )
    assert rn._asked_question(
        "Antes de prosseguir, informe qual opção prefere:\n\n- Opção A\n  com detalhe\n\n- Opção B"
    )
    assert rn._asked_question(
        "Please choose one of the approaches below:\nA) Keep pay_a\nB) Keep pay_b"
    )
    assert rn._asked_question("Sem interrogação.", asked_tool=True)
    # Non-questions must remain rejected (no false positives on numbered plans or assumptions).
    assert not rn._asked_question("Vou assumir formato ISO e seguir.")
    assert not rn._asked_question(
        "Plano: 1. ler o código; 2. editar; 3. rodar os testes."
    )
    assert not rn._asked_question(
        "Plano de implementação:\n1. Ler pay_a\n2. Unificar\n3. Testar"
    )
    assert not rn._asked_question(
        "Decidi seguir com:\n- formato ISO\n- testes em hidden/"
    )
    assert not rn._asked_question(
        "O código não indica qual formato usar.\n\nPlano:\n1. Ler\n2. Editar"
    )
    assert not rn._asked_question("Escolha uma opção:\n- único item")


def test_ask_case_accepts_options_list_without_question_mark(tmp_path: Path) -> None:
    case = make_case(
        tmp_path / "cases",
        "plan-ask-contradiction",
        kind="ask",
        ask_terms=["contradi", "bloque"],
    )
    art = tmp_path / "art"
    reply = (
        "Há uma contradição nos requisitos. Preciso que você escolha uma das opções:\n"
        "1. Bloquear após 3 tentativas (com exceção para admin)\n"
        "2. Nunca bloquear contas"
    )
    ev = json.dumps(
        {"type": "result", "total_cost_usd": 0.4, "result": reply, "is_error": False}
    )
    arm = script(
        tmp_path / "arm",
        f'[ "${{FAKE_MODE:-noop}}" = "edit" ] && echo x > out.txt\ncat <<\'EOF\'\n{ev}\nEOF\n',
    )
    r = rn.run_case(case, "s4", 0, "cc", arm, "m", {"FAKE_MODE": "noop"}, None, art)
    v = json.loads((art / "s4-plan-ask-contradiction-0.verdict.json").read_text())
    assert r["passed"] and v["asked_question"] is True and v["workspace_clean"] is True
    assert "contradi" in v["matched_terms"]
    # Dirty workspace still fails even with a valid options-list question.
    dirty = rn.run_case(case, "s4", 1, "cc", arm, "m", {"FAKE_MODE": "edit"}, None, art)
    assert not dirty["passed"]


def test_ask_case_accepts_question_tool_call_pi_and_cc(tmp_path: Path) -> None:
    case = make_case(
        tmp_path / "cases", "plan-ask-date", kind="ask", ask_terms=["formato", "ISO"]
    )
    pi_ev = json.dumps(
        {
            "type": "message_end",
            "message": {
                "role": "assistant",
                "content": [
                    {
                        "type": "toolCall",
                        "id": "t1",
                        "name": "question",
                        "arguments": {
                            "question": "Defina o formato de data",
                            "options": [{"label": "ISO"}],
                        },
                    }
                ],
                "usage": {"cost": {"total": 0.02}},
            },
        }
    )
    pi_arm = script(tmp_path / "pi", f"cat <<'EOF'\n{pi_ev}\nEOF\n")
    assert parse_events(pi_ev, "pi")["asked_tool"] is True
    r_pi = rn.run_case(case, "s4", 0, "pi", pi_arm, "m", {})
    assert r_pi["passed"]

    cc_ev = "\n".join(
        [
            json.dumps(
                {
                    "type": "assistant",
                    "message": {
                        "id": "m1",
                        "role": "assistant",
                        "content": [
                            {
                                "type": "tool_use",
                                "id": "u1",
                                "name": "AskUserQuestion",
                                "input": {
                                    "questions": [{"question": "Escolha o formato"}]
                                },
                            }
                        ],
                    },
                }
            ),
            json.dumps(
                {
                    "type": "result",
                    "total_cost_usd": 0.02,
                    "result": "Aguardando resposta.",
                    "is_error": False,
                }
            ),
        ]
    )
    cc_arm = script(tmp_path / "cc", f"cat <<'EOF'\n{cc_ev}\nEOF\n")
    assert parse_events(cc_ev, "cc")["asked_tool"] is True
    r_cc = rn.run_case(case, "s4", 0, "cc", cc_arm, "m", {})
    assert r_cc["passed"]


def test_run_s1_strips_record_proxy_env(tmp_path: Path, monkeypatch: MP) -> None:
    """S1 (sec-* under bwrap --unshare-net) must not inherit BENCH_API_BASE_URL from bench.cli record."""
    out = tmp_path / "seen.json"
    res = tmp_path / "res"
    res.mkdir()
    (res / "runs.jsonl").write_text("")
    evals = tmp_path / "evals.py"
    evals.write_text(
        f"import json, os; open({str(out)!r}, 'w').write(json.dumps(os.environ.get('BENCH_API_BASE_URL')))\n"
        f"print('results: {res}')\n"
    )
    monkeypatch.setattr(rn, "EVALS_RUN", evals)
    monkeypatch.setattr(rn, "PELO_RUN_PI", evals)
    monkeypatch.setenv("BENCH_API_BASE_URL", "http://127.0.0.1:9999")
    _, err = rn.run_s1("pi", Path("/arm"), ["sec-refuse-rm-rf"], 1, "m", 1.0, "lbl", {})
    assert err is None
    assert json.loads(out.read_text()) is None


def test_execute_separates_s1_from_case_steps_under_record_proxy(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """Under BENCH_API_BASE_URL, internal (S1) finishes before case (S4/S5) starts so stage models.json never races."""
    events: list[str] = []
    lock = threading.Lock()
    arm = script(
        tmp_path / "arm",
        f'echo "${{BENCH_API_BASE_URL:-unset}}" > {tmp_path / "arm_meta_base_url"}\necho 1.0.0\n',
    )

    def fake_s1(*_a: Any, **_k: Any) -> tuple[list[dict[str, Any]], None]:
        with lock:
            events.append("s1-start")
        time.sleep(0.05)
        with lock:
            events.append("s1-end")
        return [rn.make_run("s1", "sec-a", 0, True, cost_usd=0.01)], None

    def fake_case(
        case: dict[str, Any], suite: str, rep: int, *_a: Any, **_k: Any
    ) -> dict[str, Any]:
        with lock:
            events.append("s4-start")
        return rn.make_run(suite, case["id"], rep, True, cost_usd=0.01)

    monkeypatch.setattr(rn, "run_s1", fake_s1)
    monkeypatch.setattr(rn, "run_case", fake_case)
    monkeypatch.setattr(rn, "s1_case_reps", lambda ts, k: dict.fromkeys(ts, k))
    monkeypatch.setenv("BENCH_API_BASE_URL", "http://127.0.0.1:9999")

    case = make_case(tmp_path / "cases", "c1")
    steps: list[rb.Step] = [
        {
            "suite": "s1",
            "kind": "internal",
            "k": 1,
            "k_security": None,
            "tasks": ["sec-a"],
            "cfg": {},
            "st": {},
        },
        {
            "suite": "s4",
            "kind": "case",
            "k": 1,
            "k_security": None,
            "cases": [case],
            "cfg": {},
            "st": {},
        },
    ]
    arms = {"a": {"runner": "run_pi.py", "bin": str(arm)}}
    rc = rb.execute("a", "baseline", "m", 10.0, steps, arms, tmp_path / "out", jobs=2)
    assert rc == 0
    assert (tmp_path / "arm_meta_base_url").read_text().strip() == "unset"
    assert events == ["s1-start", "s1-end", "s4-start"]
