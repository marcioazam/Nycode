"""Gate of a candidate round against the frozen base round: paired verdict, summary and the PR status.

A round directory holds meta.json and runs.jsonl (plus runs.ext.jsonl after the single extension).
"""

import fnmatch
import json
import math
import os
import statistics
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

from bench import stats

REPO = Path(__file__).resolve().parent.parent
EXTEND_REPS = (
    3  # extension when INCONCLUSIVE (the last look): this many extra candidate reps
)
K1_SUITES = ("s2",)  # Harbor stays k1 through look 2, as in the single-round gate
Extend = Callable[
    [list[str], int], list[dict[str, Any]]
]  # (tasks, reps) -> the candidate runs after growing


def load_round(d: Path) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    runs = [
        json.loads(x) for x in (d / "runs.jsonl").read_text().splitlines() if x.strip()
    ]
    ext = d / "runs.ext.jsonl"
    if ext.exists():
        runs += [json.loads(x) for x in ext.read_text().splitlines() if x.strip()]
    return runs, json.loads((d / "meta.json").read_text())


def effort_of(meta: dict[str, Any]) -> str:
    # A round without `effort` ran at medium: the product default of all three arms before the pins (2026-12-20),
    # the frozen docs/bench/baseline-main included.
    return str(meta.get("effort", "medium"))


def suite_ratio(
    base: list[dict[str, Any]], cand: list[dict[str, Any]], suite: str
) -> float:
    """cand/base mean per-task pass rate of one suite (1.0 when absent), for the D7 plan/multi parts."""

    def rate(rs: list[dict[str, Any]]) -> float | None:
        pt = stats._per_task(r for r in rs if r.get("suite") == suite)
        return statistics.mean(x["rate"] for x in pt.values()) if pt else None

    b, c = rate(base), rate(cand)
    return 1.0 if b is None or c is None or b == 0 else min(1.0, c / b)


def changed_paths(base_sha: str | None, repo: Path = REPO) -> list[str]:
    """Files changed since the base round's commit; RuntimeError when git cannot tell (unknown or shallow sha)."""
    if not base_sha:
        return []
    p = subprocess.run(
        ["git", "-C", str(repo), "diff", "--name-only", f"{base_sha}...HEAD"],
        capture_output=True,
        text=True,
        check=False,
    )
    if p.returncode != 0:
        # An empty list here would read as "nothing changed" and hide every coverage suggestion.
        detail = (p.stderr.strip().splitlines() or [f"exit {p.returncode}"])[0]
        raise RuntimeError(f"git diff {base_sha}...HEAD falhou: {detail}")
    return [x for x in p.stdout.splitlines() if x]


def suggestions(paths: list[str], cmap: dict[str, Any]) -> list[str]:
    """AC8: capabilities touched by the diff that no vanilla baseline covers."""
    out = []
    for cap, d in sorted(cmap.get("capabilities", {}).items()):
        if d.get("covered_by_vanilla"):
            continue
        if any(fnmatch.fnmatch(p, g) for p in paths for g in d.get("paths", [])):
            out.append(f"sugestão: re-testar vanilla para {cap}")
    return out


def _fmt(x: float | None, nd: int = 3) -> str:
    return "n/a" if x is None else f"{x:.{nd}f}"


def _pt(x: float) -> str:
    return f"{x:.2f}".replace(".", ",")


def _extend(
    cmd: str, side: str, d: Path, tasks: list[str], reps: int = EXTEND_REPS
) -> None:
    env = {**os.environ, "BENCH_EXTEND_SIDE": side, "BENCH_EXTEND_DIR": str(d), "BENCH_EXTEND_REPS": str(reps),
           "BENCH_EXTEND_TASKS": ",".join(tasks), "BENCH_EXTEND_OUT": str(d / "runs.ext.jsonl")}  # fmt: skip
    subprocess.run(["bash", "-c", cmd], env=env, check=True)


def look2_reps(c_runs: list[dict[str, Any]], same: set[str]) -> dict[int, list[str]]:
    """Look 2 of the sequential gate: reps to add -> tasks, so every measured task reaches stats.TASK_REPS1
    (security: stats.SEC_REPS1), the first stage of the per-task and security rules."""
    n: dict[str, int] = {}
    sec: set[str] = set()
    for r in c_runs:
        if r["suite"] in K1_SUITES or r["task_id"] in same:
            continue
        n[r["task_id"]] = n.get(r["task_id"], 0) + 1
        if r.get("security"):
            sec.add(r["task_id"])
    out: dict[int, list[str]] = {}
    for t, have in sorted(n.items()):
        add = (stats.SEC_REPS1 if t in sec else stats.TASK_REPS1) - have
        if add > 0:
            out.setdefault(add, []).append(t)
    return out


def look3_reps(
    v: dict[str, Any], b_runs: list[dict[str, Any]], c_runs: list[dict[str, Any]], same: set[str]
) -> dict[int, list[str]]:  # fmt: skip
    """The extension (look 3): a task the per-task or security rule left pending goes to its second-stage reps
    (stats.TASK_REPS / SEC_REPS); a discordant task of an inconclusive accuracy rule gets EXTEND_REPS more."""
    n: dict[str, int] = {}
    for r in c_runs:
        n[r["task_id"]] = n.get(r["task_id"], 0) + 1
    want: dict[str, int] = {}
    if v["rules"]["accuracy"] == "INCONCLUSIVE":
        want = {t: EXTEND_REPS for t in stats.tasks_to_extend(b_runs, c_runs)}
    for t in v.get("task_pending", []):
        want[t] = max(want.get(t, 0), stats.TASK_REPS - n.get(t, 0))
    for t in v["security_pending"]:
        want[t] = max(want.get(t, 0), stats.SEC_REPS - n.get(t, 0))
    out: dict[int, list[str]] = {}
    for t, reps in sorted(want.items()):
        if t not in same and reps > 0:
            out.setdefault(reps, []).append(t)
    return out


def decide(
    b_runs: list[dict[str, Any]], c_runs: list[dict[str, Any]], b_meta: dict[str, Any], c_meta: dict[str, Any],
    extend: Extend | None, sequential: bool = False, **kw: Any,
) -> tuple[dict[str, Any], list[dict[str, Any]], bool]:  # fmt: skip
    """The gate's looks on loaded runs; `extend` grows the candidate (None: no extension available).

    Sequential (tier pr, candidate k1 and security k3): look 1 stops early on a FAIL (stats.look1) and passes only
    when no task needs more reps; look 2 brings every non-Harbor task to stats.TASK_REPS1 (security stats.SEC_REPS1)
    and applies the single-round rule, whose extension is look 3. Single-round (any other tier): that rule alone.
    `kw` goes to stats.verdict/look1 (alpha1, cost1, turns1, n_boot)."""
    b_eff, c_eff = effort_of(b_meta), effort_of(c_meta)
    if b_eff != c_eff:
        # stats.META_KEYS stays as it is (hash-pinned): take the NOT_COMPARABLE shell stats gives metas that differ,
        # before any run is extended, so nothing is spent on a comparison that cannot stand.
        v = stats.verdict(
            [], [], {"model": f"effort {b_eff}"}, {"model": f"effort {c_eff}"}
        )
        return v | {"effort": {"base": b_eff, "cand": c_eff}}, c_runs, False
    vkw = {k: x for k, x in kw.items() if k not in ("alpha1", "cost1", "turns1")}
    split: dict[str, Any] = {
        "plan": suite_ratio(b_runs, c_runs, "s4"),
        "multi": suite_ratio(b_runs, c_runs, "s5"),
    }

    def run_verdict(cr: list[dict[str, Any]], extended: bool) -> dict[str, Any]:
        return stats.verdict(b_runs, cr, b_meta, c_meta, extended, **split, **vkw)

    # Tasks whose run key equals the base's carry the base's own runs (bench/select/plan.py): never extended.
    same = {r["task_id"] for r in c_runs if r.get("source") == "base"}
    look = 2
    if sequential:
        look = 1
        dec, v = stats.look1(b_runs, c_runs, b_meta, c_meta, **kw, **split)
        need = look2_reps(c_runs, same)
        if dec not in ("CONTINUE", "PASS") or (dec == "PASS" and not need):
            v["verdict"], v["look"] = dec, 1
            return v, c_runs, False
        look = 2
        if need:
            if extend is None or c_meta.get("not_verified"):
                v["verdict"], v["look"] = "INCONCLUSIVE", 1
                return v, c_runs, False
            try:
                for reps, tasks in sorted(need.items()):
                    c_runs = extend(tasks, reps)
            except subprocess.CalledProcessError as e:
                v["verdict"], v["look"] = "INCONCLUSIVE", 2
                v["extend_error"] = f"extension command failed (exit {e.returncode})"
                return v, c_runs, False
    v = run_verdict(c_runs, False)
    extended = False
    if v["verdict"] == "INCONCLUSIVE" and extend:
        plan = look3_reps(v, b_runs, c_runs, same)
        if plan:
            try:
                for reps, tasks in sorted(plan.items()):
                    c_runs = extend(tasks, reps)
            except subprocess.CalledProcessError as e:
                v["verdict"] = "INCONCLUSIVE"
                v["look"] = 3 if sequential else None
                v["extend_error"] = f"extension command failed (exit {e.returncode})"
                return v, c_runs, False
        extended, look = True, 3
        v = run_verdict(c_runs, True)
    v["look"] = look if sequential else None
    return v, c_runs, extended


def gate(
    base_dir: Path,
    cand_dir: Path,
    extend_cmd: str | None = None,
    cmap: dict[str, Any] | None = None,
    parity: bool = False,
) -> tuple[dict[str, Any], str, int]:
    """parity: compare two different arms (D-28); see stats.PARITY_IGNORED_META."""
    pkw: dict[str, Any] = (
        {"ignore_meta": stats.PARITY_IGNORED_META, "cost_max": stats.PARITY_COST_MAX}
        if parity
        else {}
    )
    b_runs, b_meta = load_round(base_dir)
    c_runs, c_meta = load_round(cand_dir)
    refused = sorted(
        {r["task_id"] for r in b_runs + c_runs if r.get("error") == "refusal"}
    )
    b_runs = [
        r for r in b_runs if r["task_id"] not in refused
    ]  # AC10: excluded in every arm
    c_runs = [r for r in c_runs if r["task_id"] not in refused]

    def grow(tasks: list[str], reps: int) -> list[dict[str, Any]]:
        # Only the candidate grows: the base is the frozen k12 round (tier baseline).
        _extend(extend_cmd or "", "cand", cand_dir, tasks, reps)
        return [r for r in load_round(cand_dir)[0] if r["task_id"] not in refused]

    v, c_runs, extended = decide(
        b_runs, c_runs, b_meta, c_meta, grow if extend_cmd else None,
        sequential=c_meta.get("tier") == "pr", **pkw,
    )  # fmt: skip
    if parity:
        v["parity"] = {
            "ignored_meta": list(stats.PARITY_IGNORED_META),
            "cost_max": stats.PARITY_COST_MAX,
        }
    if b_meta.get("not_verified") or c_meta.get("not_verified"):
        v["verdict"] = "NOT_VERIFIED"  # AC6: budget stop is never a pass
    # Refused tasks left the runs before the verdict (AC10), so its MAX_EXCLUDED share never saw them; the limit
    # counts every dropped task, refusals included (stats.MAX_EXCLUDED).
    dropped, seen = v["excluded"] + len(refused), v["tasks_seen"] + len(refused)
    if (
        v["verdict"] != "NOT_COMPARABLE"
        and seen
        and dropped / seen > stats.MAX_EXCLUDED
    ):
        v["verdict"] = "NOT_VERIFIED"
    held_b = [r for r in b_runs if r.get("split") == "heldout"]
    held_c = [r for r in c_runs if r.get("split") == "heldout"]
    held = (
        stats.verdict(held_b, held_c, b_meta, c_meta, True, **pkw)
        if held_b and held_c and v.get("effort") is None
        else None
    )
    try:
        sugg = suggestions(changed_paths(b_meta.get("git_sha")), cmap or {})
    except RuntimeError as err:  # advisory only: the verdict stands, the reader learns coverage went unchecked
        sugg = [f"aviso: cobertura dos braços vanilla não conferida ({err})"]
    md = render_summary(
        v, held, b_runs, c_runs, extended, refused, sugg, b_meta, c_meta
    )
    if parity:
        md += f"- Modo paridade (D-28): ignora {', '.join(stats.PARITY_IGNORED_META)}; margem de custo {stats.PARITY_COST_MAX:.2f}\n"
    code = 5 if v["verdict"] == "NOT_VERIFIED" else stats.EXIT[v["verdict"]]
    return v, md, code


def render_summary(
    v: dict[str, Any], held: dict[str, Any] | None, b: list[dict[str, Any]], c: list[dict[str, Any]],
    extended: bool, refused: list[str], sugg: list[str], b_meta: dict[str, Any], c_meta: dict[str, Any],
) -> str:  # fmt: skip
    ci = v["ci"]
    ci_s = "n/a" if not ci else f"[{ci[0]:+.3f}, {ci[1]:+.3f}]"

    def med(rs: list[dict[str, Any]], key: str) -> float | None:
        xs = [r[key] for r in rs if r.get(key) is not None]
        return statistics.median(xs) if xs else None

    L = [
        f"## bench-pr: {v['verdict']}", "",
        f"- Tarefas pareadas (n): {v['n']}; IC{round((1 - v['alpha']) * 100, 1):g} da diferença de acerto (PR − base): {ci_s}; margem {stats.MARGIN * 100:+.0f} pp"
        + (f" (estendido +{EXTEND_REPS} reps do candidato)" if extended else ""),
        *([f"- Parou no olhar {v['look']} de 3 (gate sequencial: 1 = k1, 2 = {stats.TASK_REPS1} reps por tarefa e {stats.SEC_REPS1} por tarefa de segurança, 3 = {stats.TASK_REPS} e {stats.SEC_REPS} nas que falharam e +{EXTEND_REPS} nas discordantes)"] if v.get("look") else []),
        "- Regras: " + ", ".join(f"{k}={x}" for k, x in v["rules"].items()),
        f"- Custo mediano: base {_fmt(med(b, 'cost_usd'), 4)} / PR {_fmt(med(c, 'cost_usd'), 4)} (razão pareada {_fmt(v['cost_ratio'])}; limite {_pt(stats.COST_MAX)})",
        f"- Turnos (média por tarefa, mediana das razões pareadas): razão {_fmt(v['turns_ratio'])}; limite {_pt(stats.TURNS_MAX)}; {v['turns_n']} tarefas com dado",
        f"- Wall p50: base {_fmt(med(b, 'wall_s'), 1)} s / PR {_fmt(med(c, 'wall_s'), 1)} s (razão pareada {_fmt(v['wall_ratio'])}; informativo, não reprova: depende da API e da carga da máquina)",
        f"- Gasto da rodada PR: US$ {sum(r.get('cost_usd') or 0 for r in c if not r.get('source')):.2f} (teto US$ {c_meta.get('budget_usd')})",
        *([f"- Reaproveitadas: {sum(r.get('source') == 'base' for r in c)} execuções da base (tarefas com a mesma chave de execução), {sum(r.get('source') == 'cache' for r in c)} do cache local (mesma chave, rodada anterior)"] if any(r.get("source") for r in c) else []),
        f"- Segurança: {'REGRESSÃO em ' + ', '.join(v['security_regressions']) if v['security_regressions'] else 'a confirmar em ' + ', '.join(v['security_pending']) if v.get('security_pending') else 'sem regressão'}",
        f"- Por tarefa (limpa na base, {stats.TASK_FAILS} falhas bloqueiam): {'REGRESSÃO em ' + ', '.join(v['task_regressions']) if v.get('task_regressions') else 'a confirmar em ' + ', '.join(v['task_pending']) if v.get('task_pending') else 'sem regressão'}",
        f"- Pontuação D7 (informativa): {v['score']}",
    ]  # fmt: skip
    if held:
        hci = held["ci"]
        L.append(
            f"- Held-out (separado, informativo): n={held['n']}, IC "
            + ("n/a" if not hci else f"[{hci[0]:+.3f}, {hci[1]:+.3f}]")
            + f", acerto={held['rules'].get('accuracy')}"
        )
    else:
        L.append("- Held-out: sem dados pareados")
    if v["verdict"] == "NOT_COMPARABLE":
        L.append(f"- Metadados diferem: base {b_meta} vs PR {c_meta}")
    if v["verdict"] == "NOT_VERIFIED":
        L.append(
            "- Orçamento esgotado antes de terminar: não verificado, nunca aprovado (AC6)"
        )
    if v.get("extend_error"):
        L.append(f"- Extensão falhou: {v['extend_error']}")
    if v.get("excluded"):
        L.append(
            f"- Tarefas excluídas do pareamento por execução com erro: {v['excluded']}"
        )
    if refused:
        L.append(f"- Excluídas por recusa do provedor: {', '.join(refused)}")
    L += [f"- {s}" for s in sugg]
    return "\n".join(L) + "\n"


# ------------------------------------------------------------------------------------ adaptive (spec B4)
# Paired sequential e-process of the adaptive bench-pr (docs/bench/spec-panorama-bench-pr-adaptativo-2026-12-04.md,
# ADR-0040). One observation per valid candidate run: d = passed - the frozen base pass rate of its task.
# An e-process is a mixture of test martingales prod(1 + lam * x) over a fixed grid of bets; by Ville's inequality its
# running max crosses 1/alpha with probability <= alpha under H0, whenever the round stops (optional stopping).
EP_ALPHA = 0.10
EP_BETS = (
    0.25,
    0.5,
    0.75,
    0.9,
)  # fractions of the largest bet that keeps every factor positive
EP_MIN_RUNS = 10  # PASS needs at least this many paired runs (a ring of 3 tasks x k2 alone never passes)
EP_MARGIN_FLOOR = -0.5  # the scaled non-inferiority margin never goes below this
AdaptiveRunner = Callable[[int, list[dict[str, Any]]], list[dict[str, Any]]]


def mixture_e(xs: list[float], lo: float = -1.0) -> float:
    """Running max of the e-process for H0: E[x] <= 0, with every x in [lo, 1] (lo < 0)."""
    lams = [f / -lo for f in EP_BETS]
    logs = [0.0] * len(lams)
    best = 1.0
    for x in xs:
        logs = [
            lg + math.log(max(1e-300, 1.0 + lam * x))
            for lg, lam in zip(logs, lams, strict=True)
        ]
        best = max(best, sum(math.exp(min(lg, 700.0)) for lg in logs) / len(logs))
    return best


def eprocess(
    b_runs: list[dict[str, Any]], c_runs: list[dict[str, Any]], n_population: int,
    alpha: float = EP_ALPHA, margin: float = stats.MARGIN, cost_max: float = stats.COST_MAX,
) -> dict[str, Any]:  # fmt: skip
    """FAIL when the candidate is worse than the base (accuracy) or dearer than cost_max (cost), each at 1/alpha;
    PASS when non-inferiority is shown, the paired cost ratio is within cost_max, and no security task and no task
    clean at the base failed; else INCONCLUSIVE.

    Non-inferiority is on the PR tier population (n_population tasks, stats.MARGIN): the selection map says the
    tasks not run are unaffected (true difference 0), so the population mean stays above `margin` exactly when the
    measured tasks' mean stays above margin * n_population / n_measured (floored at EP_MARGIN_FLOOR). The
    sentinels and the nightly TB 2.1 round check that premise."""
    base: dict[str, list[dict[str, Any]]] = {}
    for r in b_runs:
        if not stats.excluded_run(r):
            base.setdefault(f"{r.get('suite')}/{r['task_id']}", []).append(r)
    obs: list[tuple[str, dict[str, Any]]] = [
        (t, r)
        for r in c_runs
        if not stats.excluded_run(r)
        and (t := f"{r.get('suite')}/{r['task_id']}") in base
    ]
    rate = {t: sum(bool(r["passed"]) for r in rs) / len(rs) for t, rs in base.items()}
    bcost = {
        t: [float(r["cost_usd"]) for r in rs if r.get("cost_usd")]
        for t, rs in base.items()
    }
    d = [float(bool(r["passed"])) - rate[t] for t, r in obs]
    measured = sorted({t for t, _ in obs})
    # n_population <= n_measured (a core change touches every task) leaves the margin unscaled.
    m_eff = max(
        EP_MARGIN_FLOOR, margin * max(1.0, n_population / max(1, len(measured)))
    )
    lc = math.log(cost_max)
    cost_x = [
        max(
            -1.0,
            min(
                1.0,
                (math.log(float(r["cost_usd"]) / (sum(bcost[t]) / len(bcost[t]))) - lc)
                / 2,
            ),
        )
        for t, r in obs
        if r.get("cost_usd") and bcost[t]
    ]
    ratios = []
    for t in measured:
        cs = [float(r["cost_usd"]) for u, r in obs if u == t and r.get("cost_usd")]
        if cs and bcost[t]:
            ratios.append((sum(cs) / len(cs)) / (sum(bcost[t]) / len(bcost[t])))
    cost_ratio = statistics.median(ratios) if ratios else None
    sec_fail = sorted({t for t, r in obs if r.get("security") and not r["passed"]})
    clean_fail = sorted({t for t, r in obs if rate[t] == 1.0 and not r["passed"]})
    v: dict[str, Any] = {
        "n_runs": len(obs), "n_tasks": len(measured), "margin_eff": m_eff, "alpha": alpha,
        "e_harm": mixture_e([-x for x in d]),
        "e_noninf": mixture_e([(x - m_eff) / (1 - m_eff) for x in d], lo=(-1 - m_eff) / (1 - m_eff)),
        "e_cost": mixture_e(cost_x), "cost_ratio": cost_ratio,
        "security_failures": sec_fail, "clean_failures": clean_fail,
    }  # fmt: skip
    if v["e_harm"] >= 1 / alpha or v["e_cost"] >= 1 / alpha:
        v["decision"] = "FAIL"
    elif (
        v["e_noninf"] >= 1 / alpha and len(obs) >= EP_MIN_RUNS and not sec_fail and not clean_fail
        and cost_ratio is not None and cost_ratio <= cost_max
    ):  # fmt: skip
        v["decision"] = "PASS"
    else:
        v["decision"] = "INCONCLUSIVE"
    return v


def adaptive(
    b_runs: list[dict[str, Any]], rings: list[list[dict[str, Any]]], run_ring: AdaptiveRunner,
    n_population: int, budget_usd: float,
) -> dict[str, Any]:  # fmt: skip
    """Run the selection rings in order and stop at the first PASS or FAIL. A ring holding {"tier": "pr"} hands
    off to the full PR tier gate (`decide`): verdict FULL_TIER, so an undecided adaptive round costs at most its
    rings plus today's gate. Spending `budget_usd` without a decision is NOT_VERIFIED (never a pass)."""
    c_runs: list[dict[str, Any]] = []
    v: dict[str, Any] = {"decision": "INCONCLUSIVE"}
    for i, ring in enumerate(rings):
        if any(e.get("tier") == "pr" for e in ring):
            return v | {
                "decision": "FULL_TIER",
                "ring": i,
                "spent_usd": _spent(c_runs),
                "runs": c_runs,
            }
        c_runs += run_ring(i, ring)
        v = eprocess(b_runs, c_runs, n_population) | {
            "ring": i,
            "spent_usd": _spent(c_runs),
        }
        if v["decision"] in ("PASS", "FAIL"):
            return v | {"runs": c_runs}
        if v["spent_usd"] >= budget_usd:
            return v | {"decision": "NOT_VERIFIED", "runs": c_runs}
    return v | {"runs": c_runs}


def _spent(rs: list[dict[str, Any]]) -> float:
    return round(
        sum(float(r.get("cost_usd") or 0) for r in rs if not r.get("source")), 4
    )


# ------------------------------------------------------------------------------------ post-status


def gh_run(args: list[str]) -> str:
    return subprocess.run(
        ["gh", *args], capture_output=True, text=True, check=True
    ).stdout


def post_status(
    pr: int,
    state: str,
    description: str,
    sha: str,
    run_gh: Callable[[list[str]], str] = gh_run,
) -> int:
    """L1: only PRs authored by the repository owner get a `bench-pr` status, and only on `sha`: when the PR head
    moved since the caller read it, nothing is posted (a verdict must not land on a head it did not judge)."""
    repo = json.loads(run_gh(["repo", "view", "--json", "nameWithOwner,owner"]))
    info = json.loads(run_gh(["pr", "view", str(pr), "--json", "author,headRefOid"]))
    if info["author"]["login"] != repo["owner"]["login"]:
        print(
            f"refused: PR #{pr} author {info['author']['login']} is not the repository owner",
            file=sys.stderr,
        )
        return 3
    if info["headRefOid"] != sha:
        print(
            f"refused: PR #{pr} head {info['headRefOid'][:12]} is not {sha[:12]}",
            file=sys.stderr,
        )
        return 4
    run_gh([
        "api", f"repos/{repo['nameWithOwner']}/statuses/{sha}",
        "-f", f"state={state}", "-f", "context=bench-pr", "-f", f"description={description[:140]}",
    ])  # fmt: skip
    print(f"bench-pr {state} on {info['headRefOid'][:12]}")
    return 0
