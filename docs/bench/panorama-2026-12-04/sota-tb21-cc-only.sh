#!/usr/bin/env bash
# sota_tb21: cc-vanilla (Claude Code 2.1.336) only, k=2 (owner 2026-12-04: no Nycode round now). Cap US$64.
# Network policy (agent, setup, verifier) comes from the suite defaults in bench/harbor/sota_cli.py.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
set -a
# shellcheck disable=SC1091
. "$HOME/.config/nycode/bench.env"
set +a
out=${OUT:-$HOME/.local/state/bench/sota-tb21-cc336only-$(date +%Y%m%d-%H%M)}
vm=$(cat "$HOME/.local/state/bench/tb21-verifier-hosts")
echo "== out=$out head=$(git rev-parse HEAD) cc=2.1.336 (Harbor installs it in the container)"
if [ -z "${SKIP_VALIDATE:-}" ]; then
  echo "== validate $(date -Is)"
  python3 bench/run.py sota validate --suite sota_tb21 --jobs 4 --write-manifest --verifier-mode "$vm" | tee /tmp/tb21-validate.log
  excl=$(grep -oE "excluded=[0-9]+" /tmp/tb21-validate.log | head -1 | cut -d= -f2)
  echo "== excluded=$excl"
  if [ "${excl:-99}" -gt 10 ]; then
    echo "== STOP: more than 10 excluded"
    exit 3
  fi
fi
echo "== run $(date -Is)"
python3 bench/run.py sota run --suite sota_tb21 --arms cc-vanilla --model claude-sonnet-5-5 \
  --effort medium --k 2 --jobs 8 --budget-usd "${BUDGET:-64}" --verifier-mode "$vm" --out "$out" ${RESUME:+--resume}
echo "== report $(date -Is)"
python3 bench/run.py sota report --round "$out" --suite sota_tb21 --out "$out/report.md" --json "$out/verdict.json" || true
python3 bench/run.py sota audit --round "$out" --suite sota_tb21 --json "$out/audit.json" || true
echo "== done $(date -Is)"
