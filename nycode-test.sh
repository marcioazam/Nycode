#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Check for --no-env flag
NO_ENV=false
ARGS=()
for arg in "$@"; do
  if [[ "$arg" == "--no-env" ]]; then
    NO_ENV=true
  else
    ARGS+=("$arg")
  fi
done

if [[ "$NO_ENV" == "true" ]]; then
  # Same names as nycode-test.ps1; the list is the source of truth (see nycode-no-env.keys).
  keys_file="$SCRIPT_DIR/nycode-no-env.keys"
  if [[ ! -f "$keys_file" ]]; then
    printf 'Missing no-env key list: %s\n' "$keys_file" >&2
    exit 1
  fi
  while IFS= read -r name || [[ -n "$name" ]]; do
    case "$name" in
    "" | \#*) continue ;;
    esac
    if [[ ! "$name" =~ ^[A-Z][A-Z0-9_]*$ ]]; then
      printf 'Invalid no-env key: %s\n' "$name" >&2
      exit 1
    fi
    unset "$name"
  done <"$keys_file"
  echo "Running without API keys..."
fi

# --import takes a module specifier, so pass the resolver as a file URL (raw paths break on #, ?, %).
RESOLVER_URL="$(node -p 'require("node:url").pathToFileURL(process.argv[1]).href' "$SCRIPT_DIR/packages/coding-agent/src/experimental/source-resolver.ts")"
node --import "$RESOLVER_URL" "$SCRIPT_DIR/packages/coding-agent/src/cli.ts" ${ARGS[@]+"${ARGS[@]}"}
