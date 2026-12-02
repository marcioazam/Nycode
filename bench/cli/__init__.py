"""bench subcommands added after bench/run.py reached its size limit; `python3 -m bench.cli <cmd>` also runs every
bench/run.py subcommand (anything not listed in COMMANDS goes to bench.run.main).

  select        build the arm, fingerprint every planned task, prefill reused runs, or repost a cached verdict
  cache-store   store the runs a gated round measured and its final verdict in the local cache
  bundle-guard  fail when a bundle input is classified non-functional (bench/arms/nycode runs it on every select; bundle inputs and copy-assets sources)
"""

import argparse
import json
import os
import sys
from pathlib import Path

from bench import gate, run, stats
from bench.classify import affects
from bench.select import cache, fingerprint, plan

CACHED_EXIT = 20  # select: the verdict is cached; exit CACHED_EXIT + stats.EXIT code
COMMANDS = ("select", "cache-store", "bundle-guard")


def _base_keys(base: Path) -> dict[str, str]:
    """keys.json, else the selection.json of a base recorded with `select --fresh` (RUNBOOK), else none."""
    f, s = base / "keys.json", base / "selection.json"
    if f.exists():
        return dict(json.loads(f.read_text()))
    if s.exists():
        return {i: t["key"] for i, t in json.loads(s.read_text())["tasks"].items()}
    return {}


def cmd_select(a: argparse.Namespace) -> int:
    arms, suites_cfg = (
        run.load_toml(run.BENCH / "arms.toml"),
        run.load_toml(run.BENCH / "suites.toml"),
    )
    os.environ.update(arms[a.arm].get("env", {}))
    tier = run.resolve_tier(a.tier, suites_cfg)
    steps = run.build_plan(tier, suites_cfg)
    kind, bin_ = run.arm_info(a.arm, arms)
    meta = run.arm_meta(
        a.arm, arms, kind, bin_, a.model, 0.0
    )  # builds the stage: the artifact exists after this
    art = fingerprint.artifact(run.REPO)
    ck = plan.keys(
        steps,
        art,
        a.model,
        meta.get("overlay_sha"),
        max(1, a.jobs),
        fingerprint.harness(run.REPO),
        arms[a.arm].get("env", {}),
    )
    b_runs, _ = gate.load_round(a.base)
    a.out.mkdir(parents=True, exist_ok=True)
    gk = plan.gate_key(ck, a.base)
    (a.out / "gate-key").write_text(gk + "\n")
    hit = None if a.no_cache or a.fresh else cache.load_verdict(gk)
    if hit:
        v = hit["verdict"]
        (a.out / "verdict.json").write_text(json.dumps(v, indent=2) + "\n")
        note = "\n- Veredito reutilizado: mesmo artefato, mesmas tarefas, mesma base e mesmo código de gate (nenhuma execução nova)\n"
        (a.out / "summary.md").write_text(hit["summary"].rstrip("\n") + note)
        print(f"select: cached verdict {v['verdict']} (gate key {gk[:12]})")
        return CACHED_EXIT + (
            5 if v["verdict"] == "NOT_VERIFIED" else stats.EXIT[v["verdict"]]
        )
    sel = plan.select(steps, ck, b_runs, _base_keys(a.base)) | {
        "artifact": art,
        "overlay_sha": meta.get("overlay_sha"),
    }
    if a.fresh:
        for t in sel["tasks"].values():
            t.update(source="live", reused=0)
    plan.prefill(a.out, sel, b_runs)
    src = [t["source"] for t in sel["tasks"].values()]
    print(
        f"select: {len(src)} tasks: {src.count('base')} from the base, {src.count('cache')} from the cache, {src.count('live')} live"
    )
    return 0


def cmd_cache_store(a: argparse.Namespace) -> int:
    n = cache.store_runs(plan.measured(a.out))
    stored = False
    vf, sf, kf = a.out / "verdict.json", a.out / "summary.md", a.out / "gate-key"
    if vf.exists() and sf.exists() and kf.exists():
        stored = cache.store_verdict(
            kf.read_text().strip(), json.loads(vf.read_text()), sf.read_text()
        )
    print(f"cache-store: {n} runs, verdict {'stored' if stored else 'not final'}")
    return 0


def cmd_bundle_guard(a: argparse.Namespace) -> int:
    inputs: list[str] = []
    if a.inputs.exists():
        inputs = json.loads(a.inputs.read_text())
    else:
        print(
            f"bundle-guard: {a.inputs} missing, checking copy-assets only",
            file=sys.stderr,
        )
    bad = affects.misclassified_inputs([*inputs, *affects.copy_asset_sources(run.REPO)])
    for b in bad:
        print(
            f"bundle-guard: bundled but classified non-functional: {b}", file=sys.stderr
        )
    return 1 if bad else 0


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if not args or args[0] not in COMMANDS:
        return run.main(args)
    p = argparse.ArgumentParser(prog="bench")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("select")
    s.add_argument("--arm", default="nycode")
    s.add_argument("--tier", default="pr")
    s.add_argument("--model", required=True)
    s.add_argument("--base", type=Path, required=True)
    s.add_argument("--out", type=Path, required=True)
    s.add_argument("--jobs", type=int, default=int(os.environ.get("BENCH_JOBS", "4")))
    s.add_argument(
        "--no-cache",
        action="store_true",
        help="ignore a cached verdict (runs stay reusable)",
    )
    s.add_argument(
        "--fresh",
        action="store_true",
        help="record a new base: every task live, keys still written to selection.json",
    )
    c = sub.add_parser("cache-store")
    c.add_argument("--out", type=Path, required=True)
    g = sub.add_parser("bundle-guard")
    g.add_argument("--inputs", type=Path, required=True)
    a = p.parse_args(args)
    return {
        "select": cmd_select,
        "cache-store": cmd_cache_store,
        "bundle-guard": cmd_bundle_guard,
    }[a.cmd](a)
