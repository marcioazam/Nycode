# JSON-Schema-Test-Suite (subset)

From <https://github.com/json-schema-org/JSON-Schema-Test-Suite> at commit
`c03f61e290a7f2d36f31ec16d2570c391c594797` (2026-12-09), the head of its `main` branch, unmodified, under its MIT
license (`LICENSE`). It is the unified layout: one `validation/tests/` directory whose test cases say which dialects
they apply to (`compatibility`), which behavior they need (`tags`) and which documents they reference
(`externalSchemas`, scoped to the case). `test/suite.ts` reads it. The previous pin,
`245a45abc90190c0bff04d97e6d2b541b4bb9f12` (2026-11-03, the `legacy` branch), has the old per-draft layout (`tests/draft2020-12/`, `tests/draft7/`, `remotes/`).

Only what the drafts this package supports use:

- `validation/tests/`, complete (core and `optional/`) except `proposals/`, whose tests are volatile and belong to no
  release.
