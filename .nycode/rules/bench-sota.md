---
paths:
  - "bench/**"
  - "docs/bench/**"
---

# Benchmark SOTA and PR Gate Rules

Binding when editing or reviewing files under `bench/` or `docs/bench/` (decisions: `docs/ADR.md` ADR-0011, ADR-0012, ADR-0040, ADR-0051).

- Preserve `bench-pr`: keep `bench/stats.py`, `bench/gate.py`, and tiers `pr`, `smoke`, and `baseline` backward compatible. Opt-in economy features must never weaken fail-closed defaults; `bench/tools/bench-pr.sh` has no suite scoping, so every functional PR runs the full `pr` tier or, opt-in, the adaptive selection of ADR-0040 (`BENCH_PR_ADAPTIVE=1`).
- Structure limits (`scripts/ci/lint/structure_changed.py`): every code file under `bench/` must stay `<= 800` lines and every directory `<= 7` code files. Full directories (`bench/`, `bench/sota/`, `bench/metrics/`, `bench/tests/`, `bench/tools/` are at 7/7) cannot take new code files; extend existing modules or add a focused subpackage.
- Stdlib-only Python in `bench/`: add no external runtime dependencies. Top-level imports only (no inline imports). Escape literal `%` as `%%` in `argparse` help strings (Python 3.14).
- Static checks: run `ruff check`, `ruff format --check`, `mypy --strict --explicit-package-bases --follow-imports=silent`, `scripts/ci/lint/structure_changed.py`, and `pytest bench/tests/ bench/power/ bench/metrics/ bench/faults/ bench/contract/ bench/suites/ bench/dimensions/`. For shell scripts in `bench/tools/`, also run `shellcheck`, `shfmt -i 2 -d`, and `bash bench/tools/test_tools.sh`.
- Official suite integrity: pin datasets by immutable `sha256` digest (`DEFAULT_SOTA_SUITES` in `bench/harbor/sota_cli.py`; today only `sota_tb21` is pinned). Pin Harbor to the version of the base a path compares against (ADR-0051): `harbor_bin()` in `bench/runners.py` runs `uvx --from harbor==<pin>`, `HARBOR_VERSION` for the tiers (the frozen `bench-pr` base) and `SOTA_HARBOR_VERSION` for `bench sota` (the Reference Vault); `BENCH_HARBOR` overrides both. Changing `HARBOR_VERSION` needs a new base, changing `SOTA_HARBOR_VERSION` new references (the owner's call). `suite.s2` pins `dataset_commit`: a trial on another commit is an infra error. Keep official instructions/images/timeouts/verifiers intact (zero LLM-as-judge), enforce fail-closed 3-phase egress via `LockedDockerEnvironment` (`bench/harbor/locked_docker.py`), and keep `bench sota audit` deterministic (`SCORE_INTEGRITY: PASS`).
- Zero-cost discipline: never call paid LLM APIs in unit tests or implementation checks. Use `nop`/`oracle` for real Docker checks, run `python3 bench/run.py sota recommend` + `--dry-run` before any paid round, and reuse the Reference Vault (`cc-vanilla`, `pi-vanilla`) and `nycode` build cache. See `.nycode/skills/benchmark-selection.md`.
