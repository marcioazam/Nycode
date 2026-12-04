#!/usr/bin/env bash
# Local poster of the required `bench-pr` commit status (L1: no self-hosted runner).
# usage: bench-pr.sh --poll | --pr N
# Runs the Nycode PR tier in a throwaway worktree of the PR head, gates it against the main baseline and posts
# pending -> success|failure|error through `bench/run.py post-status`. Fail closed: anything unverifiable is `error`.
set -euo pipefail

# Public repo: no owner literal in the source; the env file names it (RUNBOOK).
REPO=${BENCH_REPO:?set BENCH_REPO=owner/name (~/.config/nycode/bench.env)}
URL=${BENCH_REPO_URL:-https://github.com/$REPO.git}
STATE=${BENCH_STATE:-$HOME/.local/state/bench}
MODEL=${BENCH_MODEL:-claude-sonnet-5-5}
BUDGET=${BENCH_PR_BUDGET:-12}
EXT_BUDGET=${BENCH_PR_EXT_BUDGET:-6}
PUBLISH=${BENCH_PR_PUBLISH:-1}
HEAD_WAIT_S=${BENCH_PR_HEAD_WAIT_S:-60}
HEAD_POLL_S=${BENCH_PR_HEAD_POLL_S:-1}
DATA_SUBJECT="docs(bench): bench-pr data"
NEXT_SHA=
PUBLISHED=()
GIT_NAME=${BENCH_GIT_NAME:-nycode-bench}
GIT_EMAIL=${BENCH_GIT_EMAIL:-nycode-bench@users.noreply.github.com}

mode=${1:-}
pr_arg=${2:-}
case "$mode" in
--poll) ;;
--pr) [[ $pr_arg =~ ^[0-9]+$ ]] || {
  echo "bench-pr: --pr needs a number" >&2
  exit 2
} ;;
*)
  echo "usage: bench-pr.sh --poll | --pr N" >&2
  exit 2
  ;;
esac

# API-key mode (BENCH_API_KEY_FILE, + BENCH_ANTHROPIC_WORKSPACE_ID): run.py preflights the key; no OAuth file needed.
if [[ -z ${BENCH_API_KEY_FILE:-} && -z ${BENCH_CC_CREDENTIALS:-} ]]; then
  echo "bench-pr: set BENCH_API_KEY_FILE (API-key mode) or BENCH_CC_CREDENTIALS (path of the Claude credentials file); see docs/bench/RUNBOOK.md" >&2
  exit 2
fi

mkdir -p "$STATE/wt" "$STATE/runs"
exec 9>"$STATE/lock"
if ! flock -n 9; then
  echo "bench-pr: another bench run is in progress (lock $STATE/lock); skipping"
  exit 0
fi

sync_repo() {
  if [[ ! -d $STATE/repo ]]; then git clone --quiet --bare "$URL" "$STATE/repo"; fi
  git -C "$STATE/repo" fetch --quiet --prune origin '+refs/heads/main:refs/heads/main'
}

baseline_dir() {
  if [[ -n ${BENCH_BASELINE_MAIN:-} ]]; then
    echo "$BENCH_BASELINE_MAIN"
    return
  fi
  local d=$STATE/base-main
  rm -rf "$d"
  mkdir -p "$d"
  git -C "$STATE/repo" archive --format=tar main -- docs/bench/baseline-main 2>/dev/null | tar -x -C "$d" || true
  echo "$d/docs/bench/baseline-main"
}

# After a PASS (RUNBOOK "Publicação na PR"): commit the round file, the per-task base and the README blocks to the
# PR branch, so the merge carries them. The head of the data commit gets the same verdict without a new round (its
# diff is checked to touch only the published paths); a head that is already a data commit never publishes again.
# Publishes only when the PR already contains current main and keeps the base the gate used (else skip, exit 0).
# Token scope: RUNBOOK "Publicação na PR". $1 pr number, $2 head sha, $3 worktree, $4 round dir;
# sets NEXT_SHA to the pushed head and PUBLISHED to the committed paths.
publish_data() {
  local n=$1 sha=$2 wt=$3 out=$4 branch paths
  [[ $PUBLISH == 1 ]] || return 0
  [[ $(git -C "$wt" log -1 --format=%s) != "$DATA_SUBJECT"* ]] || return 0
  branch=$(gh pr view "$n" --repo "$REPO" --json headRefName -q .headRefName) || return 1
  if [[ $branch == main ]]; then
    echo "bench-pr: PR #$n: refusing to publish to the default branch" >&2
    return 1
  fi
  git -C "$STATE/repo" fetch --quiet origin '+refs/heads/main:refs/heads/main' || return 1
  if ! git -C "$STATE/repo" merge-base --is-ancestor main "$sha" ||
    ! git -C "$STATE/repo" diff --quiet main "$sha" -- docs/bench/baseline-main; then
    echo "bench-pr: PR #$n: data not published (branch lacks current main or changes the base); update the branch" >&2
    return 0
  fi
  paths=$(cd "$wt" && python3 -m bench.cli publish --cand "$out" --pr "$n" --sha "$sha") || return 1
  mapfile -t PUBLISHED <<<"$paths"
  git -C "$wt" add -- "${PUBLISHED[@]}" || return 1
  GIT_TERMINAL_PROMPT=0 git -C "$wt" -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit --quiet \
    -m "$DATA_SUBJECT for #$n (${sha:0:12})" || return 1
  GIT_TERMINAL_PROMPT=0 git -C "$wt" push --quiet origin "HEAD:refs/heads/$branch" || return 1
  NEXT_SHA=$(git -C "$wt" rev-parse HEAD)
}

# After pushing the data commit, wait until GitHub updates the PR headRefOid before calling post-status.
wait_pr_head() {
  local n=$1 want=$2 got="" delay=$HEAD_POLL_S deadline=$((SECONDS + HEAD_WAIT_S))
  while true; do
    got=$(gh pr view "$n" --repo "$REPO" --json headRefOid -q .headRefOid 2>/dev/null) || got=""
    [[ $got == "$want" ]] && return 0
    ((SECONDS >= deadline)) && break
    sleep "$delay"
    if [[ $delay =~ ^[0-9]+$ ]] && ((delay < 5)); then
      delay=$((delay * 2))
      ((delay > 5)) && delay=5
    fi
  done
  echo "bench-pr: PR #$n: timed out waiting for head ${want:0:12} (got ${got:0:12})" >&2
  return 1
}

# $1 pr number, $2 head sha
run_pr() {
  local n=$1 sha=$2 wt=$STATE/wt/$2 out=$STATE/runs/$2 base rc=0 state desc cached=0 adaptive_done=0
  git -C "$STATE/repo" fetch --quiet origin "$sha"
  git -C "$STATE/repo" worktree add --quiet --detach "$wt" "$sha"
  post() { (cd "$wt" && python3 bench/run.py post-status --pr "$n" --sha "${3:-$sha}" --state "$1" --description "$2"); }
  cleanup() { git -C "$STATE/repo" worktree remove --force "$wt" || true; }

  # Declared policy (owner, 2026-11-17; D-21): the benchmark runs only for PRs that change the product's functional behavior.
  # Anything the classifier cannot read counts as functional (fail closed).
  mkdir -p "$out"
  verdict=$(cd "$wt" && python3 bench/run.py affects --base main --head "$sha" 2>/dev/null) || verdict=functional
  if [[ $(head -n1 <<<"$verdict") == non-functional ]]; then
    {
      echo "## bench-pr: N/A"
      echo
      echo "Sem mudança funcional no produto: o benchmark não rodou (política do dono, 2026-11-17). Arquivos:"
      echo
      echo '```'
      tail -n +2 <<<"$verdict"
      echo '```'
    } >"$out/na.md"
    post success "não funcional, sem rodada" || {
      cleanup
      return 1
    }
    gh pr comment "$n" --repo "$REPO" --body-file "$out/na.md" >/dev/null || true
    cleanup
    return 0
  fi

  post pending "bench-pr em execução" || {
    cleanup
    return 1
  }
  base=$(baseline_dir)
  if [[ -z $(ls -A "$base" 2>/dev/null) ]]; then
    post error "baseline main ausente" || true
    cleanup
    return 0
  fi

  rm -rf "$out"
  mkdir -p "$out"
  # Impact selection (RUNBOOK "Seleção por impacto"): builds the arm, keys every task by what it measures, prefills
  # the runs it may reuse (base or local cache) or, when the same evidence was already gated, reposts that verdict.
  (cd "$wt" && python3 -m bench.cli select --model "$MODEL" --base "$base" --out "$out") >"$out/select.log" || rc=$?
  if [[ $rc -ge 20 ]]; then
    # Cached verdict: only 20..25 with a verdict.json that agrees; any other exit (a crash, a signal) is an error.
    local cv=""
    [[ $rc -le 25 && -f $out/verdict.json ]] && cv=$(jq -r '.verdict // empty' "$out/verdict.json" 2>/dev/null)
    case $cv in
    PASS) cv=0 ;;
    FAIL) cv=1 ;;
    INCONCLUSIVE) cv=3 ;;
    NOT_COMPARABLE) cv=4 ;;
    NOT_VERIFIED) cv=5 ;;
    *) cv=-1 ;;
    esac
    if [[ $cv -lt 0 || $((rc - 20)) -ne $cv ]]; then
      post error "seleção falhou (exit $rc)" || true
      cleanup
      return 0
    fi
    rc=$cv cached=1
  elif [[ $rc -ne 0 ]]; then
    post error "seleção falhou (exit $rc)" || true
    cleanup
    return 0
  else
    # Adaptive bench-pr (opt-in, ADR-0034): the selection rings under the e-process decide first; exit 10 hands the
    # round to today's flow below, which resumes from the look-1 runs the core ring already measured.
    if [[ ${BENCH_PR_ADAPTIVE:-0} == 1 ]]; then
      (cd "$wt" && python3 -m bench.cli pr-adaptive --main main --head "$sha" --base "$base" --out "$out" --model "$MODEL" --budget-usd "$BUDGET") >"$out/summary.md" || rc=$?
      local av=""
      [[ -f $out/verdict.json ]] && av=$(jq -r 'select(.adaptive == true) | .verdict // empty' "$out/verdict.json" 2>/dev/null)
      case "$rc:$av" in
      10:) rc=0 ;;
      0:PASS | 1:FAIL | 4:NOT_COMPARABLE | 5:NOT_VERIFIED)
        (cd "$wt" && python3 -m bench.cli cache-store --out "$out") >&2 || true
        adaptive_done=1
        ;;
      *)
        post error "bench-pr adaptativo falhou (exit $rc)" || true
        cleanup
        return 0
        ;;
      esac
    fi
  fi
  if [[ $cached == 0 && $adaptive_done == 0 ]]; then
    (cd "$wt" && python3 bench/run.py run --arm nycode --tier pr --model "$MODEL" --budget-usd "$BUDGET" --out "$out" --resume) || rc=$?
    if [[ $rc -ne 0 && $rc -ne 5 ]]; then
      post error "run falhou (exit $rc)" || true
      cleanup
      return 0
    fi

    rc=0
    # Sequential gate (RUNBOOK "Gate sequencial"): the run above is look 1. When look 1 does not decide, the gate calls
    # this command to complete the reps of look 2 and, if still in doubt, +3 on the discordant tasks; each call runs only
    # the tasks and reps the gate names in BENCH_EXTEND_* (cached runs with the same key first).
    ext="python3 bench/run.py run --extension --arm nycode --tier pr --model '$MODEL' --budget-usd '$EXT_BUDGET' >&2"
    (cd "$wt" && python3 bench/run.py gate --base "$base" --cand "$out" --extend-with-cmd "$ext") >"$out/summary.md" || rc=$?
    # Every valid run is kept for a later round with the same key (new head, NOT_VERIFIED); a final verdict too.
    (cd "$wt" && python3 -m bench.cli cache-store --out "$out") >&2 || true
  fi
  case $rc in
  0) state=success desc=PASS ;;
  1) state=failure desc=FAIL ;;
  3) state=failure desc="INCONCLUSIVE após extensão" ;;
  4) state=error desc="NOT_COMPARABLE: re-rodar baseline main" ;;
  5) state=error desc="NOT_VERIFIED: orçamento esgotado" ;;
  *) state=error desc="gate exit $rc" ;;
  esac
  if [[ -f $out/verdict.json ]]; then
    desc="$desc $(jq -r '"n=\(.n) olhar=\(.look // "-")"' "$out/verdict.json" 2>/dev/null || true)"
  fi
  post "$state" "$desc" || true
  # The full summary goes on the PR once; a reposted verdict was already commented on an earlier head.
  if [[ $cached == 0 && -s $out/summary.md ]]; then
    gh pr comment "$n" --repo "$REPO" --body-file "$out/summary.md" >/dev/null || true
  fi
  if [[ $state == success && $cached == 0 ]]; then
    publish_data "$n" "$sha" "$wt" "$out" || echo "bench-pr: PR #$n: data commit not pushed" >&2
    if [[ -n $NEXT_SHA ]]; then
      # The data commit changes no input of the run keys: same verdict for the new head, no new round, only if the
      # commit touched nothing but the published paths.
      echo "bench-pr: PR #$n data commit @ ${NEXT_SHA:0:12}"
      if ! wait_pr_head "$n" "$NEXT_SHA"; then
        cleanup
        return 1
      fi
      if [[ -z $(LC_ALL=C comm -23 <(git -C "$STATE/repo" diff --name-only "$sha" "$NEXT_SHA" | LC_ALL=C sort) <(printf '%s\n' "${PUBLISHED[@]}" | LC_ALL=C sort)) ]]; then
        post "$state" "$desc" "$NEXT_SHA" || true
      else
        post error "commit de dados toca outros caminhos" "$NEXT_SHA" || true
      fi
    fi
  fi
  cleanup
}

owner=$(gh api "repos/$REPO" -q .owner.login)
sync_repo

if [[ $mode == --pr ]]; then
  prs=$(gh pr view "$pr_arg" --repo "$REPO" --json number,headRefOid,author,isCrossRepository | jq -c '[.]')
else
  prs=$(gh pr list --repo "$REPO" --state open --json number,headRefOid,author,isCrossRepository)
fi

failed=0
while read -r n sha; do
  [[ -n $n ]] || continue
  if [[ $mode == --poll ]]; then
    last=$(gh api "repos/$REPO/commits/$sha/statuses" -q '[.[] | select(.context=="bench-pr")][0] | "\(.state // "") \(.description // "")"')
    # NOT_COMPARABLE and NOT_VERIFIED spent a round and need a person (new baseline, infra): retrying them every
    # poll would spend the budget again each time. Rerun by hand with --pr N. Other errors spent nothing and retry.
    case $last in success* | failure* | "error NOT_"*) continue ;; esac
    # The list was read before earlier PRs of this pass ran: a PR closed meanwhile must not spend quota.
    [[ $(gh pr view "$n" --repo "$REPO" --json state -q .state) == OPEN ]] || continue
  fi
  echo "bench-pr: PR #$n @ ${sha:0:12}"
  NEXT_SHA=
  PUBLISHED=()
  run_pr "$n" "$sha" || {
    echo "bench-pr: PR #$n failed to run" >&2
    failed=1
  }
done < <(jq -r --arg o "$owner" '.[] | select(.isCrossRepository == false and .author.login == $o) | "\(.number) \(.headRefOid)"' <<<"$prs")
exit "$failed"
