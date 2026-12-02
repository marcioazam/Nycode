"""bench subcommands added after bench/run.py reached its size limit; `python3 -m bench.cli <cmd>` also runs every
bench/run.py subcommand (anything not listed in COMMANDS goes to bench.run.main).

  select        build the arm, fingerprint every planned task, prefill reused runs, or repost a cached verdict
  cache-store   store the runs a gated round measured and its final verdict in the local cache
  bundle-guard  fail when a bundle input is classified non-functional (bench/arms/nycode runs it on every select; bundle inputs and copy-assets sources)
  publish       after a PASS: write the round file, update the per-task base and the README blocks (--check: CI)
"""

import argparse
import datetime
import json
import os
import sys
from pathlib import Path

from bench import gate, run, stats
from bench.classify import affects
from bench.ledger import base as ledger
from bench.publish import readme, rounds
from bench.select import cache, fingerprint, plan

CACHED_EXIT = 20  # select: the verdict is cached; exit CACHED_EXIT + stats.EXIT code
COMMANDS = ("select", "cache-store", "bundle-guard", "publish")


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
    sel = plan.select(steps, ck, b_runs, ledger.load_keys(a.base)) | {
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


def cmd_publish(a: argparse.Namespace) -> int:
    if a.check:
        bad = readme.check(a.repo)
        for n in bad:
            print(
                f"publish --check: README.md block `{n}` differs from docs/bench; run `python3 -m bench.cli publish --render`",
                file=sys.stderr,
            )
        return 1 if bad else 0
    if a.render:
        readme.write(a.repo)
        return 0
    if not (a.cand and a.pr and a.sha):
        print("publish: --cand, --pr and --sha are required", file=sys.stderr)
        return 2
    v = json.loads((a.cand / "verdict.json").read_text())
    if v["verdict"] != "PASS":
        print(
            f"publish: only a PASS is published (got {v['verdict']})", file=sys.stderr
        )
        return 1
    base = a.repo / readme.BASE
    base_sha = json.loads((base / "meta.json").read_text()).get("git_sha")
    date = a.date or datetime.datetime.now(datetime.UTC).strftime("%Y-%m-%d")
    f = rounds.write(a.repo, rounds.record(a.cand, a.pr, a.sha, date, base_sha))
    done = ledger.update(base, a.cand, a.pr, a.sha)
    readme.write(a.repo)
    changed = [f.relative_to(a.repo).as_posix(), readme.README.as_posix()]
    changed += (
        [(readme.BASE / n).as_posix() for n in ("runs.jsonl", "keys.json", "meta.json")]
        if done
        else []
    )
    print("\n".join(changed))
    return 0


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
    u = sub.add_parser("publish")
    u.add_argument("--repo", type=Path, default=Path("."))
    u.add_argument(
        "--check",
        action="store_true",
        help="fail when the README blocks differ from docs/bench",
    )
    u.add_argument(
        "--render",
        action="store_true",
        help="rewrite the README blocks from docs/bench",
    )
    u.add_argument("--cand", type=Path, help="the gated round directory (verdict PASS)")
    u.add_argument("--pr", type=int)
    u.add_argument("--sha", help="the PR head the round measured")
    u.add_argument("--date", help="YYYY-MM-DD (default: today, UTC)")
    a = p.parse_args(args)
    return {
        "select": cmd_select,
        "cache-store": cmd_cache_store,
        "bundle-guard": cmd_bundle_guard,
        "publish": cmd_publish,
    }[a.cmd](a)
