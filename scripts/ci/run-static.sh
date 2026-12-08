#!/usr/bin/env bash
# ci-static gate. Whole-repo checks: skill lint, refs, core-scope, criterio2, residuo, oracles, python tests, diff coverage.
# Changed-files-only checks (legacy never blocks): ruff, mypy --strict, shellcheck, shfmt, markdownlint,
# structure limits. TypeScript is checked by `npm run check` (the root Biome config), not here.
# Every step runs; the exit code is non-zero if any failed.
# Modes: (none) = full gate; "mutation" = informational mutmut run on changed .py files;
# "mutation-ts" = informational StrykerJS run on the permission guard and the completion gate (never fails;
# STRYKER_MUTATE=<glob,...> narrows the mutated files, relative to packages/coding-agent; STRYKER_REPORT=<path> keeps
# a copy of the JSON report there; STRYKER_ARGS adds Stryker flags (e.g. "--ignoreStatic --concurrency 12");
# STRYKER_TIMEOUT_S, default 900, bounds the run: the whole default scope has ~10.6k mutants and needs far more, so
# narrow it, e.g. STRYKER_MUTATE=src/extensions/completion-gate/index.ts).
# Env: BASE_SHA (see changed-files.sh), RUNNER_TEMP, CI.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
ROOT=$PWD
CIDIR=scripts/ci
OWN_TMP=0
if [ -n "${RUNNER_TEMP:-}" ]; then
  TMP=$RUNNER_TEMP
else
  TMP=$(mktemp -d)
  OWN_TMP=1
fi
MUTATION_SCRATCH=''
cleanup_tmp() {
  [ -n "$MUTATION_SCRATCH" ] && rm -rf -- "$MUTATION_SCRATCH"
  [ "$OWN_TMP" -eq 1 ] && rm -rf -- "$TMP"
}
trap cleanup_tmp EXIT
export PATH="$HOME/.local/bin:$PATH"
export PYTHONDONTWRITEBYTECODE=1
fails=()

step() { # name cmd...
  local name=$1 rc=0
  shift
  echo "::group::$name"
  "$@" || rc=$?
  echo "::endgroup::"
  if [ "$rc" -eq 0 ]; then echo "ok   $name"; else
    echo "::error title=ci-static::$name failed (exit $rc)"
    fails+=("$name")
  fi
}

# node_modules never takes part in a lint.
# wait $! returns the process substitution's status: an unresolvable base must fail, not empty the list.
mapfile -t -d '' RAW_CHANGED < <(bash "$CIDIR/changed-files.sh")
wait $! || {
  echo "::error title=ci-static::changed-files failed"
  exit 1
}
CHANGED=()
for f in "${RAW_CHANGED[@]}"; do
  [[ $f =~ (^|/)node_modules/ ]] || CHANGED+=("$f")
done
echo "changed files: ${#CHANGED[@]} (base ${BASE_SHA:-auto})"

in_array() { # needle haystack...
  local needle=$1 item
  shift
  for item in "$@"; do
    [[ $item == "$needle" ]] && return 0
  done
  return 1
}

pick() { # ERE over paths -> existing changed files (NUL-delimited)
  local f
  for f in "${CHANGED[@]}"; do
    [ -f "$f" ] && [[ $f =~ $1 ]] && printf '%s\0' "$f"
  done
}
pick_shell() {
  local f
  for f in "${CHANGED[@]}"; do
    [ -f "$f" ] && [ ! -L "$f" ] || continue
    if [[ $f =~ \.(sh|bash)$ ]] || head -c 64 -- "$f" 2>/dev/null | grep -qE '^#!.*[/ ](ba)?sh([[:space:]]|$)'; then printf '%s\0' "$f"; fi
  done
}
# Benchmark task fixtures (repo/ stubs, hidden/ tests, oracle/ solutions) are agent inputs run in throwaway
# dirs and validated by bench/suites/check_oracles.py (no-op fails, oracle passes): no lint, typing, structure
# limit, coverage or mutation applies to them. The loose files of bench/suites follow the normal rules.
FIXTURE_RE='^bench/suites/[^/]+/[^/]+/(repo|hidden|oracle)/'
CHANGED_FILTERED=()
for f in "${CHANGED[@]}"; do [[ $f =~ $FIXTURE_RE ]] || CHANGED_FILTERED+=("$f"); done
CHANGED=("${CHANGED_FILTERED[@]}")
mapfile -t -d '' PY < <(pick '\.py$')
mapfile -t -d '' SH < <(pick_shell)
# Upstream .sh files that carry an active seam keep the upstream style (08 section 7, rule 2): no shell lint, but visible.
mapfile -t SEAM_FILES < <(bash "$CIDIR/seams/seam-files.sh")
wait $! || {
  echo "::error title=ci-static::seam-files failed"
  exit 1
}
SH_CHECKED=()
for f in "${SH[@]}"; do
  if in_array "$f" "${SEAM_FILES[@]}"; then echo "skip (upstream seam): $f"; else SH_CHECKED+=("$f"); fi
done
SH=("${SH_CHECKED[@]}")
# Vendored Supertone helper. This job does not install numpy or onnxruntime, so ruff
# would reformat the upstream copy and mypy cannot resolve its imports. The emoji
# strip that replaced the overly-large range lives in emoji_spans.py, which these
# checks do own. Skipping the helper does not dismiss the CodeQL alert: the regex is
# gone, and code scanning still analyzes the file.
VENDORED_PY=(apps/p2/voice-server/supertonic_helper.py)
PY_CHECKED=()
for f in "${PY[@]}"; do
  if in_array "$f" "${VENDORED_PY[@]}"; then
    echo "skip (vendored, no numpy in this job): $f"
  else
    PY_CHECKED+=("$f")
  fi
done
PY=("${PY_CHECKED[@]}")
mapfile -t -d '' MD < <(pick '\.md$')

each() { # cmd... -- files...: run cmd once with all files, skip when none
  local args=() files=()
  while [ "$1" != -- ]; do
    args+=("$1")
    shift
  done
  shift
  files=("$@")
  [ "${#files[@]}" -gt 0 ] || {
    echo "(no changed files)"
    return 0
  }
  "${args[@]}" "${files[@]}"
}

mypy_changed() {
  local f rc=0
  [ "${#PY[@]}" -gt 0 ] || {
    echo "(no changed .py)"
    return 0
  }
  for f in "${PY[@]}"; do
    MYPYPATH=$(dirname -- "$f") mypy --strict --explicit-package-bases --follow-imports=silent \
      --cache-dir="$TMP/mypy" -- "$f" || rc=1
  done
  return $rc
}

pytest_cov() {
  # source=. + include_namespace_packages: unimported files count as 0% (no per-file exemption);
  # patch=subprocess measures scripts the tests run as child processes (session-transport CLI, structure.py), merged by combine
  printf '[run]\nrelative_files = True\nsource = .\npatch = subprocess\n[report]\ninclude_namespace_packages = True\nomit =\n  */node_modules/*\n  */.git/*\n  bench/suites/*/*/repo/*\n  bench/suites/*/*/hidden/*\n  bench/suites/*/*/oracle/*\n' >"$TMP/coveragerc"
  export COVERAGE_FILE="$TMP/.coverage"
  # Python test roots; the ones that do not exist in a checkout (bench: F3 bench lane) are skipped, never dropped
  # from the list.
  local roots=() d
  for d in scripts packages/coding-agent/resources/skills packages/coding-agent/resources/bin scripts/harness bench; do
    [ -d "$d" ] && roots+=("$d")
  done
  COVERAGE_RCFILE="$TMP/coveragerc" coverage run -m pytest "${roots[@]}" -q -p no:cacheprovider &&
    COVERAGE_RCFILE="$TMP/coveragerc" coverage combine -q &&
    COVERAGE_RCFILE="$TMP/coveragerc" coverage xml -o "$TMP/coverage.xml"
}

diff_cover() {
  local base=${BASE_SHA:-}
  case $base in '' | 0000000000000000000000000000000000000000) base=$(git merge-base origin/main HEAD 2>/dev/null || git rev-parse HEAD~1) ;; esac
  diff-cover "$TMP/coverage.xml" --compare-branch="$base" --fail-under 80 \
    --exclude 'bench/suites/*/*/repo/*' 'bench/suites/*/*/hidden/*' 'bench/suites/*/*/oracle/*' \
    'apps/p2/voice-server/supertonic_helper.py'
}

# bench/ comes from its own migration lane: the oracle check runs as soon as the directory exists.
bench_oracles() {
  [ -f bench/suites/check_oracles.py ] || {
    echo "(bench/suites/check_oracles.py not present yet)"
    return 0
  }
  python3 bench/suites/check_oracles.py
}

bench_publish_check() {
  [ -d bench/publish ] || {
    echo "(bench/publish not present yet)"
    return 0
  }
  python3 -m bench.cli publish --check
}

structure_changed() {
  { [ "${#CHANGED[@]}" -eq 0 ] || printf '%s\0' "${CHANGED[@]}"; } | python3 "$CIDIR/lint/structure_changed.py" --root "$ROOT" -z
}

markdownlint() {
  local dir="$TMP/mdlint"
  mkdir -p "$dir"
  cp "$CIDIR/markdownlint/package.json" "$CIDIR/markdownlint/package-lock.json" "$dir/" || return 1
  (cd "$dir" && npm ci --ignore-scripts --no-audit --no-fund >/dev/null) || return 1
  "$dir/node_modules/.bin/markdownlint-cli2" --config "$CIDIR/markdownlint.jsonc" "$@"
}

mutate_file() {
  local baseline=$1 f=$2 dir=$3 t=$4 scratch=$5 score killed total base
  git ls-files -z | tar --null -T - -cf - | tar -xf - -C "$scratch"
  printf '[mutmut]\nsource_paths=%s\nonly_mutate=%s\npytest_add_cli_args_test_selection=%s\n' "$dir" "$f" "$t" >"$scratch/setup.cfg"
  (
    cd "$scratch" && timeout 900 mutmut run >"$scratch/run.log" 2>&1
    mutmut export-cicd-stats >/dev/null 2>&1
  ) || true
  if [ ! -f "$scratch/mutants/mutmut-cicd-stats.json" ] || grep -q 'Stopping early' "$scratch/run.log"; then
    # mutmut 3 keys mutants by module path; tests that import a flat script dir via sys.path
    # (most of this repo) record other keys, so no score exists: say so, never report 0 or pass.
    echo "::warning title=mutation::$f not measured (mutmut could not map tests to mutants)"
    grep -m3 -E 'Stopping early|Recorded keys|Expected keys' "$scratch/run.log" || tail -3 "$scratch/run.log"
    if [ -n "$(jq -r --arg f "$f" '.[$f] // empty' "$baseline" 2>/dev/null || true)" ]; then fails+=("mutation:$f(not measured)"); fi
    return 0
  fi
  killed=$(jq .killed "$scratch/mutants/mutmut-cicd-stats.json")
  total=$(jq .total "$scratch/mutants/mutmut-cicd-stats.json")
  [ "$total" -gt 0 ] || {
    echo "mutation: $f has 0 mutants"
    return 0
  }
  score=$(awk -v k="$killed" -v t="$total" 'BEGIN{printf "%.4f", k/t}')
  base=$(jq -r --arg f "$f" '.[$f] // empty' "$baseline" 2>/dev/null || true)
  if [ -z "$base" ]; then
    echo "mutation: $f score=$score ($killed/$total) no baseline recorded: informational"
  elif awk -v s="$score" -v b="$base" 'BEGIN{exit !(s+0 < b+0)}'; then
    echo "::error title=mutation::$f score $score < baseline $base"
    fails+=("mutation:$f")
  else
    echo "mutation: $f score=$score >= baseline $base"
  fi
}

mutation() {
  local baseline="$CIDIR/mutmut-baseline.json" f stem dir t scratch
  for f in "${PY[@]}"; do
    stem=$(basename "$f" .py)
    case $stem in test_* | *_test | conftest) continue ;; esac
    dir=$(dirname "$f")
    t=
    for c in "$dir/test_$stem.py" "$dir/${stem}_test.py" "$dir/tests/test_$stem.py"; do [ -f "$c" ] && t=$c && break; done
    [ -n "$t" ] || {
      echo "mutation: $f has no sibling test; skipped"
      continue
    }
    scratch=$(mktemp -d "$TMP/mutmut.XXXXXX")
    MUTATION_SCRATCH=$scratch
    mutate_file "$baseline" "$f" "$dir" "$t" "$scratch"
    rm -rf -- "$scratch"
    MUTATION_SCRATCH=''
  done
}

# Informational: never fails the gate. Runs in a scratch copy (Stryker edits sources in place); Stryker lives in
# its own pinned package (scripts/ci/stryker), installed like markdownlint.
mutation_ts() {
  local scratch agent=packages/coding-agent pkg json score killed undetected
  local -a extra=()
  mkdir -p "$TMP/stryker-tools"
  scratch=$(mktemp -d "$TMP/stryker.XXXXXX")
  MUTATION_SCRATCH=$scratch
  cp "$CIDIR/stryker/package.json" "$CIDIR/stryker/package-lock.json" "$TMP/stryker-tools/"
  (cd "$TMP/stryker-tools" && npm ci --ignore-scripts --no-audit --no-fund >/dev/null) || {
    echo "::warning title=mutation-ts::could not install Stryker; not measured"
    return 0
  }
  # Tracked, untracked and gitignored generated files (dist/, providers/data: `npm run build` first); node_modules
  # stay shared and read-only through symlinks, only the sources are mutated.
  {
    git ls-files -co --exclude-standard -z
    git ls-files -o -i --exclude-standard -z | grep -zv '\(^\|/\)node_modules/'
  } | tar --null -T - -cf - | tar -xf - -C "$scratch"
  ln -s "$ROOT/node_modules" "$scratch/node_modules"
  for pkg in packages/*; do
    if [ -d "$ROOT/$pkg/node_modules" ]; then ln -s "$ROOT/$pkg/node_modules" "$scratch/$pkg/node_modules"; fi
  done
  cp "$CIDIR/stryker/stryker.config.json" "$CIDIR/stryker/vitest.stryker.config.ts" "$scratch/$agent/"
  [ -z "${STRYKER_MUTATE:-}" ] || extra=(--mutate "$STRYKER_MUTATE")
  # shellcheck disable=SC2206 # STRYKER_ARGS is a space-separated list of extra Stryker flags.
  [ -z "${STRYKER_ARGS:-}" ] || extra+=($STRYKER_ARGS)
  (
    cd "$scratch/$agent" && NODE_PATH="$TMP/stryker-tools/node_modules" timeout "${STRYKER_TIMEOUT_S:-900}" \
      "$TMP/stryker-tools/node_modules/.bin/stryker" run stryker.config.json ${extra[@]+"${extra[@]}"} 2>&1 | tail -n 80
  ) || echo "::warning title=mutation-ts::stryker exited non-zero or timed out (informational)"
  json="$scratch/$agent/reports/mutation/mutation.json"
  if [ ! -f "$json" ] || ! command -v jq >/dev/null; then
    echo "::warning title=mutation-ts::no report produced or jq missing; not measured"
    return 0
  fi
  [ -z "${STRYKER_REPORT:-}" ] || cp -- "$json" "$STRYKER_REPORT"
  killed=$(jq '[.files[].mutants[].status | select(. == "Killed" or . == "Timeout")] | length' "$json")
  undetected=$(jq '[.files[].mutants[].status | select(. == "Survived" or . == "NoCoverage")] | length' "$json")
  if [ $((killed + undetected)) -eq 0 ]; then
    echo "mutation-ts: 0 mutants"
  else
    score=$(awk -v k="$killed" -v u="$undetected" 'BEGIN{printf "%.2f", 100*k/(k+u)}')
    echo "mutation-ts: score=$score% (killed+timeout $killed, survived+nocoverage $undetected): informational"
  fi
}

if [ "${1:-}" = mutation-ts ]; then
  mutation_ts
  exit 0
fi

if [ "${1:-}" = mutation ]; then
  mutation
  [ "${#fails[@]}" -eq 0 ]
  exit
fi

# The linter's self-test runs first: a broken checker must not vouch for the repo.
python3 -m pytest "$CIDIR" -q -p no:cacheprovider || {
  echo "::error title=ci-static::scripts/ci self-test failed"
  exit 1
}

step "seams --strict" bash "$CIDIR/seams/check-seams.sh" --strict
step "seams self-test" bash "$CIDIR/seams/test_check_seams.sh"
step "seam-files self-test" bash "$CIDIR/seams/test_seam_files.sh"
step "merge-policy self-test" bash "$CIDIR/merge-policy/test_merge_policy.sh"
step "skill-lint" python3 "$CIDIR/lint/skill_lint.py" packages/coding-agent/resources/skills
step "ruff check (changed)" each ruff check --isolated --no-cache -- "${PY[@]}"
step "ruff format (changed)" each ruff format --isolated --check --no-cache -- "${PY[@]}"
step "mypy --strict (changed)" mypy_changed
# -x: follow `# shellcheck source=` directives, so a changed script that sources an unchanged one is still checked.
step "shellcheck (changed)" each shellcheck -x -- "${SH[@]}"
step "shfmt -d (changed)" each shfmt -i 2 -d -- "${SH[@]}"
step "markdownlint (changed)" each markdownlint -- "${MD[@]}"
step "structure (changed)" structure_changed
step "layer-boundaries" python3 "$CIDIR/lint/boundaries/layer_boundaries.py" --root "$ROOT"
step "check-refs" python3 scripts/check-refs.py
step "core-scope" python3 scripts/ci/lint/core_scope.py
step "criterio2" python3 "$CIDIR/lint/criterio2/criterio2.py"
step "residuo" python3 "$CIDIR/lint/residuo/residuo.py"
step "bench oracles (no-op fails, oracle passes)" bench_oracles
step "bench publish --check (README blocks match docs/bench)" bench_publish_check
step "readme-blocks (package table and extension catalogue match the code)" python3 "$CIDIR/lint/readme/readme_blocks.py" --root "$ROOT"
step "pytest + coverage" pytest_cov
step "diff-cover >= 80" diff_cover

if [ "${#fails[@]}" -gt 0 ]; then
  echo "ci-static FAILED: ${fails[*]}"
  exit 1
fi
echo "ci-static OK"
