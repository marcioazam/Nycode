# shellcheck shell=bash
# Sourced by the arms. Two auth modes:
# - API-key mode (BENCH_API_KEY_FILE set): bench_api_key prints the key from that file and
#   bench_pi_workspace_header adds BENCH_ANTHROPIC_WORKSPACE_ID to a pi models.json; the arm never touches
#   the plan's OAuth. Both modes: bench_pi_base_url points the pi models.json at the record/replay proxy.
# - Plan mode: bench_oauth_token prints the Claude OAuth access token read at run time from
#   BENCH_CC_CREDENTIALS (default ~/.claude/.credentials.json). Nothing is copied. Inside the <30 min window it
#   makes Claude Code refresh the token (one `claude -p` call per attempt) and waits; it refuses after
#   BENCH_OAUTH_WAIT_S seconds (default 2400) or 40 attempts, so a benchmark batch does not die mid-run.
bench_oauth_token() {
  # Claude Code refreshes only near expiry, so a call inside the window refreshes the file. Parallel trials share
  # the credentials file: a lock serializes the refresh calls. Model: BENCH_OAUTH_REFRESH_MODEL.
  local deadline=$(($(date +%s) + ${BENCH_OAUTH_WAIT_S:-2400})) lock="${TMPDIR:-/tmp}/bench-oauth-refresh.lock"
  for _ in $(seq 1 40); do
    _bench_oauth_token_once 2>/dev/null && return 0
    echo "bench: OAuth token expires in <30 min; waiting for Claude Code to refresh it" >&2
    [ "$(date +%s)" -lt "$deadline" ] || break
    (cd /tmp && flock "$lock" timeout 120 claude -p --model "${BENCH_OAUTH_REFRESH_MODEL:-claude-haiku-5-5}" \
      "Reply with: ok" >/dev/null 2>&1)
    sleep 60
  done
  _bench_oauth_token_once
}
_bench_oauth_token_once() {
  BENCH_CC_CREDENTIALS="${BENCH_CC_CREDENTIALS:-$HOME/.claude/.credentials.json}" python3 - <<'PY'
import json, os, sys, time
o = json.load(open(os.environ["BENCH_CC_CREDENTIALS"]))["claudeAiOauth"]
if o["expiresAt"] / 1000 - time.time() < 1800:
    sys.exit("bench: OAuth token expires in <30 min; open Claude Code with that account to refresh it")
print(o["accessToken"])
PY
}

# Prints the API key held in $BENCH_API_KEY_FILE; refuses an unreadable or empty file.
bench_api_key() {
  local key
  key=$(tr -d '[:space:]' <"$BENCH_API_KEY_FILE" 2>/dev/null) || key=
  [ -n "$key" ] || {
    echo "bench: BENCH_API_KEY_FILE is unreadable or empty" >&2
    return 1
  }
  printf '%s\n' "$key"
}

# Merges $BENCH_ANTHROPIC_WORKSPACE_ID into providers.anthropic.headers of the pi models.json $1,
# keeping the rest of the file. No-op without a workspace id.
bench_pi_workspace_header() {
  [ -n "${BENCH_ANTHROPIC_WORKSPACE_ID:-}" ] || return 0
  mkdir -p "$(dirname "$1")"
  python3 - "$1" <<'PY'
import json, os, sys
p = sys.argv[1]
ws = os.environ["BENCH_ANTHROPIC_WORKSPACE_ID"]
d = json.load(open(p)) if os.path.exists(p) else {}
h = d.setdefault("providers", {}).setdefault("anthropic", {}).setdefault("headers", {})
if h.get("anthropic-workspace-id") != ws:
    # Parallel runs share the stage: write a temp file and rename, so no reader sees a half-written file.
    h["anthropic-workspace-id"] = ws
    t = f"{p}.{os.getpid()}.tmp"
    with open(t, "w") as f:
        json.dump(d, f, indent=2)
    os.replace(t, p)
PY
}

# Sets providers.anthropic.baseUrl of the pi models.json $1 to $BENCH_API_BASE_URL (the record/replay proxy,
# bench/select/proxy.py), or removes it when unset: the stage outlives a round, so a stale proxy URL must not stay.
bench_pi_base_url() {
  [ -n "${BENCH_API_BASE_URL:-}" ] || [ -f "$1" ] || return 0
  mkdir -p "$(dirname "$1")"
  python3 - "$1" <<'PY'
import json, os, sys
p = sys.argv[1]
url = os.environ.get("BENCH_API_BASE_URL", "")
d = json.load(open(p)) if os.path.exists(p) else {}
a = d.setdefault("providers", {}).setdefault("anthropic", {})
if a.get("baseUrl", "") != url:
    if url:
        a["baseUrl"] = url
    else:
        a.pop("baseUrl", None)
    t = f"{p}.{os.getpid()}.tmp"
    with open(t, "w") as f:
        json.dump(d, f, indent=2)
    os.replace(t, p)
PY
}
