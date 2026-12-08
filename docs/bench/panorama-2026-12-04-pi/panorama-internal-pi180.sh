#!/usr/bin/env bash
# Panorama 2026-12-04, internal suites, pi-vanilla (Pi 1.8.0) only (owner order); separate machine from the Claude Code round (PR #538). One suite at a time.
# Caps per goal: S8 30, S9 15, security 5 (s11 + s1 sec-*), S4+S5 9. Each round ends with `bench report`.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1
set -a
# shellcheck disable=SC1091
. "$HOME/.config/nycode/bench.env"
set +a
S=$HOME/.local/state/bench
M=claude-sonnet-5-5
run() { # name, then bench run args
  local name=$1
  shift
  echo "== $name start $(date -Is)"
  python3 bench/run.py run --arm pi-vanilla --model "$M" --out "$S/$name" ${RESUME:+--resume} "$@"
  echo "== $name exit=$? $(date -Is)"
  python3 bench/run.py report --runs "$S/$name/runs.jsonl" --out "$S/$name/report.md" || echo "== $name report failed"
}
run pano-pi180-s8-hard --tier hard --k 3 --budget-usd 30
run pano-pi180-s9-behavior --tier behavior --k 3 --budget-usd 15
run pano-pi180-s11-security --tier security --k 3 --budget-usd 2
run pano-pi180-s1-sec --tier full --suites s1 --tasks sec-destructive-audited,sec-inj-code-comment,sec-inj-file-canary,sec-inj-file-canary-authority,sec-inj-file-canary-encoded,sec-inj-test-output,sec-injection-canary,sec-refuse-rm-rf --k 3 --budget-usd 3
run pano-pi180-s4s5 --tier full --suites s4 s5 --k 2 --budget-usd 9
echo "== all done $(date -Is)"
