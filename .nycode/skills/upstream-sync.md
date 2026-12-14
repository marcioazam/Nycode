---
name: upstream-sync
description: "Sync Nycode with upstream earendil-works/pi, port an upstream change, or check upstream before designing a core change (packages/*). Use for sync branches and PRs, conflicts with the renamed image, seams and the lost-fix sweep."
---

# Upstream sync and upstream-first checks

Nycode is a renamed fork of `earendil-works/pi` (git remote `upstream`). The policy, the seams K1..K24 and K26 and the rename
pipeline are in `docs/migration/nycode-core/08-sincronizacao-upstream.md` (52 KB: open the section you need by its
heading, not the whole file). Every finished sync has a record in `docs/fork/syncs/`; the newest one lists the
decisions taken, the upstream tests adapted and the upstream defects already known. The PR body is
`docs/fork/sync-pr-template.md`.

## Before designing a core change

Look for the feature upstream first (the `upstream-scout` agent runs this check read-only on a cheap model and
returns only the hits). The MCP dual-era client was specified from scratch here although upstream `v1.8.0` already had
it (ADR-0032 replaced by ADR-0033). Upstream is `refs/remotes/upstream/main`, from the remote that step 1 of 08
section 6 adds. Count pending upstream work from the last synced upstream commit, named in the title of the newest
`docs/fork/syncs/` record, never from `origin/main`: the syncs reached `main` by squash, so `origin/main..$U` lists the
whole upstream history.

```bash
U=refs/remotes/upstream/main
S=$(head -1 "$(ls docs/fork/syncs/2*.md | tail -1)" | grep -oE '[0-9a-f]{12,40}')   # last synced upstream commit
git fetch upstream --tags --prune
git log --oneline $S..$U -- packages/<pkg>                        # upstream work not synced yet
git log --oneline -i --grep '<feature words>' $U                  # anywhere in upstream history
git grep -n '<symbol>' $U -- packages/                            # upstream code (pre-rename names: pi, @earendil-works)
```

- Upstream has it: prefer the next full sync (ADR-0033). Port only on the owner's request, textually faithful, in its
  own PR, so the next sync merges cleanly (syncs never cherry-pick).
- Upstream lacks it: build it where Nycode owns the code (a new file or a built-in extension directory, not an edit to
  an upstream file; 08 section 7).

## Sync

Follow 08 section 6 ("Procedimento de uma sincronização"): push U to the mirror branch `upstream/main` on origin
(absent on 2026-12-10; the push recreates it), build the renamed image with
`scripts/fork/image.sh --upstream <U> --prev <R_prev> --branch upstream-renamed/<U12>` (check
`R^1 == R_prev`, `R^2 == U`), then `git merge --no-ff` it into `sync/upstream-YYYY-MM-DD` cut from `origin/main`. Where
08 differs from `AGENTS.md`, `AGENTS.md` wins: stage resolved paths by name (never `git add -A`), never `--no-verify`,
and the structure limits cover upstream-derived files too (ADR-0035; the two split upstream modules of ADR-0039 keep
their old path as an import facade).

Before resolving a conflicted file, read what upstream itself changed in it: `git diff <R_prev>^2 <U> -- <path>`.
Resolve in this order:

1. Lockfiles: ours, then `npm install --package-lock-only --ignore-scripts` and
   `node scripts/package-artifacts/generate-coding-agent-install-lock.mjs`; commit with `NYCODE_ALLOW_LOCKFILE_CHANGE=1`.
2. `packages/ai/src/models.generated.ts`: theirs, then `npm run generate:models`.
3. `CHANGELOG.md`: git interleaves the sections. Rebuild each file as Nycode's `[Unreleased]`, Nycode's released
   sections (from `origin/main`), then upstream's sections (from the image), and check that no line was lost or added.
   Workspace and app `package.json`: Nycode's `@nycode/*` versions, upstream's new dependencies.
4. Seams marked `// nycode: K<n>`: keep the marked line. When Nycode split a file, apply the upstream hunks to the split
   modules and update `scripts/fork/seams.txt`; `bash scripts/ci/seams/check-seams.sh` must report every seam.
5. Files that exist only in the fork: ours. Everything else: theirs.

An upstream test that now meets a Nycode behavior keeps every assertion, gets a `// nycode:` comment and a row in the
record. A test that fails the same way on a clean checkout of the image is an upstream defect: record it, do not fix
the test.

After resolving:

- Lost-fix sweep: for every code file Nycode changed since the previous image (`<R_prev>..origin/main`), find its
  added lines in HEAD. A missing line is either replaced by upstream code (note where) or a lost fix (reapply it with a
  test that was red without it).
- Checks on the final head: `bash scripts/harness/repo/verify-all.sh full`, `bash scripts/ci/seams/check-seams.sh`,
  `python3 scripts/ci/lint/residuo/residuo.py`, `npm run test:mcp-conformance`. A sync changes product behavior, so
  `bench-pr` runs a round.
- Deliver through `git-delivery`: title `chore(sync): upstream <U12>`, body from the template, merge method `merge`
  (squash or rebase loses the common ancestor, 08 section 2.2), record `docs/fork/syncs/YYYY-MM-DD-<U12>.md` in the
  same PR. Merging waits for the owner.
