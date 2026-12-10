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

# Snapshot files with unstaged changes so checks cannot silently stage them.
partial=()
partial_hash=()
if ((${#acmr[@]} > 0)); then
  for file in "${acmr[@]}"; do
    if [[ -f "$file" ]]; then
      rc=0
      git --literal-pathspecs diff --quiet -- "$file" || rc=$?
      if ((rc == 1)); then
        partial+=("$file")
        partial_hash+=("$(git hash-object --no-filters -- "$file")")
      elif ((rc != 0)); then
        exit "$rc"
      fi
    fi
  done
fi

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

# p2 has its own check (own biome.json, TypeScript 5.9; apps/ is outside the root Biome and tsc configs).
# apps/ exists only in nycode-private.
need_p2=0
need_browser=0
if ((${#staged[@]} > 0)); then
  for file in "${staged[@]}"; do
    case "$file" in
    apps/p2/* | packages/* | package.json | package-lock.json | tsconfig.json | tsconfig.base.json)
      need_p2=1
      ;;
    esac
    case "$file" in
    packages/ai/* | package.json | package-lock.json)
      need_browser=1
      ;;
    esac
  done
fi

if [[ "$need_p2" -eq 1 && -d apps/p2 ]]; then
  echo "Checking apps/p2..."
  if ! npm --prefix apps/p2 run check; then
    echo "apps/p2 checks failed." >&2
    exit 1
  fi
fi

if [[ "$need_browser" -eq 1 ]]; then
  echo "Running browser smoke check..."
  if ! npm run check:browser-smoke; then
    echo "Browser smoke check failed." >&2
    exit 1
  fi
fi

# Abort before restaging if checks rewrote a partially staged file.
if ((${#partial[@]} > 0)); then
  for i in "${!partial[@]}"; do
    file="${partial[i]}"
    if [[ ! -f "$file" ]] || [[ "$(git hash-object --no-filters -- "$file")" != "${partial_hash[i]}" ]]; then
      echo "pre-commit: checks rewrote $file, which has unstaged changes; review it, stage it and commit again" >&2
      exit 1
    fi
  done
fi

# Restage fully staged ACMR files that checks may have reformatted, skipping partials and deletions.
if ((${#acmr[@]} > 0)); then
  for file in "${acmr[@]}"; do
    is_partial=0
    if ((${#partial[@]} > 0)); then
      for p in "${partial[@]}"; do
        if [[ "$p" == "$file" ]]; then
          is_partial=1
          break
        fi
      done
    fi
    if ((is_partial == 0)) && [[ -f "$file" ]]; then
      # Literal: a glob pathspec such as a[1].txt would also stage the unstaged edits of a1.txt.
      git --literal-pathspecs add -- "$file"
    fi
  done
fi

echo "All pre-commit checks passed."
