#!/usr/bin/env bash
# Offline tests for bench-pr.sh and vanilla-retest.sh: fake `gh` and `python3` (bench/run.py) on PATH, local bare origin.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
fails=0
ok() { echo "ok   $1"; }
bad() {
  echo "FAIL $1"
  fails=$((fails + 1))
}
check() { # name, command...
  local name=$1
  shift
  if "$@"; then ok "$name"; else bad "$name"; fi
}

# --- origin with a main baseline and one PR commit
git init -q "$T/w" -b main
(
  cd "$T/w" || exit 1
  git config user.email t@t && git config user.name t
  mkdir -p docs/bench/baseline-main bench/harbor
  echo '{}' >docs/bench/baseline-main/runs.jsonl
  echo x >bench/run.py
  cat >bench/harbor/bundle.sh <<'SH'
#!/usr/bin/env bash
echo "HOME=$HOME" >"$1"
SH
  git add -A && git commit -qm base
  git checkout -qb pr && echo y >f && git add -A && git commit -qm pr
) >/dev/null
git clone -q --bare "$T/w" "$T/origin.git"
SHA=$(git -C "$T/w" rev-parse pr)
# the stage `bench.cli select` builds from the PR worktree (the Opus step bundles it)
mkdir -p "$T/stages/bench-nycode-${SHA:0:12}" && : >"$T/stages/bench-nycode-${SHA:0:12}/.ready" && : >"$T/stages/bench-nycode-${SHA:0:12}/.overlay-sha"

# --- stubs
mkdir "$T/bin"
cat >"$T/bin/gh" <<'STUB'
#!/usr/bin/env bash
case "$*" in
"api repos/"*"/commits/"*"/statuses"*) cat "$STUB_DIR/status" 2>/dev/null || true ;;
"api repos/"*) echo repo-owner ;;
"pr list"*) cat "$STUB_DIR/prs.json" ;;
"pr view"*"--json state"*) cat "$STUB_DIR/prstate" 2>/dev/null || echo OPEN ;;
"pr view"*"--json headRefName"*) echo "${STUB_BRANCH:-pr}" ;;
"pr view"*"--json headRefOid"*)
  if [ -s "$STUB_DIR/head_seq" ]; then
    head -n1 "$STUB_DIR/head_seq"
    tail -n +2 "$STUB_DIR/head_seq" >"$STUB_DIR/head_seq.tmp" && mv "$STUB_DIR/head_seq.tmp" "$STUB_DIR/head_seq"
  elif [ -f "$STUB_DIR/head_fixed" ]; then
    cat "$STUB_DIR/head_fixed"
  else
    git -C "$BENCH_REPO_URL" rev-parse "${STUB_BRANCH:-pr}"
  fi
  ;;
"pr view"*) jq '.[0]' "$STUB_DIR/prs.json" ;;
"pr comment"*) echo "$*" >>"$STUB_DIR/comments" ;;
esac
STUB
cat >"$T/bin/python3" <<'STUB'
#!/usr/bin/env bash
echo "$PWD :: $*" >>"$STUB_DIR/calls"
case "$2" in
bench.cli) case "$3" in
  select)
    [ -n "${STUB_VERDICT:-}" ] && echo "{\"verdict\":\"$STUB_VERDICT\"}" >"${@: -1}/verdict.json"
    # a data-commit head reposts the cached PASS, as the real fingerprint does
    if git log -1 --format=%s | grep -q '^docs(bench): bench-pr data'; then
      echo '{"verdict":"PASS"}' >"${@: -1}/verdict.json"
      exit 20
    fi
    exit "${STUB_SELECT_RC:-0}"
    ;;
  opus-guard)
    echo "opus-guard ${STUB_GUARD_WORD:-PASS} 6/8 (base 5/8)"
    echo
    echo "## guarda Opus: resumo"
    # preflight = the round directory does not exist yet: the real guard says INFRA (3) there, or ERROR (2) for a bad base
    if [ ! -d "$5" ]; then
      [ "${STUB_GUARD_RC:-0}" = 2 ] && exit 2
      exit "${STUB_GUARD_PRE_RC:-3}"
    fi
    exit "${STUB_GUARD_RC:-0}"
    ;;
  publish)
    mkdir -p docs/bench/rounds && echo '{}' >docs/bench/rounds/r.json && echo docs/bench/rounds/r.json
    if [ -n "${STUB_PUBLISH_EXTRA:-}" ]; then
      echo ok >"$STUB_PUBLISH_EXTRA"
      echo "$STUB_PUBLISH_EXTRA"
    fi
    ;;
  esac ;;
run) exit "${STUB_RUN_RC:-0}" ;;
sota)
  echo "BS=$BENCH_STATE NB=$NYCODE_BUNDLE" >>"$STUB_DIR/sotaenv"
  # what a round leaves behind: meta.json (errors) and one nycode row, in the --out directory
  for ((i = 1; i < $#; i++)); do [ "${!i}" = --out ] && o=${@:i+1:1}; done
  mkdir -p "$o"
  [ -n "${STUB_SOTA_NOMETA:-}" ] || echo "${STUB_SOTA_META:-{\"cost_usd_spent\":1,\"errors\":[]\}}" >"$o/meta.json"
  if [ -n "${STUB_SOTA_ROW:-}" ]; then
    mkdir -p "$o/arms/nycode" && echo "$STUB_SOTA_ROW" >>"$o/arms/nycode/runs.jsonl"
  fi
  exit "${STUB_SOTA_RC:-0}"
  ;;
gate) echo "## bench-pr"; exit "${STUB_GATE_RC:-0}" ;;
affects) cat "$STUB_DIR/affects" 2>/dev/null || echo functional ;;
post-status) echo "$*" | sed -n 's/.*--sha \([0-9a-f]*\) .*/\1/p' >>"$STUB_DIR/postshas"; echo "$*" | sed -n 's/.*--state \([a-z]*\) --description \(.*\)/\1|\2/p' >>"$STUB_DIR/posts" ;;
esac
STUB
chmod +x "$T/bin/gh" "$T/bin/python3"

export STUB_DIR=$T PATH="$T/bin:$PATH" BENCH_REPO=repo-owner/nycode BENCH_REPO_URL="$T/origin.git" BENCH_STATE="$T/state" BENCH_CC_CREDENTIALS=/dev/null
export BENCH_PR_PUBLISH=0 BENCH_PR_OPUS=0 BENCH_STAGE_ROOT="$T/stages"
export -n GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL
unset GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL
unset BENCH_BASELINE_MAIN

prs() { # extra jq-ish entries appended to a single eligible PR
  cat >"$T/prs.json" <<JSON
[
 {"number":1,"headRefOid":"$SHA","author":{"login":"repo-owner"},"isCrossRepository":false},
 {"number":2,"headRefOid":"$SHA","author":{"login":"repo-owner"},"isCrossRepository":true},
 {"number":3,"headRefOid":"$SHA","author":{"login":"stranger"},"isCrossRepository":false}
]
JSON
}
reset() { rm -f "$T/sotaenv" "$T/calls" "$T/posts" "$T/postshas" "$T/status" "$T/prstate" "$T/comments" "$T/head_seq" "$T/head_fixed"; }
sotas() { if [ -e "$T/calls" ]; then grep -c ':: bench/run.py sota run ' "$T/calls"; else echo 0; fi; }
last() { sed -n 's/^\([a-z]*\)|\(.*\)/\1|\2/p' "$T/posts" | tail -1; }
runs() { if [ -e "$T/calls" ]; then grep -c ':: bench/run.py run ' "$T/calls"; else echo 0; fi; }

# 1. eligibility: fork and foreign author ignored (only PR 1 runs)
reset
prs
bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "elegibilidade: só o PR do dono, mesmo repo" test "$(runs)" = 1
check "run no worktree do head, braço Nycode tier pr" grep -q "/wt/$SHA :: bench/run.py run --arm nycode --tier pr --model claude-sonnet-5-5 --budget-usd 12 --out $T/state/runs/$SHA --resume" "$T/calls"
check "seleção antes do run, contra a baseline" grep -q ":: -m bench.cli select --model claude-sonnet-5-5 --base $T/state/base-main/docs/bench/baseline-main --out $T/state/runs/$SHA" "$T/calls"
check "execuções medidas vão para o cache" grep -q ":: -m bench.cli cache-store --out $T/state/runs/$SHA" "$T/calls"
check "gate contra baseline da main" grep -q "gate --base $T/state/base-main/docs/bench/baseline-main --cand $T/state/runs/$SHA" "$T/calls"
check "pending depois success" bash -c "sed -n 1p '$T/posts' | grep -q '^pending|' && sed -n 2p '$T/posts' | grep -q '^success|PASS'"
check "worktree removido" test -z "$(ls -A "$T/state/wt")"
check "resumo vai como comentário do PR" grep -q "pr comment 1 --repo repo-owner/nycode --body-file $T/state/runs/$SHA/summary.md" "$T/comments"
check "descrição do status sem caminho local" bash -c "! grep -q / '$T/posts'"

# 1b. a PR closed after the list was read is skipped
reset
echo CLOSED >"$T/prstate"
bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "PR fechado durante a passada não roda" test "$(runs)" = 0

# 2. final status ignored
for s in success failure; do
  reset
  echo "$s" >"$T/status"
  bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
  check "status final $s ignorado" test "$(runs)" = 0
done
reset
echo pending >"$T/status"
bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "status pending reprocessa" test "$(runs)" = 1
# an error that spent a round (NOT_COMPARABLE, NOT_VERIFIED) waits for a person; a cheap one retries
for d in "NOT_VERIFIED: orçamento esgotado" "NOT_COMPARABLE: re-rodar baseline main"; do
  reset
  echo "error $d" >"$T/status"
  bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
  check "error '${d%%:*}' não reroda sozinho" test "$(runs)" = 0
done
reset
echo "error run falhou (exit 2)" >"$T/status"
bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "error sem gasto reprocessa" test "$(runs)" = 1

# 3. gate exit -> state
for pair in 0:success 1:failure 3:failure 4:error 5:error; do
  reset
  STUB_GATE_RC=${pair%%:*} bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
  check "gate exit ${pair%%:*} -> ${pair##*:}" test "$(sed -n 's/^\([a-z]*\)|.*/\1/p' "$T/posts" | tail -1)" = "${pair##*:}"
done
reset
STUB_RUN_RC=7 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "run falho -> error sem gate" bash -c "! grep -q ' gate ' '$T/calls' && grep -q '^error|run falhou' '$T/posts'"

# 3a. Opus integrity step: after a Sonnet PASS only, one status (the worse of the two), the guard's line appended
mkdir -p "$T/opusbase" && echo '{}' >"$T/opusbase/meta.json"
OPUS_CMD="bench/run.py sota run --suite sota_tb41_opus_pr --arms nycode --model claude-opus-5-5 --effort medium --k 1 --jobs 8 --budget-usd 15 --no-nycode-cache --out $T/state/runs/$SHA/opus/round"
reset
BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: roda o braço nycode nas 8 tarefas, Opus medium, k=1, ao vivo" grep -q "/wt/$SHA :: $OPUS_CMD\$" "$T/calls"
check "opus: depois do gate Sonnet" bash -c "[ \$(grep -n ' gate ' '$T/calls' | cut -d: -f1) -lt \$(grep -n ':: bench/run.py sota run ' '$T/calls' | cut -d: -f1) ]"
check "opus: guarda lê a rodada e a base do Opus" grep -q "/wt/$SHA :: -m bench.cli opus-guard --run $T/state/runs/$SHA/opus/round --base $T/opusbase" "$T/calls"
check "opus: um só status final, descrição combina os dois" bash -c "[ \"\$(wc -l <'$T/posts')\" = 2 ] && [ \"\$(sed -n 2p '$T/posts')\" = 'success|PASS | opus-guard PASS 6/8 (base 5/8)' ]"
check "opus: sota run fora do lock do script (BENCH_STATE próprio)" grep -qx "BS=$T/state/opus-sota NB=$T/state/runs/$SHA/opus/nycode-bundle.tgz" "$T/sotaenv"
check "opus: bundle do estágio do worktree" grep -qx "HOME=$T/stages/bench-nycode-${SHA:0:12}" "$T/state/runs/$SHA/opus/nycode-bundle.tgz"
check "opus: resumo da guarda no comentário único" bash -c "grep -q 'guarda Opus: resumo' '$T/state/runs/$SHA/summary.md' && [ \"\$(wc -l <'$T/comments')\" = 1 ]"
check "opus: preflight sem gasto antes da rodada" bash -c "[ \"\$(grep -c 'bench.cli opus-guard' '$T/calls')\" = 2 ]"

reset
STUB_GATE_RC=1 BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: gate Sonnet FAIL pula o Opus" bash -c "[ \"$(sotas)\" = 0 ] && ! grep -q opus-guard '$T/calls' && [ \"$(last)\" = 'failure|FAIL' ]"
reset
BENCH_PR_OPUS=0 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: BENCH_PR_OPUS=0 comporta-se como antes" bash -c "[ \"$(sotas)\" = 0 ] && ! grep -q opus-guard '$T/calls' && [ \"$(last)\" = 'success|PASS' ]"
reset
printf 'non-functional\n- docs/a.md: docs/tooling\n' >"$T/affects"
BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
rm -f "$T/affects"
check "opus: PR não funcional pula o Opus" bash -c "[ \"$(sotas)\" = 0 ] && ! grep -q opus-guard '$T/calls'"
reset
STUB_VERDICT=PASS STUB_SELECT_RC=20 BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: veredito Sonnet em cache PASS também passa pelo Opus" bash -c "[ \"$(sotas)\" = 1 ] && grep -q '^success|PASS n=.* | opus-guard PASS 6/8 (base 5/8)\$' <<<'$(last)'"

reset
git -C "$T/origin.git" update-ref refs/heads/pr "$SHA"
STUB_GUARD_RC=1 STUB_GUARD_WORD="FAIL: erro de configuração em 2" BENCH_PR_PUBLISH=1 BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: guarda FAIL -> status failure com a linha da guarda" test "$(last)" = "failure|PASS | opus-guard FAIL: erro de configuração em 2 6/8 (base 5/8)"
check "opus: guarda FAIL não publica dados" test "$(git -C "$T/origin.git" rev-parse pr)" = "$SHA"

reset
BENCH_PR_OPUS=1 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: base ausente -> error, sem rodada paga" bash -c "[ \"$(sotas)\" = 0 ] && [ \"$(last)\" = 'error|PASS | opus: base ausente' ]"
reset
STUB_GUARD_RC=2 STUB_GUARD_WORD="ERROR: base ausente" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: guarda ERROR (base inválida) -> error, sem rodada paga" bash -c "[ \"$(sotas)\" = 0 ] && grep -q '^error|PASS | opus-guard ERROR' <<<'$(last)'"
reset
STUB_GUARD_RC=3 STUB_GUARD_WORD="INFRA: 5/8" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: infra refaz uma vez com --resume e depois é error" bash -c "[ \"$(sotas)\" = 2 ] && [ \"\$(grep -c -- '--resume' '$T/calls')\" = 2 ] && grep -q '^error|PASS | opus-guard INFRA' <<<'$(last)'"
reset
STUB_SOTA_RC=5 STUB_SOTA_META='{"errors":["budget_exceeded: US$ 15.2 >= 15.0"]}' BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: saída 5 com erro de orçamento -> error NOT_VERIFIED, sem refazer" bash -c "[ \"$(last)\" = 'error|NOT_VERIFIED: opus orçamento esgotado' ] && [ \"$(sotas)\" = 1 ]"
# exit 5 is not_verified for the budget but also for an infra rate above 5% (one errored row of 8 trips it): the guard decides
CFG_ROW='{"task_id":"t","rep":0,"passed":false,"cost_usd":0.5,"error":"HTTP 400 invalid_request_error"}'
reset
STUB_SOTA_RC=5 STUB_SOTA_ROW="$CFG_ROW" STUB_SOTA_META='{"errors":[]}' STUB_GUARD_RC=1 STUB_GUARD_WORD="FAIL: erro de configuração em 1" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: saída 5 sem orçamento e linha com erro de configuração -> failure" test "$(last)" = "failure|PASS | opus-guard FAIL: erro de configuração em 1 6/8 (base 5/8)"
reset
STUB_SOTA_RC=5 STUB_SOTA_META='{"errors":["budget_exceeded: US$ 15.2 >= 15.0"]}' STUB_GUARD_RC=1 STUB_GUARD_WORD="FAIL: erro de configuração em 1" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: guarda FAIL vence o orçamento esgotado" bash -c "[ \"$(last)\" = 'failure|PASS | opus-guard FAIL: erro de configuração em 1 6/8 (base 5/8)' ]"
reset
STUB_SOTA_RC=5 STUB_SOTA_META='{"errors":[]}' BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: saída 5 sem orçamento e guarda PASS -> success" bash -c "[ \"$(last)\" = 'success|PASS | opus-guard PASS 6/8 (base 5/8)' ]"
reset
STUB_SOTA_RC=5 STUB_SOTA_META='{"cost_usd_spent":2,"errors":[]}' STUB_GUARD_RC=3 STUB_GUARD_WORD="INFRA: 5/8" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: saída 5 sem orçamento e INFRA ainda refaz uma vez" test "$(sotas)" = 2
check "opus: o refazer leva --resume" test "$(grep -c -e '--resume' "$T/calls")" = 2

# 3a1. preflight on the empty round: only INFRA (3) goes on; ERROR (2) keeps the guard's line; anything else is a free-retry error
for pre in 0 1 4; do
  reset
  STUB_GUARD_PRE_RC=$pre BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
  check "opus: pré-checagem com exit $pre -> error sem bundle nem rodada paga" bash -c "[ \"$(sotas)\" = 0 ] && [ ! -e '$T/state/runs/$SHA/opus/nycode-bundle.tgz' ] && [ \"$(last)\" = 'error|PASS | opus: pré-checagem inesperada (exit $pre)' ]"
done
# --resume redo: the remainder of the cap (15 - spent), never a second cap; nothing left = the budget case, no redo
reset
STUB_SOTA_META='{"cost_usd_spent":4.5,"errors":[]}' STUB_GUARD_RC=3 STUB_GUARD_WORD="INFRA: 5/8" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: primeira rodada com --budget-usd 15" test "$(grep -c -e ':: bench/run.py sota run .*--budget-usd 15 ' "$T/calls")" = 1
check "opus: o refazer leva o resto do teto (15 - 4.5)" test "$(grep -c -e '--budget-usd 10.5 .*--resume' "$T/calls")" = 1
PAID_ROW='{"task_id":"t","rep":0,"passed":true,"cost_usd":0.5,"error":null}'
for m in '{"cost_usd_spent":15,"errors":[]}' '{"cost_usd_spent":16.2,"errors":[]}' '{"errors":[]}' 'not json'; do
  reset
  STUB_SOTA_ROW="$PAID_ROW" STUB_SOTA_META=$m STUB_GUARD_RC=3 STUB_GUARD_WORD="INFRA: 5/8" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
  check "opus: teto gasto ou meta ilegível ($m) -> sem refazer, NOT_VERIFIED orçamento" bash -c "[ \"$(sotas)\" = 1 ] && [ \"$(last)\" = 'error|NOT_VERIFIED: opus orçamento esgotado' ]"
done
# the run died before writing anything (no meta, no rows): not a spent budget, a free-retry error
reset
STUB_SOTA_RC=2 STUB_SOTA_NOMETA=1 STUB_GUARD_RC=3 STUB_GUARD_WORD="INFRA: 0/8" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: sota run morto sem meta nem gasto -> error simples, uma chamada" bash -c "[ \"$(sotas)\" = 1 ] && [ \"$(last)\" = 'error|PASS | opus: sota run falhou (exit 2)' ]"
reset
echo "error PASS | opus: sota run falhou (exit 2)" >"$T/status"
BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: esse error sem gasto reroda no poll" test "$(runs)" = 1
reset
STUB_SOTA_META='{"cost_usd_spent":15,"errors":[]}' STUB_GUARD_RC=1 STUB_GUARD_WORD="FAIL: erro de configuração em 1" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: guarda FAIL vence o teto gasto" bash -c "[ \"$(last)\" = 'failure|PASS | opus-guard FAIL: erro de configuração em 1 6/8 (base 5/8)' ]"

# 3a2. an Opus error after paid rows is NOT_VERIFIED (poll does not retry it); without spend it stays a free-retry error
reset
STUB_SOTA_ROW="$PAID_ROW" STUB_GUARD_RC=3 STUB_GUARD_WORD="INFRA: 5/8" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: INFRA persistente depois de linhas pagas -> error NOT_VERIFIED" test "$(last)" = "error|NOT_VERIFIED: opus INFRA: 5/8 6/8 (base 5/8)"
reset
echo "error NOT_VERIFIED: opus INFRA: 5/8 6/8 (base 5/8)" >"$T/status"
BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: error NOT_VERIFIED de gasto não reroda no poll" test "$(runs)" = 0
reset
STUB_SOTA_ROW="$PAID_ROW" STUB_GUARD_RC=0 STUB_GUARD_WORD="PASS" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: PASS com linhas pagas segue success" bash -c "[ \"$(last)\" = 'success|PASS | opus-guard PASS 6/8 (base 5/8)' ]"
reset
STUB_GUARD_RC=3 STUB_GUARD_WORD="INFRA: 0/8" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: INFRA sem nenhuma linha paga segue error simples (retry grátis)" bash -c "[ \"$(last)\" = 'error|PASS | opus-guard INFRA: 0/8 6/8 (base 5/8)' ]"
reset
echo "error PASS | opus-guard INFRA: 0/8" >"$T/status"
BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: error sem gasto reroda no poll" test "$(runs)" = 1

reset
echo "error NOT_VERIFIED: opus orçamento esgotado" >"$T/status"
BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: NOT_VERIFIED não reroda sozinho" test "$(runs)" = 0
reset
BENCH_STAGE_ROOT="$T/nostage" BENCH_PR_OPUS=1 BENCH_BASELINE_MAIN_OPUS="$T/opusbase" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "opus: sem estágio construído -> error, sem rodada paga" bash -c "[ \"$(sotas)\" = 0 ] && [ \"$(last)\" = 'error|PASS | opus: bundle falhou' ]"

# 3a3. BENCH_PR_OPUS is 0 or 1; anything else is refused before any work
for v in true off 2; do
  reset
  rc=0
  BENCH_PR_OPUS=$v bash "$here/bench-pr.sh" --poll >"$T/out" 2>"$T/err" || rc=$?
  check "opus: BENCH_PR_OPUS='$v' recusado com exit 2 antes de qualquer trabalho" bash -c "[ '$rc' = 2 ] && grep -q 'BENCH_PR_OPUS' '$T/err' && [ ! -e '$T/calls' ] && [ ! -d '$T/state/wt/$SHA' ]"
done

# 3b. cached verdict: reposted without run nor gate; a failed selection is an error without spend
reset
STUB_VERDICT=FAIL STUB_SELECT_RC=21 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "veredito em cache: sem run nem gate" bash -c "[ \"\$(grep -c ':: bench/run.py run \\|:: bench/run.py gate ' '$T/calls')\" = 0 ]"
check "veredito em cache FAIL -> failure" test "$(sed -n 's/^\([a-z]*\)|.*/\1/p' "$T/posts" | tail -1)" = failure
reset
STUB_SELECT_RC=2 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "seleção falha -> error sem run" bash -c "[ \"\$(grep -c ':: bench/run.py run ' '$T/calls')\" = 0 ] && grep -q '^error|seleção falhou' '$T/posts'"

# 3c. data commit after a PASS: pushed to the PR branch, its head reposts the cached verdict, published once
reset
prs
BENCH_PR_PUBLISH=1 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "dados: commit de dados na branch da PR" test "$(git -C "$T/origin.git" log -1 --format=%s pr)" = "docs(bench): bench-pr data for #1 (${SHA:0:12})"
check "dados: arquivo da rodada no commit" bash -c "git -C '$T/origin.git' show --name-only --format= pr | grep -qx docs/bench/rounds/r.json"
check "dados: novo head com success pelo veredito em cache, sem rodar de novo" bash -c "[ \"\$(grep -c '^success|PASS' '$T/posts')\" = 2 ] && [ $(runs) = 1 ]"
check "dados: status do round no head julgado, repost no head de dados" bash -c "[ \"\$(sed -n 1p '$T/postshas')\" = $SHA ] && [ \"\$(sed -n 3p '$T/postshas')\" = \"\$(git -C '$T/origin.git' rev-parse pr)\" ]"
check "dados: resumo comentado uma vez" test "$(wc -l <"$T/comments")" = 1
check "dados: identidade explícita sem GIT_AUTHOR_*" test "$(git -C "$T/origin.git" log -1 --format='%an <%ae>' pr)" = "nycode-bench <nycode-bench@users.noreply.github.com>"
check "dados: novo head não roda de novo (um select só)" test "$(grep -c 'bench.cli select' "$T/calls")" = 1
check "dados: publica uma vez só" test "$(git -C "$T/origin.git" rev-list --count "$SHA..pr")" = 1
git -C "$T/origin.git" update-ref refs/heads/pr "$SHA"
reset
STUB_GATE_RC=1 BENCH_PR_PUBLISH=1 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "dados: FAIL não publica" test "$(git -C "$T/origin.git" rev-parse pr)" = "$SHA"

# 3d. publish guards: default branch, PR branch behind main, data commit touching other paths
reset
STUB_BRANCH=main BENCH_PR_PUBLISH=1 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "dados: recusa a branch padrão" test "$(git -C "$T/origin.git" rev-parse main)" = "$(git -C "$T/w" rev-parse main)"
check "dados: recusa a branch padrão sem commit na PR" test "$(git -C "$T/origin.git" rev-parse pr)" = "$SHA"
G=(git -C "$T/w" -c user.name=t -c user.email=t@t)
"${G[@]}" checkout -q main && echo m >"$T/w/m" && "${G[@]}" add m && "${G[@]}" commit -qm main2
"${G[@]}" push -q "$T/origin.git" main
reset
BENCH_PR_PUBLISH=1 bash "$here/bench-pr.sh" --poll >"$T/out" 2>&1
check "dados: PR atrás da main não publica" test "$(git -C "$T/origin.git" rev-parse pr)" = "$SHA"
check "dados: PR atrás da main registra o motivo" grep -q 'lacks current main' "$T/out"
check "dados: PR atrás da main mantém o veredito do head" bash -c "[ \"\$(grep -c '^success|PASS' '$T/posts')\" = 1 ]"
"${G[@]}" checkout -q pr && "${G[@]}" merge -q main -m merge && "${G[@]}" push -q -f "$T/origin.git" pr
SHA=$(git -C "$T/origin.git" rev-parse pr)
prs
mkdir -p "$T/state/repo/hooks"
printf '#!/bin/sh\necho z >zz && git add zz\n' >"$T/state/repo/hooks/pre-commit"
chmod +x "$T/state/repo/hooks/pre-commit"
reset
BENCH_PR_PUBLISH=1 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "dados: commit com outro caminho -> error no novo head" grep -q '^error|commit de dados toca outros caminhos' "$T/posts"
rm "$T/state/repo/hooks/pre-commit"
git -C "$T/origin.git" update-ref refs/heads/pr "$SHA"

# 3e. data commit post-push head wait/retry, timeout failure, and LC_ALL=C comm/sort collation
reset
printf '%s\n%s\n' "$SHA" "$SHA" >"$T/head_seq"
BENCH_PR_PUBLISH=1 BENCH_PR_HEAD_WAIT_S=3 BENCH_PR_HEAD_POLL_S=0.05 STUB_PUBLISH_EXTRA=README.md \
  LC_ALL=en_US.UTF-8 bash "$here/bench-pr.sh" --poll >"$T/out" 2>"$T/err"
rc=$?
check "dados: espera headRefOid atualizar antes de post-status" bash -c "[ '$rc' = 0 ] && [ \"\$(grep -c '^success|PASS' '$T/posts')\" = 2 ] && [ \"\$(sed -n 3p '$T/postshas')\" = \"\$(git -C '$T/origin.git' rev-parse pr)\" ]"
check "dados: head_seq consumido pelo retry" test ! -s "$T/head_seq"
check "dados: comm/sort em LC_ALL=C sem aviso de ordenação" bash -c "! grep -q 'not in sorted order' '$T/err'"
git -C "$T/origin.git" update-ref refs/heads/pr "$SHA"
reset
printf '%s\n' "$SHA" >"$T/head_fixed"
rc=0
BENCH_PR_PUBLISH=1 BENCH_PR_HEAD_WAIT_S=0 BENCH_PR_HEAD_POLL_S=0.05 \
  bash "$here/bench-pr.sh" --poll >"$T/out" 2>"$T/err" || rc=$?
check "dados: timeout ao esperar headRefOid falha explicitamente" test "$rc" -ne 0
check "dados: timeout registra mensagem em stderr" grep -q 'timed out waiting for head' "$T/err"
check "dados: timeout não chama post-status no novo head" test "$(wc -l <"$T/postshas")" = 2
check "dados: timeout remove worktree" test -z "$(ls -A "$T/state/wt")"
git -C "$T/origin.git" update-ref refs/heads/pr "$SHA"

for c in "21 PASS" "30 FAIL" "21 BOGUS" "21 -"; do
  reset
  v=${c#* }
  [ "$v" = - ] && v=""
  STUB_VERDICT=$v STUB_SELECT_RC=${c% *} bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
  check "exit/verdict.json incoerente ($c) -> error sem run" bash -c "[ \"\$(grep -c ':: bench/run.py run ' '$T/calls')\" = 0 ] && grep -q '^error|seleção falhou' '$T/posts'"
done
reset
STUB_VERDICT=PASS STUB_SELECT_RC=20 bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "veredito em cache PASS -> success" test "$(sed -n 's/^\([a-z]*\)|.*/\1/p' "$T/posts" | tail -1)" = success

# 4. fail closed without baseline
reset
BENCH_BASELINE_MAIN="$T/nope" bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "sem baseline: error 'baseline main ausente'" grep -q '^error|baseline main ausente' "$T/posts"
check "sem baseline: não roda" test "$(runs)" = 0

# 5. lock
reset
flock "$T/state/lock" sleep 2 &
sleep 0.5
out=$(bash "$here/bench-pr.sh" --poll 2>&1)
check "lock: segunda execução não roda" bash -c "[ ! -e '$T/calls' ] && grep -q 'in progress' <<<'$out'"
wait

# 6. credentials / vanilla
check "sem BENCH_CC_CREDENTIALS nem BENCH_API_KEY_FILE falha" bash -c "! env -u BENCH_CC_CREDENTIALS -u BENCH_API_KEY_FILE bash '$here/bench-pr.sh' --poll >/dev/null 2>&1"
reset
prs
BENCH_API_KEY_FILE=/dev/null bash -c "unset BENCH_CC_CREDENTIALS; bash '$here/bench-pr.sh' --poll" >/dev/null 2>&1
check "modo API dispensa BENCH_CC_CREDENTIALS" test "$(runs)" = 1

# 7. non-functional PR: success N/A + comment, no benchmark
reset
prs
printf 'non-functional\n- docs/a.md: docs/tooling\n' >"$T/affects"
bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "não funcional: não roda benchmark" test "$(runs)" = 0
check "não funcional: success sem rodada e sem pending" bash -c "[ \"\$(wc -l <'$T/posts')\" = 1 ] && grep -q '^success|não funcional, sem rodada' '$T/posts'"
check "não funcional: comentário lista os arquivos" bash -c "grep -q 'pr comment 1 --repo repo-owner/nycode --body-file' '$T/comments' && grep -q 'docs/a.md' '$T/state/runs/$SHA/na.md'"
check "não funcional: worktree removido" test -z "$(ls -A "$T/state/wt")"
reset
printf 'garbage\n' >"$T/affects"
bash "$here/bench-pr.sh" --poll >/dev/null 2>&1
check "veredito ilegível: fail closed roda" test "$(runs)" = 1
rm -f "$T/affects"
check "vanilla-retest sem --budget-usd falha" bash -c "! bash '$here/vanilla-retest.sh' >/dev/null 2>&1"
reset
out=$(bash "$here/vanilla-retest.sh" --budget-usd 10 2>&1)
check "vanilla roda os 2 braços com US\$5 cada" test "$(grep -c -- '--tier vanilla --model claude-sonnet-5-5 --budget-usd 5.00' "$T/calls")" = 2
check "vanilla imprime comando de report" grep -q 'bench/run.py report --runs .* --out docs/bench/BASELINE-VANILLA-' <<<"$out"
check "vanilla não sobrescreve" bash -c "! bash '$here/vanilla-retest.sh' --budget-usd 10 >/dev/null 2>&1"

# --- overlay hash: a listed path that is absent (last entry included) is skipped, not a failure
mkdir -p "$T/ov" && echo a >"$T/ov/settings.json"
printf '# c\nsettings.json\nmissing/config.json\n' >"$T/ov.list"
printf 'settings.json\n' >"$T/ov2.list"
sha() { bash -c "set -euo pipefail; . '$here/../arms/overlay-sha.sh'; overlay_sha '$T/ov' '$1'"; }
check "overlay: caminho ausente no fim da lista não derruba" sha "$T/ov.list" >/dev/null
check "overlay: caminho ausente não muda o hash" test "$(sha "$T/ov.list")" = "$(sha "$T/ov2.list")"

# --- overlay hash does not follow the caller's locale (en_US sorts a before B, C sorts B before a)
mkdir -p "$T/loc" && echo 1 >"$T/loc/B.txt" && echo 2 >"$T/loc/a.txt"
printf 'B.txt\na.txt\n' >"$T/loc.list"
lsha() { LC_ALL=$1 bash -c ". '$here/../arms/overlay-sha.sh'; overlay_sha '$T/loc' '$T/loc.list'" 2>/dev/null; }
check "overlay: hash igual em C e en_US.UTF-8" test "$(lsha C)" = "$(lsha en_US.UTF-8)"
check "overlay: hash fixo para conteúdo fixo" test "$(lsha en_US.UTF-8)" = 85e7eb513cb87bce

# --- frozen overlay: same hash as the source, and an edit to the source afterwards does not reach the copy
frz() { bash -c "set -euo pipefail; . '$here/../arms/overlay-sha.sh'; overlay_freeze '$T/ov' '$T/frozen' '$T/ov.list'"; }
h=$(frz)
check "overlay congelado: mesmo hash da origem" test "$h" = "$(sha "$T/ov.list")"
echo b >"$T/ov/settings.json"
check "overlay congelado: edição na origem não muda a cópia" test "$(bash -c ". '$here/../arms/overlay-sha.sh'; overlay_sha '$T/frozen' '$T/ov.list'")" = "$h"
check "overlay congelado: não sobrescreve cópia existente" bash -c "! (. '$here/../arms/overlay-sha.sh'; overlay_freeze '$T/ov' '$T/frozen' '$T/ov.list') 2>/dev/null"

# --- overlay copy onto an existing stage (rebuild after a failed build): same paths, same hash, no dir/dir
mkdir -p "$T/ov/vendor/pkg" && echo x >"$T/ov/vendor/pkg/f"
printf 'settings.json\nvendor/pkg\n' >"$T/ov3.list"
cpy() { bash -c "set -euo pipefail; . '$here/../arms/overlay-sha.sh'; overlay_copy '$T/ov' '$T/stage' '$T/ov3.list'; overlay_sha '$T/stage' '$T/ov3.list'"; }
h=$(cpy)
check "overlay: cópia repetida mantém o hash" test -n "$h" -a "$(cpy)" = "$h"
check "overlay: cópia repetida não aninha diretório" test ! -e "$T/stage/vendor/pkg/pkg"

# --- API-key mode in the local arms (s1/s4/s5): key from BENCH_API_KEY_FILE, workspace header, no plan OAuth
A="$here/../arms"
RPY=$(PATH=${PATH#"$T/bin:"} command -v python3) # the global PATH carries a fake python3
mkdir -p "$T/rb" && ln -s "$RPY" "$T/rb/python3"
mkdir -p "$T/ak"
printf 'sk-ant-fake\n' >"$T/ak/key"
: >"$T/ak/empty"
printf '{"claudeAiOauth":{"accessToken":"oauth-fake","expiresAt":99999999999999}}' >"$T/ak/cred.json"
# Fake binary: prints the auth env and, when present, $PI_CODING_AGENT_DIR/models.json (or $HOME/.pi/agent).
cat >"$T/ak/fake" <<'SH'
#!/usr/bin/env bash
env | grep -E '^(ANTHROPIC_|CLAUDE_CODE_OAUTH)' | sort
for f in "${PI_CODING_AGENT_DIR:-$HOME/.pi/agent}/models.json"; do [ -f "$f" ] && cat "$f"; done
exit 0
SH
chmod +x "$T/ak/fake"
printf '{"providers":{"anthropic":{"baseUrl":"keep","headers":{"x-a":"1"}},"other":{}}}\n' >"$T/ak/models.json"
arm() { # arm [VAR=value...]: runs it with the fake binaries and no inherited auth
  local a=$1
  shift
  env -u ANTHROPIC_API_KEY -u ANTHROPIC_OAUTH_TOKEN -u CLAUDE_CODE_OAUTH_TOKEN -u BENCH_API_KEY_FILE -u BENCH_ANTHROPIC_WORKSPACE_ID \
    PATH="$T/rb:$PATH" BENCH_CC_CREDENTIALS="$T/ak/cred.json" BENCH_CC_BIN="$T/ak/fake" BENCH_CC_VANILLA_DIR="$T/ak/cc" \
    BENCH_PI_BIN="$T/ak/fake" BENCH_PI_VANILLA_DIR="$T/ak/pv" BENCH_STAGE="$T/ak/stage" BENCH_REAL_HOME="$T/ak/rh" \
    "$@" bash "$A/$a" 2>&1
}
cp "$T/ak/models.json" "$T/ak/pv-models.json"
mkdir -p "$T/ak/pv" && cp "$T/ak/models.json" "$T/ak/pv/models.json"
WS=wrkspc_fake
out=$(arm claude-vanilla BENCH_API_KEY_FILE="$T/ak/key" BENCH_ANTHROPIC_WORKSPACE_ID=$WS CLAUDE_CODE_OAUTH_TOKEN=leak)
check "api/cc: chave de API e cabeçalho do workspace" bash -c "grep -qx 'ANTHROPIC_API_KEY=sk-ant-fake' <<<'$out' && grep -qx 'ANTHROPIC_CUSTOM_HEADERS=anthropic-workspace-id: $WS' <<<'$out'"
check "api/cc: sem OAuth" bash -c "! grep -q OAUTH <<<'$out'"
out=$(arm pi-vanilla BENCH_API_KEY_FILE="$T/ak/key" BENCH_ANTHROPIC_WORKSPACE_ID=$WS ANTHROPIC_OAUTH_TOKEN=leak)
check "api/pi-vanilla: chave de API, sem OAuth" bash -c "grep -qx 'ANTHROPIC_API_KEY=sk-ant-fake' <<<'$out' && ! grep -q OAUTH <<<'$out'"
check "api/pi-vanilla: models.json ganha o cabeçalho e preserva o resto" "$RPY" -c "
import json; a=json.load(open('$T/ak/pv/models.json'))['providers']
assert a['anthropic']['headers']=={'x-a':'1','anthropic-workspace-id':'$WS'} and a['anthropic']['baseUrl']=='keep' and 'other' in a"
out=$(arm pi-vanilla BENCH_API_KEY_FILE="$T/ak/key")
check "api/pi-vanilla: sem workspace não é erro" bash -c "grep -qx 'ANTHROPIC_API_KEY=sk-ant-fake' <<<'$out'"
for a in claude-vanilla pi-vanilla; do
  out=$(arm $a)
  check "sem chave/$a: segue no OAuth do plano" bash -c "grep -q 'OAUTH.*=oauth-fake' <<<'$out' && ! grep -q ANTHROPIC_API_KEY <<<'$out'"
  check "chave vazia/$a: falha com mensagem" bash -c "! o=\$(env BENCH_API_KEY_FILE='$T/ak/empty' bash -c \"BENCH_CC_BIN='$T/ak/fake' BENCH_PI_BIN='$T/ak/fake' BENCH_STAGE='$T/ak/stage' BENCH_CC_VANILLA_DIR='$T/ak/cc' BENCH_PI_VANILLA_DIR='$T/ak/pv' BENCH_REAL_HOME='$T/ak/rh' bash '$A/$a'\" 2>&1) && grep -q 'bench: BENCH_API_KEY_FILE' <<<\"\$o\""
done
check "overlay: models.json do stage não entra no hash" bash -c "! grep -qx 'models.json' '$A/overlay-nycode.list'"

# Parallel runs share one stage: verify atomicity deterministically via a mid-write barrier (T09R0-5).
mkdir -p "$T/race_hook"
cat >"$T/race_hook/sitecustomize.py" <<'PY'
import builtins
import os
import pathlib
import time

hook_dir = os.environ.get("BENCH_ATOMIC_HOOK_DIR")
if hook_dir:
    hd = pathlib.Path(hook_dir)
    real_open = builtins.open
    real_replace = os.replace

    class _PausedWriter:
        def __init__(self, f):
            self._f = f
            self._paused = False

        def write(self, s):
            n = self._f.write(s)
            self._f.flush()
            if not self._paused:
                self._paused = True
                (hd / "mid_write").write_text("1")
                deadline = time.monotonic() + 10.0
                while not (hd / "release").exists():
                    if time.monotonic() > deadline:
                        raise TimeoutError("barrier release timed out")
                    time.sleep(0.01)
            return n

        def __getattr__(self, name):
            return getattr(self._f, name)

        def __enter__(self):
            self._f.__enter__()
            return self

        def __exit__(self, *args):
            return self._f.__exit__(*args)

    def _hook_open(file, mode="r", *args, **kwargs):
        f = real_open(file, mode, *args, **kwargs)
        if "w" in mode and not str(file).startswith(hook_dir):
            return _PausedWriter(f)
        return f

    def _hook_replace(src, dst, *args, **kwargs):
        (hd / "replaced").write_text(f"{src}\n{dst}\n")
        return real_replace(src, dst, *args, **kwargs)

    builtins.open = _hook_open
    os.replace = _hook_replace
PY
# shellcheck disable=SC2329 # invoked through check
check_atomic_writer() {
  local mode=$1 dir=$T/race-$1 m=$T/race-$1/models.json hd=$T/race-$1/hook wpid mid_ok=0 tries=0
  rm -rf "$dir" && mkdir -p "$hd"
  printf '{"providers":{"anthropic":{"baseUrl":"keep"}}}' >"$m"
  if [ "$mode" = prod ]; then
    PYTHONPATH="$T/race_hook" BENCH_ATOMIC_HOOK_DIR="$hd" PATH="$T/rb:$PATH" BENCH_ANTHROPIC_WORKSPACE_ID=ws1 \
      bash -c ". '$A/oauth-token.sh'; bench_pi_workspace_header '$m'" &
  else
    PYTHONPATH="$T/race_hook" BENCH_ATOMIC_HOOK_DIR="$hd" "$RPY" -c "
import json, sys
p = sys.argv[1]
d = json.load(open(p))
d['providers']['anthropic']['headers'] = {'anthropic-workspace-id': 'ws1'}
with open(p, 'w') as f:
    json.dump(d, f, indent=2)
" "$m" &
  fi
  wpid=$!
  while [ ! -e "$hd/mid_write" ] && [ "$tries" -lt 200 ]; do
    sleep 0.01
    tries=$((tries + 1))
  done
  if [ ! -e "$hd/mid_write" ]; then
    : >"$hd/release"
    wait "$wpid" 2>/dev/null || true
    return 1
  fi
  # Read the destination while the writer is paused right after its first flushed chunk.
  "$RPY" -c "import json,sys; d=json.load(open(sys.argv[1])); assert d['providers']['anthropic']['baseUrl']=='keep'" "$m" 2>/dev/null || mid_ok=1
  : >"$hd/release"
  wait "$wpid" || return 1
  [ "$mid_ok" -eq 0 ] || return 1
  [ -f "$hd/replaced" ] || return 1
  "$RPY" -c "
import json, pathlib, sys
m = pathlib.Path(sys.argv[1])
src, dst = pathlib.Path(sys.argv[2]).read_text().splitlines()
assert src != dst and dst == str(m)
d = json.loads(m.read_text())
assert d['providers']['anthropic']['baseUrl'] == 'keep'
assert d['providers']['anthropic']['headers']['anthropic-workspace-id'] == 'ws1'
assert not list(m.parent.glob('*.tmp'))
" "$m" "$hd/replaced"
}
# shellcheck disable=SC2329 # invoked through check
check_inplace_fails() { ! check_atomic_writer inplace; }
check "api/nycode: escrita in-place falha na barreira mid-write" check_inplace_fails
check "api/nycode: merge do cabeçalho é atômico sob leitura na barreira mid-write" check_atomic_writer prod

# --- s09-005: bench-nightly.sh and vanilla-retest.sh accept BENCH_API_KEY_FILE without BENCH_CC_CREDENTIALS
check "bench-nightly sem credenciais falha" bash -c "! env -u BENCH_CC_CREDENTIALS -u BENCH_API_KEY_FILE bash '$here/bench-nightly.sh' >/dev/null 2>&1"
reset
BENCH_STATE="$T/state-nightly" BENCH_API_KEY_FILE=/dev/null bash -c "unset BENCH_CC_CREDENTIALS; bash '$here/bench-nightly.sh'" >/dev/null 2>&1
check "bench-nightly: modo API dispensa BENCH_CC_CREDENTIALS" grep -q ':: bench/run.py run --arm nycode --tier full ' "$T/calls"
check "bench-nightly: sem tag de release não checa deriva" bash -c "! grep -q ' gate ' '$T/calls'"

# --- drift guard: the nightly round is gated against the baseline of the last release tag
git -C "$T/origin.git" tag v0.0.1 main
reset
BENCH_STATE="$T/state-drift" bash "$here/bench-nightly.sh" >/dev/null 2>&1
check "deriva: gate contra a baseline da última tag" grep -q ":: bench/run.py gate --base $T/state-drift/anchor/v0.0.1/docs/bench/baseline-main --cand $T/state-drift/nightly/" "$T/calls"
drc=0
STUB_GATE_RC=1 BENCH_STATE="$T/state-drift" bash "$here/bench-nightly.sh" >/dev/null 2>&1 || drc=$?
check "deriva: FAIL contra a âncora sai com 6" test "$drc" = 6
drc=0
STUB_GATE_RC=4 BENCH_STATE="$T/state-drift" bash "$here/bench-nightly.sh" >/dev/null 2>&1 || drc=$?
check "deriva: gate não comparável não vira alerta" test "$drc" = 0

check "vanilla-retest sem credenciais falha" bash -c "! env -u BENCH_CC_CREDENTIALS -u BENCH_API_KEY_FILE bash '$here/vanilla-retest.sh' --budget-usd 10 >/dev/null 2>&1"
reset
BENCH_STATE="$T/state-vanilla-api" BENCH_API_KEY_FILE=/dev/null bash -c "unset BENCH_CC_CREDENTIALS; bash '$here/vanilla-retest.sh' --budget-usd 10" >/dev/null 2>&1
check "vanilla-retest: modo API dispensa BENCH_CC_CREDENTIALS" test "$(grep -c -- '--tier vanilla ' "$T/calls")" = 2

# --- S09R1-010: micro.sh safely quotes binary path with spaces and model with shell metacharacters
mkdir -p "$T/micro space"
cat >"$T/micro space/arm bin" <<'SH'
#!/usr/bin/env bash
if [ "${1:-}" = "--version" ]; then
  echo "1.0.0"
  exit 0
fi
printf '%s\n' "$*" >"${MICRO_ARGS_LOG:?}"
echo "ok"
SH
chmod +x "$T/micro space/arm bin"
micro_model="m;touch $T/micro-injected"
micro_out=$(MICRO_ARGS_LOG="$T/micro-args.log" bash "$here/micro.sh" "$T/micro space/arm bin" --paid "$micro_model" 2>/dev/null || true)
check "micro: caminho com espaço e --paid produzem JSON" bash -c "jq -e '.startup.mean_s != null and .headless.mean_s != null' <<<'$micro_out' >/dev/null 2>&1"
check "micro: metacaractere em --paid não executa shell" test ! -e "$T/micro-injected"
check "micro: --paid chega intacto ao binário" grep -qx -- "-p --model $micro_model reply with ok" "$T/micro-args.log" 2>/dev/null

echo "falhas: $fails"
exit $((fails > 0))
