#!/usr/bin/env bash
# Pre-commit gates, run by .husky/pre-commit. Kept in a file (not a heredoc on stdin) so a
# child that reads stdin cannot swallow the rest of the hook.
set -eu -o pipefail
cd "$(git rev-parse --show-toplevel)"

# Staged paths captured before formatting. NUL-separated so names with spaces survive.
staged=()
while IFS= read -r -d '' file; do
  staged+=("$file")
done < <(git diff --cached --name-only -z)

acmr=()
while IFS= read -r -d '' file; do
  acmr+=("$file")
done < <(git diff --cached --name-only --diff-filter=ACMR -z)

if ! node scripts/checks/check-lockfile-commit.mjs; then
  exit 1
fi

# Leak scan of the staged files (added, copied, modified, renamed).
if ((${#acmr[@]} > 0)); then
  echo "Scanning staged files for leaks..."
  if ! printf '%s\0' "${acmr[@]}" | xargs -0 bash scripts/check-leaks.sh --staged; then
    echo "Leak scan failed." >&2
    exit 1
  fi
fi

# Run the check script (formatting, linting, and type checking)
echo "Running formatting, linting, and type checking..."
if ! npm run check; then
  echo "Checks failed. Please fix the errors before committing." >&2
  exit 1
fi

need_browser=0
if ((${#staged[@]} > 0)); then
  for file in "${staged[@]}"; do
    case "$file" in
    packages/ai/* | package.json | package-lock.json)
      need_browser=1
      ;;
    esac
  done
fi

if [[ "$need_browser" -eq 1 ]]; then
  echo "Running browser smoke check..."
  if ! npm run check:browser-smoke; then
    echo "Browser smoke check failed." >&2
    exit 1
  fi
fi

# Restage files that were previously staged and may have been modified by formatting.
if ((${#staged[@]} > 0)); then
  for file in "${staged[@]}"; do
    if [[ -f "$file" ]]; then
      git add -- "$file"
    fi
  done
fi

echo "All pre-commit checks passed."
