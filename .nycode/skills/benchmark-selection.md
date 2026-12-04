---
name: benchmark-selection
description: Choose the cheapest benchmark suite meeting PR gate and >90% SOTA accuracy/economy certainty rules. Use when deciding which benchmark to run, estimating LLM cost, or validating harness changes.
---

# Benchmark selection and cost-saving policy

Use the deterministic recommender first (US$ 0) before choosing or running any benchmark:

```bash
# Auto-detect from git diff (or uncommitted paths via --files) + Reference Vault
python3 bench/run.py sota recommend
python3 bench/run.py sota recommend --files path/a.ts,path/b.ts
python3 bench/run.py sota recommend --goal pr --base main --head HEAD

# Explicit evaluation goals (inspects Reference Vault and subtracts cached arms)
python3 bench/run.py sota recommend --goal sota             # official TB 2.1 census + adaptive Wave 2 (k=2)
python3 bench/run.py sota recommend --goal sota --wave2-n 45 # capped partial Wave 2 (-25% tokens upfront)
python3 bench/run.py sota recommend --goal fast             # two-stage funnel Stage 1 (n=45, k=1, ~US$ 12.60 warm)
python3 bench/run.py sota recommend --goal cost             # wave-1 cost/token screen (n=N, k=1)
python3 bench/run.py sota recommend --goal swe              # official SWE-bench Pro (n=50 stratified)
python3 bench/run.py sota recommend --goal mcp              # official domainbench-24 MCP suite
python3 bench/run.py sota recommend --goal speed            # startup latency contract (US$ 0)
```

## Decision matrix

| Situation / goal | Benchmark to run | Certainty / gate | Typical cost (Sonnet) |
|---|---|---|---|
| Non-functional diff (docs, tests, `bench/`, CI) | `python3 bench/run.py affects --base main --head HEAD` | Required `bench-pr` non-functional status | US$ 0 |
| Startup latency / CLI overhead check | `python3 bench/contract/speed.py --arms nycode,pi-vanilla --reps 7` | Contract latency check | US$ 0 |
| PR with isolated change (`plan`, `multi`, `security`, `mcp`, `todo`) | `BENCH_PR_SCOPED=1 bench/tools/bench-pr.sh --pr <N>` | Required PR gate on impacted suites only | ~US$ 1.20–2.88 (-57% to -82% vs full PR) |
| PR touching core runtime or unscoped functional paths | `bench/tools/bench-pr.sh --pr <N>` | Fail-closed required full PR gate (`s1,s4,s5,s2`) | ~US$ 6.72 (candidate `nycode` only) |
| Fast iteration funnel (Stage 1 screen before certification) | `sota_tb21`, `n=45`, `k=1` (`--goal fast`) | 100% power on >=20% cost savings; Stage 2 reuses 100% via cache | ~US$ 12.60 warm (`nycode` only); ~20 min |
| Fast cost/token savings screen (full task census) | `sota_tb21`, `n=N`, `k=1` (wave 1) | 99–100% power on >=15–20% cost savings | ~US$ 25 warm (`nycode` only); ~US$ 75 cold (3 arms) |
| Full official SOTA accuracy + economy (adaptive Wave 2) | `sota_tb21`, `n=N`, `k=2` (<=15-task Wave 2 micro-batches; optional `--wave2-n 45`) | Individual IC90 <= +-4 pp (>90% certainty, calibrated Student-t + Laplace on partial Wave 2) + paired >90% accuracy/economy | ~US$ 33–50 warm (`nycode` only, -16% to -33% via adaptive stop); ~US$ 100–150 cold (3 arms) |
| Multi-language non-saturated SWE evaluation | `sota_swe_pro`, `n=50` stratified, `k=1` | Stratified repo/language weights ($W_g = N_g / N$) | ~US$ 60 warm (`nycode` only); ~US$ 180 cold (3 arms) |
| MCP / `codemode` feature evaluation | `sota_mcp` (`domainbench-24`, `n=24`, `k=2`) | Official MCP tool accuracy and token economy | ~US$ 22 warm (`nycode` only); ~US$ 65 cold (3 arms) |

## Mandatory zero-cost workflow before spending tokens

Never jump straight to a paid `sota run`. Run these US$ 0 steps in order and wait for user approval before spending LLM budget:

1. Recommend and inspect scope: `python3 bench/run.py sota recommend --goal <goal>`
2. Check stored references: `python3 bench/run.py sota refs`
3. Validate official Docker images once per dataset digest (`nop=0`, `oracle=1`, locked egress):
   `python3 bench/run.py sota validate --suite <suite> --jobs 4 --write-manifest`
4. Verify precision and power budget:
   `python3 bench/run.py sota plan --suite <suite> --arms nycode,cc-vanilla,pi-vanilla --stored-refs <cached> --budget-usd <cap>`
5. Preview exact execution plan, cached hits, and cost cap:
   `python3 bench/run.py sota run ... --dry-run`
6. Only after explicit user approval, run without `--dry-run`.
7. After the run, always generate the report and verify score integrity (US$ 0):
   - `python3 bench/run.py sota report --round <OUT> --suite <suite> --out <OUT>/report.md --json <OUT>/verdict.json`
   - `python3 bench/run.py sota audit --round <OUT> --suite <suite>` (must print `SCORE_INTEGRITY: PASS`)

## Economy and integrity invariants

- Reference Vault (`$BENCH_SOTA_REF_STORE`, default `~/.local/state/bench/sota-refs`): `cc-vanilla` and `pi-vanilla` are stored permanently per `(suite, dataset_digest, model, effort, task_id, rep)` and reused at US$ 0 on all subsequent rounds. Never pass `--force-rerun-ref` unless the user explicitly requests it.
- `nycode` build cache (`$BENCH_RESULT_CACHE`): unchanged `nycode` builds reuse valid cached trials at US$ 0; do not disable unless explicitly requested (`--no-nycode-cache`).
- Early stop & partial Wave 2: Wave 2 runs in pre-registered `<=15`-task micro-batches (`wave2_order` frozen before Wave 1, zero selection bias) and stops early via calibrated Student-$t$ mixed variance + Lan-DeMets OBF + betting e-values once every arm hits `<= +-4 pp` (`-16%` to `-33%` tokens automatically, or use `--wave2-n 45` to cap Wave 2 upfront).
- Never bypass `bench-pr` on PRs targeting `main`. Use `BENCH_PR_SCOPED=1` for economy on isolated diffs; core changes automatically fail closed to all PR suites.
- Reference docs: `docs/ADR.md` (`ADR-0007`) and `docs/bench/RUNBOOK.md`.
