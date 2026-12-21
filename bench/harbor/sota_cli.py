"""CLI entry point for `python3 bench/run.py sota {validate,plan,run,report,audit,scope,refs,recommend}`."""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tomllib
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from bench import pins, runners
from bench.classify import scope as diff_scope
from bench.sota import interleave, official, planner, reporting, stats_sota

BENCH = Path(__file__).resolve().parent.parent
REPO = BENCH.parent
# Package registries TB 2.1 tasks and their verifiers fetch from (apt, PyPI, uv, PyTorch, CRAN, GitHub, Hugging Face).
_TB21_PKG_HOSTS = (
    "archive.ubuntu.com,security.ubuntu.com,deb.debian.org,pypi.org,files.pythonhosted.org,astral.sh,"
    "releases.astral.sh,download.pytorch.org,cloud.r-project.org,github.com,codeload.github.com,"
    "objects.githubusercontent.com,release-assets.githubusercontent.com,raw.githubusercontent.com,"
    "huggingface.co,cdn-lfs.hf.co,cdn-lfs-us-1.hf.co,cas-bridge.xethub.hf.co,cas-server.xethub.hf.co,"
    "transfer.xethub.hf.co,us.aws.cdn.hf.co,eu.aws.cdn.hf.co,registry.npmjs.org,"
    # task sources the oracle solutions fetch (install-windows-3.11, compile-compcert, build-pov-ray, protein-assembly,
    # sam-cell-seg, pytorch-model-cli, rstan-to-pystan: add-apt-repository talks to Launchpad)
    "download.qemu.org,archive.org,*.us.archive.org,opam.ocaml.org,coq.inria.fr,www.povray.org,19100.neocities.org,"
    "data.rcsb.org,pubchem.ncbi.nlm.nih.gov,download-r2.pytorch.org,api.launchpad.net,launchpad.net,"
    "ppa.launchpadcontent.net,keyserver.ubuntu.com,www.fpbase.org,ossci-datasets.s3.amazonaws.com"
)

DEFAULT_SOTA_SUITES: dict[str, dict[str, Any]] = {
    "sota_tb2": {
        "kind": "harbor",
        "dataset": "terminal-bench@2.0",
        "tasks_file": "tasks/tb2.json",
        "excluded_file": "tasks/tb2.excluded.json",
        "est_cost_usd": 0.30,
        "est_wall_s": 210.0,
        "seed": 20261113,
        "heldout_pct": 30,
    },
    "sota_tb21": {
        "kind": "harbor",
        "dataset": "terminal-bench/terminal-bench-2-1@sha256:f8bdf412e9a7ab2ec401383c70c12f350808032d30c0c2ba6cef3a78be9cfcf8",  # Harbor 0.27 registry name, pinned
        "n_official": 89,
        # written by `sota validate --write-manifest`; without it the run gets placeholder ids Harbor cannot resolve
        "tasks_file": "tasks/tb21.json",
        "excluded_file": "tasks/tb21.excluded.json",
        "est_cost_usd": 0.28,
        "est_wall_s": 210.0,
        "seed": 20261113,
        "heldout_pct": 30,
        # Every TB 2.1 task declares allow_internet = true and its oracle installs packages: the agent gets the LLM
        # host plus package registries only, the same for every arm (docs/bench/panorama-2026-12-04.md).
        "agent_allowed_hosts": "api.anthropic.com," + _TB21_PKG_HOSTS,
        # setup installs each arm: Nycode needs Node, Claude Code its bootstrap.sh release host
        "setup_allowed_hosts": "nodejs.org,downloads.claude.ai," + _TB21_PKG_HOSTS,
        "verifier_mode": "allowlist:" + _TB21_PKG_HOSTS,
    },
    # Official Opus suite (pins: claude-opus-5-5 at medium, bench/suites.toml [pins.opus]): Terminal-Bench 4.1 CPU-only,
    # Harbor 0.27 registry, 63 tasks. The manifests exist: tasks/tb41cpu.json holds 20 valid tasks drawn from the 63 and
    # tasks/tb41cpu.excluded.json the 6 exclusions, validated nop/oracle with the network locked on 2026-12-20
    # (`n_official` 63 stays: the manifest wins). Nothing here needs them at import time.
    "sota_tb41_opus": {
        "kind": "harbor",
        "dataset": "terminal-bench/terminal-bench-cpu-only@sha256:ff571d9450cd190a7c4b3b5e0d53cb287943c3de493a3c443efceeaf2c7a7a73",  # 4.1.0, pinned
        "n_official": 63,
        "tasks_file": "tasks/tb41cpu.json",
        "excluded_file": "tasks/tb41cpu.excluded.json",
        "est_cost_usd": 1.00,
        "seed": 20261220,
        "heldout_pct": 0,
        "agent_timeout_multiplier": 0.125,  # 1 h cap per task, as suite s6
        # TB 4.1 tasks were never run locked here: the TB 2.1 host lists are the starting point; the agent-phase
        # egress probe runs in the paid round, not in validation (validation ran nop/oracle only).
        "agent_allowed_hosts": "api.anthropic.com," + _TB21_PKG_HOSTS,
        "setup_allowed_hosts": "nodejs.org,downloads.claude.ai," + _TB21_PKG_HOSTS,
        "verifier_mode": "allowlist:" + _TB21_PKG_HOSTS,
    },
    "sota_swe_pro": {
        "kind": "harbor",
        "dataset": "swebench-pro",
        "n_official": 731,
        "est_cost_usd": 1.20,
        "est_wall_s": 420.0,
        "seed": 20261113,
        "heldout_pct": 30,
    },
    "sota_mcp": {
        "kind": "harbor",
        "dataset": "domainbench-24",
        "n_official": 24,
        "est_cost_usd": 0.45,
        "est_wall_s": 180.0,
        "seed": 20261113,
        "heldout_pct": 0,
    },
}


def _load_toml(path: Path) -> dict[str, Any]:
    with path.open("rb") as f:
        return tomllib.load(f)


def load_suites_cfg() -> dict[str, dict[str, Any]]:
    """Merge SOTA suite defaults with bench/suites.toml (suites.toml entries take precedence)."""
    raw = _load_toml(BENCH / "suites.toml").get("suite") or {}
    cfg = {**DEFAULT_SOTA_SUITES, **raw}
    # The 8 tasks of the bench-pr Opus guard (bench/pins/opus_guard.py): its parent's config as merged above, so an
    # override of `sota_tb41_opus` reaches both; its own manifest, which `bench.cli opus-base` writes (a seeded sample
    # of tasks/tb41cpu.json); no excluded file, the 8 are already valid. A suites.toml entry of its own wins.
    cfg.setdefault("sota_tb41_opus_pr", {
        **{k: v for k, v in cfg["sota_tb41_opus"].items() if k != "excluded_file"},
        "tasks_file": "tasks/tb41cpu-pr.json",
    })  # fmt: skip
    return cfg


def _load_suite_manifest(
    suite_name: str, suite_cfg: dict[str, Any]
) -> tuple[dict[str, Any], dict[str, str]]:
    tf = BENCH / suite_cfg["tasks_file"] if suite_cfg.get("tasks_file") else None
    ef = BENCH / suite_cfg["excluded_file"] if suite_cfg.get("excluded_file") else None
    excl = runners.load_excluded(ef) if ef and ef.is_file() else {}
    if tf and tf.is_file():
        manifest = official.load_manifest(tf)
        valid_count = len([t for t in manifest["tasks"] if t not in excl])
        manifest["n_official"] = (
            int(manifest["n_official"])
            if manifest.get("n_official") is not None
            else valid_count
        )
        return manifest, excl
    n_off = int(suite_cfg.get("n_official", 77))
    return {
        "suite": suite_name,
        "dataset": str(suite_cfg["dataset"]),
        "n_official": n_off,
        "tasks": [f"{suite_name}-task-{i:03d}" for i in range(n_off)],
        "heldout": [],
        "strata": {},
        "image_digests": {},
        "_placeholder": True,
    }, excl


def _parse_int_list(raw: str | None) -> list[int] | None:
    if not raw:
        return None
    return [int(x.strip()) for x in raw.split(",") if x.strip()]


def _parse_str_list(raw: str | None) -> list[str]:
    if not raw:
        return []
    return [x.strip() for x in raw.split(",") if x.strip()]


def _build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="bench sota")
    sub = p.add_subparsers(dest="subcmd", required=True)

    v = sub.add_parser(
        "validate",
        help="zero-cost nop=0 + oracle=1 validation on official Docker images",
    )
    v.add_argument("--suite", required=True)
    v.add_argument("--tasks", help="comma-separated task ids (optional override)")
    v.add_argument("--limit", type=int)
    v.add_argument("--jobs", type=int, default=2)
    v.add_argument("--verifier-mode", help="no_network (default) or allowlist:<hosts>")
    v.add_argument("--no-locked", action="store_true")
    v.add_argument("--no-probe-egress", action="store_true")
    v.add_argument("--write-manifest", action="store_true")
    v.add_argument("--out", type=Path)

    pl = sub.add_parser(
        "plan", help="zero-cost precision (>90%% per harness) & power (>=90%%) planner"
    )
    pl.add_argument("--suite", required=True)
    pl.add_argument("--arms", default="nycode,cc-vanilla")
    pl.add_argument("--model", help="refused unless it is the suite's pinned model")
    pl.add_argument("--effort", help="refused unless it is the suite's pinned effort")
    pl.add_argument(
        "--stored-refs",
        default="",
        help="comma-separated reference arms already stored (US$ 0)",
    )
    pl.add_argument("--eps-bench", type=float, default=stats_sota.DEFAULT_EPS_BENCH)
    pl.add_argument("--eps-gen", type=float, default=stats_sota.DEFAULT_EPS_GEN)
    pl.add_argument("--delta-ni", type=float, default=stats_sota.DEFAULT_DELTA_NI)
    pl.add_argument("--target-delta", type=float, default=0.05)
    pl.add_argument("--target-savings", type=float, default=0.20)
    pl.add_argument("--budget-usd", type=float, default=100.0)
    pl.add_argument("--jobs", type=int, default=8)
    pl.add_argument("--ns", help="comma-separated sample sizes n")
    pl.add_argument("--ks", default="1,2,3")
    pl.add_argument(
        "--wave2-ns",
        help="comma-separated partial Wave 2 task counts (default: auto 30,45,60)",
    )
    pl.add_argument("--sims", type=int, default=planner.DEFAULT_SIMS)
    pl.add_argument("--base-rate", type=float, default=0.55)
    pl.add_argument("--stoch-share", type=float, default=0.30)
    pl.add_argument("--pilot-ny", type=Path)
    pl.add_argument("--pilot-ref", type=Path)
    pl.add_argument("--json", type=Path, dest="json_out")

    r = sub.add_parser(
        "run",
        help="paired, interleaved, reference-cached SOTA run (supports --dry-run)",
    )
    r.add_argument("--suite", required=True)
    r.add_argument("--arms", default="nycode,cc-vanilla")
    r.add_argument("--model", required=True)
    r.add_argument("--effort", default="medium")
    r.add_argument("--n", type=int)
    r.add_argument("--k", type=int, default=2)
    r.add_argument(
        "--wave2-n",
        type=int,
        help="optional partial Wave 2 task cap (unbiased pre-registered subset; saves 16-33%% tokens)",
    )
    r.add_argument("--batch-size", type=int, default=25)
    r.add_argument("--jobs", type=int, default=8)
    r.add_argument("--budget-usd", type=float, required=True)
    r.add_argument("--verifier-mode")
    r.add_argument("--no-locked", action="store_true")
    r.add_argument("--eps-bench", type=float, default=stats_sota.DEFAULT_EPS_BENCH)
    r.add_argument("--eps-gen", type=float, default=stats_sota.DEFAULT_EPS_GEN)
    r.add_argument("--alpha", type=float, default=stats_sota.ALPHA_90)
    r.add_argument("--delta-ni", type=float, default=stats_sota.DEFAULT_DELTA_NI)
    r.add_argument("--splits", help="comma-separated splits (dev,heldout)")
    r.add_argument("--dry-run", action="store_true")
    r.add_argument("--resume", action="store_true")
    r.add_argument("--force-rerun-ref", action="store_true")
    r.add_argument("--no-nycode-cache", action="store_true")
    r.add_argument("--no-early-stop", action="store_true")
    r.add_argument("--ref-store", type=Path)
    r.add_argument("--out", type=Path)

    rp = sub.add_parser(
        "report",
        help="generate SOTA report.md + verdict.json (Pillar A + B + Pareto + Audit)",
    )
    rp.add_argument("--round", type=Path, required=True)
    rp.add_argument("--refs", nargs="*", type=Path, default=[])
    rp.add_argument("--focus", default="nycode")
    rp.add_argument("--suite")
    rp.add_argument("--eps-bench", type=float, default=stats_sota.DEFAULT_EPS_BENCH)
    rp.add_argument("--eps-gen", type=float, default=stats_sota.DEFAULT_EPS_GEN)
    rp.add_argument("--no-require-locked", action="store_true")
    rp.add_argument("--out", type=Path)
    rp.add_argument("--json", type=Path, dest="json_out")

    au = sub.add_parser(
        "audit",
        help="verify SCORE_INTEGRITY (artifacts, multi-rep, digests, egress, rescoring)",
    )
    au.add_argument("--round", type=Path, required=True)
    au.add_argument("--refs", nargs="*", type=Path, default=[])
    au.add_argument("--suite")
    au.add_argument("--no-require-locked", action="store_true")
    au.add_argument("--require-transcripts", action="store_true")
    au.add_argument("--json", type=Path, dest="json_out")

    sc = sub.add_parser(
        "scope", help="fail-closed PR diff scoping (run only impacted suites)"
    )
    sc.add_argument("--base", required=True)
    sc.add_argument("--head", required=True)
    sc.add_argument("--repo", type=Path, default=REPO)
    sc.add_argument("--json", action="store_true")

    rf = sub.add_parser(
        "refs", help="inspect stored reference arms in the Reference Vault"
    )
    rf.add_argument("--ref-store", type=Path)

    rc = sub.add_parser(
        "recommend",
        help="recommend cheapest benchmark meeting precision (>90%%) and PR gate rules",
    )
    rc.add_argument("--goal", choices=diff_scope.GOALS, default="auto")
    rc.add_argument("--base", help="git base ref for PR diff scoping")
    rc.add_argument("--head", help="git head ref for PR diff scoping")
    rc.add_argument(
        "--files",
        help="comma-separated changed paths (overrides git diff; safe for uncommitted edits)",
    )
    rc.add_argument("--repo", type=Path, default=REPO)
    rc.add_argument("--arms", default="nycode,cc-vanilla,pi-vanilla")
    rc.add_argument("--model", default="claude-sonnet-5-5")
    rc.add_argument("--effort", default="medium")
    rc.add_argument("--n", type=int)
    rc.add_argument("--k", type=int)
    rc.add_argument(
        "--wave2-n",
        type=int,
        help="optional partial Wave 2 task cap for sota goal (e.g. 45 saves 25%%)",
    )
    rc.add_argument("--jobs", type=int, default=8)
    rc.add_argument("--ref-store", type=Path)
    rc.add_argument("--json", action="store_true")
    return p


def main(argv: list[str] | None = None) -> int:
    p = _build_parser()
    a = p.parse_args(argv)
    suites_cfg = load_suites_cfg()
    arms_cfg = _load_toml(BENCH / "arms.toml")

    if a.subcmd == "scope":
        res = diff_scope.evaluate_scope(a.base, a.head, a.repo)
        print(json.dumps(res, indent=2) if a.json else diff_scope.render_scope(res))
        return 0

    if a.subcmd == "refs":
        root = a.ref_store or official.default_ref_store()
        if not root.is_dir():
            print(f"Reference Vault vazio: {root}")
            return 0
        rows = []
        for mf in sorted(root.rglob("meta.json")):
            m = json.loads(mf.read_text())
            rows.append(
                f"- {m.get('suite')} | {m.get('arm')} | {m.get('model')} ({m.get('effort')}) "
                f"| valid_runs={m.get('stored_valid_runs', 0)} | {mf.parent}"
            )
        print("\n".join(rows) if rows else f"Reference Vault vazio: {root}")
        return 0

    if a.subcmd == "recommend":
        diff_res: dict[str, Any] | None = None
        if a.files:
            diff_res = diff_scope.scope_files(_parse_str_list(a.files))
        elif a.goal == "pr" or a.base or a.head:
            diff_res = diff_scope.evaluate_scope(
                a.base or "main", a.head or "HEAD", a.repo
            )
        elif a.goal == "auto":
            try:
                cand = diff_scope.evaluate_scope("main", "HEAD", a.repo)
                if cand.get("reasons"):
                    diff_res = cand
            except subprocess.CalledProcessError:
                diff_res = None

        store = (
            official.ReferenceStore(a.ref_store)
            if a.ref_store
            else official.ReferenceStore()
        )

        def _ref_counter(suite_name: str, arm_name: str) -> int:
            scfg_r = suites_cfg.get(suite_name) or {}
            ds_r = str(scfg_r.get("dataset", suite_name))
            valid_r, _ = store.load_valid(suite_name, ds_r, a.model, a.effort, arm_name)
            return len(valid_r)

        n_overrides: dict[str, int] = {}
        for s_name, scfg_s in suites_cfg.items():
            if s_name.startswith("sota_"):
                man_s, _ = _load_suite_manifest(s_name, scfg_s)
                n_overrides[s_name] = int(man_s["n_official"])

        rec = diff_scope.recommend(
            goal=a.goal,
            suites_cfg=suites_cfg,
            diff_result=diff_res,
            arms=_parse_str_list(a.arms),
            model=a.model,
            effort=a.effort,
            k=a.k,
            n=a.n,
            wave2_n=a.wave2_n,
            jobs=max(1, a.jobs),
            ref_counter=_ref_counter,
            n_official_overrides=n_overrides,
        )
        print(
            json.dumps(rec, indent=2)
            if a.json
            else diff_scope.render_recommendation(rec)
        )
        return 0

    if a.subcmd == "validate":
        if a.suite not in suites_cfg:
            p.error(f"unknown suite {a.suite}; known: {', '.join(sorted(suites_cfg))}")
        out = (
            a.out
            or Path(os.environ.get("BENCH_OUT", "/tmp"))
            / f"sota-validate-{a.suite}-{datetime.now(UTC):%Y%m%dT%H%M%S}"
        )
        res = official.validate_suite(
            a.suite,
            suites_cfg[a.suite],
            tasks=_parse_str_list(a.tasks) or None,
            limit=a.limit,
            jobs=max(1, a.jobs),
            out_dir=out,
            locked=not a.no_locked,
            verifier_mode=a.verifier_mode,
            probe_egress=not a.no_probe_egress,
            write_manifest=a.write_manifest,
        )
        print(
            f"validate: suite={res['suite']} checked={res['checked']} valid={res['valid']} "
            f"excluded={res['excluded']} egress_verified={res['egress_verified_count']}/{res['checked']} "
            f"digests={res['digests_captured']}/{res['checked']} out={out}"
        )
        for item in res["results"]:
            status = "OK" if item["valid"] else f"EXCLUDED ({item['reason']})"
            print(
                f"  - {item['task_id']}: {status} "
                f"nop={item['nop_passed']} oracle={item['oracle_passed']} "
                f"egress_blocked={item['egress_block_verified']} digest={(item['image_digest'] or '-')[:28]}"
            )
        return 0 if res["valid"] > 0 else 1

    if a.subcmd == "plan":
        if a.suite not in suites_cfg:
            p.error(f"unknown suite {a.suite}; known: {', '.join(sorted(suites_cfg))}")
        try:
            pins.require(a.suite, a.model, a.effort)
        except pins.PinError as e:
            print(f"bench sota plan: {e}", file=sys.stderr)
            return 2
        scfg = suites_cfg[a.suite]
        manifest, excl = _load_suite_manifest(a.suite, scfg)
        n_off = int(manifest["n_official"])
        arms = _parse_str_list(a.arms)
        stored = _parse_str_list(a.stored_refs)
        data = planner.plan(
            suite=a.suite,
            n_official=n_off,
            arms=arms,
            stored_ref_arms=stored,
            est_cost_usd=float(scfg.get("est_cost_usd", 0.30)),
            est_wall_s=float(scfg.get("est_wall_s", 240.0)),
            jobs=max(1, a.jobs),
            budget_usd=a.budget_usd,
            eps_bench=a.eps_bench,
            eps_gen=a.eps_gen,
            delta_ni=a.delta_ni,
            target_delta=a.target_delta,
            target_savings=a.target_savings,
            base_rate=a.base_rate,
            stochastic_share=a.stoch_share,
            ns=_parse_int_list(a.ns),
            ks=_parse_int_list(a.ks),
            wave2_ns=_parse_int_list(a.wave2_ns),
            sims=a.sims,
            pilot_ny=a.pilot_ny,
            pilot_ref=a.pilot_ref,
        )
        planner.save_plan(data, a.json_out)
        print(planner.render_plan(data))
        return 0

    if a.subcmd == "run":
        if a.suite not in suites_cfg:
            p.error(f"unknown suite {a.suite}; known: {', '.join(sorted(suites_cfg))}")
        try:
            pins.require(a.suite, a.model, a.effort)
        except pins.PinError as e:
            print(f"bench sota run: {e}", file=sys.stderr)
            return 2
        scfg = suites_cfg[a.suite]
        arms = _parse_str_list(a.arms)
        for arm in arms:
            if arm not in arms_cfg:
                p.error(f"unknown arm {arm}; known: {', '.join(arms_cfg)}")
        manifest, excl = _load_suite_manifest(a.suite, scfg)
        out = (
            a.out
            or Path(os.environ.get("BENCH_OUT", "/tmp"))
            / f"sota-{a.suite}-{datetime.now(UTC):%Y%m%dT%H%M%S}"
        )
        res = interleave.run_sota(
            suite=a.suite,
            suite_cfg=scfg,
            arms_cfg=arms_cfg,
            manifest=manifest,
            excluded=excl,
            arms=arms,
            model=a.model,
            effort=a.effort,
            n=a.n,
            k=a.k,
            batch_size=a.batch_size,
            jobs=max(1, a.jobs),
            budget_usd=a.budget_usd,
            out_dir=out,
            locked=not a.no_locked,
            verifier_mode=a.verifier_mode,
            eps_bench=a.eps_bench,
            eps_gen=a.eps_gen,
            alpha=a.alpha,
            delta_ni=a.delta_ni,
            dry_run=a.dry_run,
            resume=a.resume,
            force_rerun_ref=a.force_rerun_ref,
            use_nycode_cache=not a.no_nycode_cache,
            allow_early_stop=not a.no_early_stop,
            ref_store=official.ReferenceStore(a.ref_store) if a.ref_store else None,
            splits=_parse_str_list(a.splits) or None,
            wave2_n=a.wave2_n,
        )
        if res["dry_run"]:
            print(res["text"])
            return 0
        meta = res["meta"]
        print(
            f"sota round: {out} spent=US${meta['cost_usd_spent']:.4f} "
            f"not_verified={meta['not_verified']}"
        )
        return 5 if meta["not_verified"] else 0

    if a.subcmd == "report":
        manifest_r: dict[str, Any] | None = None
        if a.suite and a.suite in suites_cfg:
            manifest_r, _ = _load_suite_manifest(a.suite, suites_cfg[a.suite])
        data = reporting.build_report(
            a.round,
            ref_dirs=a.refs,
            focus=a.focus,
            manifest=manifest_r,
            eps_bench=a.eps_bench,
            eps_gen=a.eps_gen,
            require_locked=not a.no_require_locked,
        )
        md = reporting.render_report(data)
        if a.out:
            a.out.parent.mkdir(parents=True, exist_ok=True)
            a.out.write_text(md)
        else:
            print(md)
        if a.json_out:
            a.json_out.parent.mkdir(parents=True, exist_ok=True)
            a.json_out.write_text(json.dumps(data, indent=2) + "\n")
        return 0

    if a.subcmd == "audit":
        manifest_a: dict[str, Any] | None = None
        if a.suite and a.suite in suites_cfg:
            manifest_a, _ = _load_suite_manifest(a.suite, suites_cfg[a.suite])
        aud = reporting.audit_round(
            a.round,
            ref_dirs=a.refs,
            manifest=manifest_a,
            require_locked=not a.no_require_locked,
            require_transcripts=a.require_transcripts,
        )
        if a.json_out:
            a.json_out.parent.mkdir(parents=True, exist_ok=True)
            a.json_out.write_text(json.dumps(aud, indent=2) + "\n")
        print(f"SCORE_INTEGRITY: {aud['status']}")
        for arm, stats_d in aud["arms"].items():
            print(f"  - {arm}: {json.dumps(stats_d, sort_keys=True)}")
        for iss in aud["issues"]:
            print(f"  ISSUE: {iss}")
        return 0 if aud["status"] == "PASS" else 1

    return 2
