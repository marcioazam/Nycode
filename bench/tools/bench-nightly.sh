#!/usr/bin/env bash
# Nightly full tier of Nycode on the current origin/main in a throwaway worktree.
# Never updates the baseline: it prints the command that prepares the baseline-update PR.
# Drift guard (RUNBOOK "Guarda de deriva"): every PR may lose a little inside the -10 pp margin; the nightly round is
# gated against the baseline of the last release tag, and a FAIL or INCONCLUSIVE there exits DRIFT_EXIT.
set -euo pipefail

# Public repo: no owner literal in the source; the env file names it (RUNBOOK).
REPO=${BENCH_REPO:?set BENCH_REPO=owner/name (~/.config/nycode/bench.env)}
URL=${BENCH_REPO_URL:-https://github.com/$REPO.git}
STATE=${BENCH_STATE:-$HOME/.local/state/bench}
MODEL=${BENCH_MODEL:-claude-sonnet-5-5}
BUDGET=${BENCH_NIGHTLY_BUDGET:-30}
DRIFT_EXIT=6

# API-key mode (BENCH_API_KEY_FILE, + BENCH_ANTHROPIC_WORKSPACE_ID): run.py preflights the key; no OAuth file needed.
if [[ -z ${BENCH_API_KEY_FILE:-} && -z ${BENCH_CC_CREDENTIALS:-} ]]; then
  echo "bench-nightly: set BENCH_API_KEY_FILE (API-key mode) or BENCH_CC_CREDENTIALS (path of the Claude credentials file); see docs/bench/RUNBOOK.md" >&2
  exit 2
fi

mkdir -p "$STATE/wt" "$STATE/nightly"
exec 9>"$STATE/lock"
if ! flock -n 9; then
  echo "bench-nightly: another bench run is in progress (lock $STATE/lock); skipping"
  exit 0
fi

if [[ ! -d $STATE/repo ]]; then git clone --quiet --bare "$URL" "$STATE/repo"; fi
git -C "$STATE/repo" fetch --quiet --prune --tags origin '+refs/heads/main:refs/heads/main'
sha=$(git -C "$STATE/repo" rev-parse main)
out=$STATE/nightly/$(date +%Y-%m-%d)
wt=$STATE/wt/nightly-$sha
rm -rf "$out"
mkdir -p "$out"
git -C "$STATE/repo" worktree add --quiet --detach "$wt" "$sha"
trap 'git -C "$STATE/repo" worktree remove --force "$wt" || true' EXIT

rc=0
(cd "$wt" && python3 bench/run.py run --arm nycode --tier full --model "$MODEL" --budget-usd "$BUDGET" --out "$out") || rc=$?
echo "bench-nightly: main ${sha:0:12} -> $out (exit $rc)"
if [[ $rc -eq 0 ]]; then
  echo "Baseline NOT updated. To propose it, on a branch off main:"
  echo "  rm -rf docs/bench/baseline-main && cp -r $out docs/bench/baseline-main && git add docs/bench/baseline-main"
  echo "and open a PR (review the verdict first)."
  tag=$(git -C "$STATE/repo" describe --tags --abbrev=0 --match 'v*' main 2>/dev/null) || tag=
  anchor=$STATE/anchor/$tag
  if [[ -n $tag ]] && rm -rf "$anchor" && mkdir -p "$anchor" &&
    git -C "$STATE/repo" archive --format=tar "$tag" -- docs/bench/baseline-main 2>/dev/null | tar -x -C "$anchor"; then
    drc=0
    (cd "$wt" && python3 bench/run.py gate --base "$anchor/docs/bench/baseline-main" --cand "$out") >"$out/drift.md" || drc=$?
    case $drc in
    0) echo "bench-nightly: no drift against $tag" ;;
    1 | 3)
      echo "bench-nightly: DRIFT against $tag (gate exit $drc); see $out/drift.md" >&2
      rc=$DRIFT_EXIT
      ;;
    *) echo "bench-nightly: drift check against $tag not decided (gate exit $drc); see $out/drift.md" >&2 ;;
    esac
  else
    echo "bench-nightly: no release tag with a baseline: drift not checked" >&2
  fi
fi

# TB 2.1 fast (opt-in, ADR-0034): core PRs no longer run it per PR; the nightly runs it once when functional merges
# landed since the last fast round (bench affects, fail closed). sota run takes $STATE/lock itself: release ours first.
if [[ ${BENCH_NIGHTLY_TB21_FAST:-0} == 1 ]]; then
  last_f=$STATE/nightly/tb21-fast.last
  last=$(cat "$last_f" 2>/dev/null || true)
  fn=functional
  if [[ -n $last ]]; then
    fn=$(cd "$wt" && python3 bench/run.py affects --base "$last" --head "$sha" 2>/dev/null | head -1) || fn=functional
  fi
  if [[ $fn == non-functional ]]; then
    echo "bench-nightly: TB 2.1 fast skipped (no functional merge since ${last:0:12})"
  else
    exec 9>&-
    fast=$STATE/nightly/tb21-fast-$(date +%Y-%m-%d)
    frc=0
    (cd "$wt" && python3 bench/run.py sota run --suite sota_tb21 --arms nycode --model "$MODEL" --n 45 --k 1 \
      --budget-usd "${BENCH_TB21_FAST_BUDGET:-15}" --verifier-mode "${BENCH_TB21_VERIFIER_MODE:?set BENCH_TB21_VERIFIER_MODE}" \
      --out "$fast") || frc=$?
    (cd "$wt" && python3 bench/run.py sota report --round "$fast" --suite sota_tb21 --out "$fast/report.md" --json "$fast/verdict.json") || true
    echo "bench-nightly: TB 2.1 fast main ${sha:0:12} -> $fast (exit $frc)"
    [[ $frc -eq 0 ]] && echo "$sha" >"$last_f"
  fi
fi
exit "$rc"
