# JSON-Schema-Test-Suite (subset)

From <https://github.com/json-schema-org/JSON-Schema-Test-Suite> at commit
`245a45abc90190c0bff04d97e6d2b541b4bb9f12` (2026-11-03), the head of its `legacy` branch, unmodified, under its MIT
license (`LICENSE`). It is the last commit with this layout: `main` has since moved to a unified one
(`validation/tests/`, with per-test-case `compatibility` and `externalSchemas`), which `test/suite.ts` does not read.

Only what the drafts this package supports use:

- `tests/draft2020-12/` and `tests/draft7/`, complete (core, `optional/`, `optional/format/`);
- `remotes/`: the documents those tests reference (served as `http://localhost:1234/...` in the tests).
