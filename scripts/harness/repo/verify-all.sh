#!/usr/bin/env bash
# One verification entry point for developers, git hooks and CI (SOTA Repository Guide, CI-03).
# Usage: verify-all.sh check|fast|pr|full
#   check  `npm run check` without Biome's --write (CI build-check, after `npm run build`).
#   fast   the staged files: lockfile policy, leak scan, Biome. Run by .husky/pre-commit.
#   pr     every local merge blocker but the full test suite: check, the apps/p2 check when the change reaches it, the
#          remote gates through scripts/ci/local.sh and the TypeScript diff coverage (a build, then only the suites of
#          the packages whose sources the change touches). Run by .husky/pre-push.
#   full   pr with the mutation gate, then `npm run build:offline` (the dist/ the tests import, without regenerating
#          the tracked model catalog), the same coverage gate, ./test.sh and the offline E2E suite over the built CLI
#          (`npm run test:e2e`).
# Read-only: never formats, restages, commits or publishes. A step without input prints `skipped`, never `passed`;
# the first failed step ends the run (cheapest steps first).
# Exit: 0 every executed step passed, 1 a step failed, 2 usage error.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

usage() {
  echo "usage: scripts/harness/repo/verify-all.sh check|fast|pr|full" >&2
  exit 2
}
(($# == 1)) || usage
mode=$1
case $mode in check | fast | pr | full) ;; *) usage ;; esac

passed=0 skipped=0
step() { # name cmd...
  local name=$1 start=$SECONDS rc=0
  shift
  echo "verify-all $mode: $name"
  "$@" || rc=$?
  if ((rc != 0)); then
    echo "verify-all $mode: failed $name (exit $rc, $((SECONDS - start))s)" >&2
    exit 1
  fi
  echo "verify-all $mode: passed $name ($((SECONDS - start))s)"
  passed=$((passed + 1))
}
skip() { # name reason
  echo "verify-all $mode: skipped $1 ($2)"
  skipped=$((skipped + 1))
}

# The `check` chain of package.json with Biome's --write dropped, so a check added there is never missed here. It
# runs the way `npm run check` does (sh, local bins first); a chain that no longer starts with the Biome step fails.
# tsc and build:offline read the gitignored model data that `npm run hydrate:model-data` (or `npm run build`) writes.
check_readonly() {
  local chain biome="node scripts/biome-check.mjs --write" data=packages/ai/src/providers/data
  chain=$(node -p 'require("./package.json").scripts.check')
  if [[ $chain != "$biome" && $chain != "$biome && "* ]]; then
    echo "verify-all: package.json check no longer starts with '$biome'; update check_readonly" >&2
    return 1
  fi
  if [[ ! -d $data ]]; then
    echo "verify-all: $data is missing; run npm run hydrate:model-data (or npm run build) first" >&2
    return 1
  fi
  PATH="$PWD/node_modules/.bin:$PATH" sh -c "node scripts/biome-check.mjs${chain#"$biome"}"
}

fast() {
  local -a staged=() code=()
  local f
  while IFS= read -r -d '' f; do staged+=("$f"); done < <(git diff --cached --name-only -z --diff-filter=ACMR)
  step lockfile node scripts/checks/check-lockfile-commit.mjs
  if ((${#staged[@]} == 0)); then
    skip leaks "nothing staged"
    skip biome "nothing staged"
    return
  fi
  step leaks bash scripts/check-leaks.sh --staged "${staged[@]}"
  for f in "${staged[@]}"; do
    case $f in *.ts | *.tsx | *.mts | *.cts | *.js | *.jsx | *.mjs | *.cjs | *.json | *.jsonc) code+=("$f") ;; esac
  done
  if ((${#code[@]} == 0)); then
    skip biome "no staged JS, TS or JSON file"
    return
  fi
  # shortcut: native Biome binary only (biome-check.mjs's WASM fallback is for Termux); pr runs the full check.
  # shortcut: Biome reads each file from disk, so a partly staged file is checked as on disk, not as committed (CI's
  # check catches the rest); check `git checkout-index` copies if partial staging becomes common.
  step biome node_modules/.bin/biome check --error-on-warnings --no-errors-on-unmatched -- "${code[@]}"
}

# apps/p2 has its own Biome and TypeScript config, outside the root check.
p2_check() {
  local list f need=0
  if [[ ! -d apps/p2 ]]; then
    skip p2-check "no apps/p2"
    return
  fi
  list=$(mktemp)
  # Fails closed: an error listing the change stops the run instead of skipping the check.
  bash scripts/ci/changed-files.sh >"$list" || {
    rm -f "$list"
    echo "verify-all: scripts/ci/changed-files.sh failed" >&2
    exit 1
  }
  while IFS= read -r -d '' f; do
    case $f in apps/p2/* | packages/* | package.json | package-lock.json | tsconfig.json | tsconfig.base.json) need=1 ;; esac
  done <"$list"
  rm -f "$list"
  if ((need)); then
    step p2-check npm --prefix apps/p2 run check
  else
    skip p2-check "the change does not reach apps/p2"
  fi
}

# TypeScript diff coverage (ADR-0053): the same gate as the test job of ci.yml. The suites run in an empty environment
# with a throwaway HOME, like test.sh (no session variables, credentials or real provider); diff-cover comes from the
# venv scripts/ci/local.sh installs (the ci-gates step runs first).
ts_tool=scripts/ci/ts-coverage/ts_diff_coverage.py
ts_coverage() {
  local cache=${CI_LOCAL_CACHE:-$HOME/.cache/nycode-ci} venv
  venv=$cache/venv-$(sha256sum scripts/ci/requirements-ci.txt | cut -c1-16)
  if [[ ! -x $venv/bin/diff-cover ]]; then
    echo "verify-all: $venv/bin/diff-cover is missing; scripts/ci/local.sh installs it" >&2
    return 1
  fi
  local home rc=0
  home=$(mktemp -d)
  env -i PATH="$PATH" HOME="$home" TMPDIR="$home" LANG=C LC_ALL=C TZ=UTC GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null \
    NYCODE_NO_LOCAL_LLM=1 AWS_EC2_METADATA_DISABLED=true RUSTUP_HOME="${RUSTUP_HOME:-$HOME/.rustup}" \
    CARGO_HOME="${CARGO_HOME:-$HOME/.cargo}" python3 "$ts_tool" run "$@" || rc=$?
  chmod -R u+rwX -- "$home" 2>/dev/null || true
  rm -r -- "$home" || true
  ((rc == 0)) || return "$rc"
  PATH="$venv/bin:$PATH" python3 "$ts_tool" gate "$@"
}
ts_coverage_step() {
  local changed
  local -a pkgs
  changed=$(python3 "$ts_tool" packages) || {
    echo "verify-all: $ts_tool packages failed" >&2
    exit 1
  }
  read -r -d "" -a pkgs <<<"$changed" || true
  if ((${#pkgs[@]} == 0)); then
    skip ts-coverage "no first-party TypeScript source changed"
  else
    # The suites spawn and import the built packages (dist/); `full` has built them already.
    [[ $mode == full ]] || step build npm run build:offline
    step ts-coverage ts_coverage "${pkgs[@]}"
  fi
}

case $mode in
check) step check check_readonly ;;
fast) fast ;;
pr)
  step check check_readonly
  p2_check
  step ci-gates bash scripts/ci/local.sh
  ts_coverage_step
  ;;
full)
  step check check_readonly
  p2_check
  step ci-gates bash scripts/ci/local.sh --mutation
  step build npm run build:offline
  ts_coverage_step
  step test bash test.sh
  step e2e npm run test:e2e
  ;;
esac
echo "verify-all $mode: ok ($passed passed, $skipped skipped)"
