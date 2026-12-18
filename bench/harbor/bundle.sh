#!/usr/bin/env bash
# Builds the Nycode Harbor bundle (09 §2.2): the build of THIS checkout plus the owner layer of the arm stage, rooted
# at the fixed container bundle root (/opt/nycode-home), not the agent's HOME. Usage: HOME=<stage> bundle.sh [OUT];
# OUT defaults to /tmp/nycode-bundle.tgz. The checkout must already be built (arms/nycode does `npm ci` +
# `npm run build`).
# Never includes credentials: only the files of overlay-nycode.list are copied from the stage, and the result is asserted.
#   .nycode/agent/              owner layer (settings.json, AGENTS.md)
#   .local/lib/nycode/          packages/coding-agent runtime: package.json, dist/bundle, theme/assets/export-html,
#                               docs, examples, README, CHANGELOG, resources (contract, skills, ponytail, agents:
#                               what the npm package and the binary ship; tracked files only, so a checkout's
#                               untracked junk never enters). schemas/ is not read at runtime and stays out.
#   .local/lib/nycode/node_modules/{jiti,@silvia-odwyer/photon-node}
#                               the only runtime packages build-coding-agent-bundle.mjs leaves external
set -euo pipefail
here=$(dirname "$(readlink -f "$0")")
repo=${NYCODE_REPO:-$(cd "$here/../.." && pwd)}
OUT=${1:-/tmp/nycode-bundle.tgz}
pkg=$repo/packages/coding-agent
# shellcheck source=bench/arms/overlay-sha.sh
. "$here/../arms/overlay-sha.sh"

[ -f "$pkg/dist/bundle/cli.js" ] || {
  echo "bundle: $pkg/dist/bundle/cli.js missing; run 'npm run build' in $repo" >&2
  exit 1
}
[ -d "$HOME/.nycode/agent" ] || {
  echo "bundle: owner layer missing: $HOME/.nycode/agent (HOME must be the arm stage)" >&2
  exit 1
}
for m in jiti @silvia-odwyer/photon-node; do
  [ -d "$repo/node_modules/$m" ] || {
    echo "bundle: $repo/node_modules/$m missing; run 'npm ci --ignore-scripts'" >&2
    exit 1
  }
done

STAGE=$(mktemp -d)
# Written beside OUT and renamed at the end: suites of one round bundle into the same OUT at once, and an in-place
# rewrite let one run read the other's half-written tarball (2026-11-25).
TMP_OUT=$OUT.$$
trap 'rm -r "$STAGE"; rm -f "$TMP_OUT"' EXIT
lib=$STAGE/.local/lib/nycode
mkdir -p "$STAGE/.nycode/agent" "$lib/dist/modes/interactive" "$lib/dist/core" "$lib/node_modules/@silvia-odwyer"
overlay_copy "$HOME/.nycode/agent" "$STAGE/.nycode/agent" "$here/../arms/overlay-nycode.list"
cp -a "$pkg/package.json" "$pkg/README.md" "$pkg/CHANGELOG.md" "$pkg/docs" "$pkg/examples" "$lib/"
# examples/config holds credential-shaped templates (models.json, #224): docs, not runtime; the assert below refuses them.
[ ! -e "$lib/examples/config" ] || rm -r "$lib/examples/config"
# resources/ is read at runtime from next to package.json (getPackageDir); without it the prompt has no contract,
# no skill tool and a fallback ponytail. git ls-files keeps untracked files out; the excludes mirror
# resources/.npmignore (what npm leaves out of the package), and tar -p keeps the modes whatever the umask.
excludes=()
git -C "$pkg" rev-parse --is-inside-work-tree >/dev/null 2>&1 || {
  echo "bundle: $pkg is not a git checkout; resources/ ships its git-tracked files only" >&2
  exit 1
}
while IFS= read -r p || [ -n "$p" ]; do
  case $p in '' | '#'*) continue ;; esac
  # Mirrored: plain names and * or ? globs, with or without a trailing slash. A slash inside, a negation, an escape or
  # a character class would need gitignore semantics that a pathspec does not give.
  case ${p%/} in */* | '!'* | *\\* | *'['*)
    echo "bundle: resources/.npmignore pattern '$p' is not a plain name or a simple glob; teach bundle.sh to mirror it" >&2
    exit 1
    ;;
  esac
  if [ "${p%/}" != "$p" ]; then excludes+=(":(exclude,glob)resources/**/${p%/}/**"); else excludes+=(":(exclude,glob)resources/**/$p"); fi
done <"$pkg/resources/.npmignore"
git -C "$pkg" ls-files -z -- resources "${excludes[@]}" | tar -C "$pkg" --null -T - -cf - | tar -C "$lib" -xpf -
for f in resources/instructions/headless.md resources/skills/ponytail/SKILL.md; do
  [ -f "$lib/$f" ] || {
    echo "bundle: $f missing from the bundle (resources/ untracked in $pkg, or not a git checkout?)" >&2
    exit 1
  }
done
cp -a "$pkg/dist/bundle" "$lib/dist/bundle"
cp -a "$pkg/dist/modes/interactive/theme" "$pkg/dist/modes/interactive/assets" "$lib/dist/modes/interactive/"
cp -a "$pkg/dist/core/export-html" "$lib/dist/core/export-html"
cp -a "$repo/node_modules/jiti" "$lib/node_modules/jiti"
cp -a "$repo/node_modules/@silvia-odwyer/photon-node" "$lib/node_modules/@silvia-odwyer/photon-node"
tar --sort=name -czf "$TMP_OUT" -C "$STAGE" .nycode/agent .local/lib/nycode

# Assert: no credential-looking path inside, and the launcher is there.
list=$(tar -tzf "$TMP_OUT")
# Credential-shaped paths are refused everywhere; a sessions/ or __pycache__/ directory only outside examples/,
# which is tracked source (examples/extensions/sessions/ is example code, not session data).
bad=$(
  printf '%s\n' "$list" | grep -E '(^|/)(auth\.json|models\.json|mcp-auth\.json|trust\.json|credentials\.json|\.credentials\.json|secrets\.env|id_rsa|id_ed25519)[^/]*$|(^|/)\.ssh(/|$)|(^|/)\.env|\.bak' || true
  printf '%s\n' "$list" | grep -v '^\.local/lib/nycode/examples/' | grep -E '(^|/)(sessions|__pycache__)(/|$)' || true
)
if [ -n "$bad" ]; then
  echo "BUNDLE ASSERT FAILED: forbidden paths inside $OUT:" >&2
  printf '%s\n' "$bad" | head -20 >&2
  exit 1
fi
# A here-string, not a pipe: grep -q stops at the match and, under pipefail, the writer's SIGPIPE failed the check.
grep -qx '\.local/lib/nycode/dist/bundle/cli\.js' <<<"$list" || {
  echo "BUNDLE ASSERT FAILED: dist/bundle/cli.js not in $OUT" >&2
  exit 1
}
mv -f "$TMP_OUT" "$OUT"
echo "bundle ok: $OUT $(du -h "$OUT" | cut -f1), $(printf '%s\n' "$list" | wc -l) entries; no forbidden paths"
