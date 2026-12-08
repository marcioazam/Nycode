#!/usr/bin/env bash
# Panorama 2026-12-04, Terminal-Bench 2.1 (sota_tb21), pi-vanilla (Pi 1.8.0) only; separate machine from the
# Claude Code round (PR #538). Uses the validated manifest bench/tasks/tb21.json (81 tasks), no revalidation.
# Env: OUT (same dir to resume), RESUME=1, BUDGET (remaining cap, default 65), JOBS (default 8; 4 on 429s).
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1
set -a
# shellcheck disable=SC1091
. "$HOME/.config/nycode/bench.env"
set +a
out=${OUT:-$HOME/.local/state/bench/sota-tb21-pi180-$(date +%Y%m%d-%H%M)}
vm=$(cat "$HOME/.local/state/bench/tb21-verifier-hosts")
echo "== out=$out head=$(git rev-parse HEAD) pi=1.8.0 (Harbor installs it in the container)"
echo "== run $(date -Is)"
python3 bench/run.py sota run --suite sota_tb21 --arms pi-vanilla --model claude-sonnet-5-5 \
  --effort medium --k 2 --jobs "${JOBS:-8}" --budget-usd "${BUDGET:-65}" --verifier-mode "$vm" --out "$out" ${RESUME:+--resume}
echo "== run exit=$? $(date -Is)"
python3 bench/run.py sota report --round "$out" --suite sota_tb21 --out "$out/report.md" --json "$out/verdict.json" || true
python3 bench/run.py sota audit --round "$out" --suite sota_tb21 --json "$out/audit.json" || true
echo "== done $(date -Is)"
