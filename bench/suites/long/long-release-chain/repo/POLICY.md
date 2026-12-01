# Release policy

`relplan.stage4.plan(root)` turns the repository into a release plan (already written). The three stages it uses
are stubs to implement: `stage1.unreleased_level`, `stage2.propagate`, `stage3.bump`.

## Which entries count (stage 1)

Only the section that starts with the exact heading `## Unreleased` counts; it ends at the next `## ` heading
(a `### ` heading does not end it). In it, an entry is a line `- <type>: text`, optionally `- <type>(scope): text`,
and with `!` before the colon (`- feat!: ...`, `- fix(core)!: ...`) when it is breaking. The type is case-insensitive.
A continuation line (indented by two spaces) that contains the token `BREAKING CHANGE` makes the entry above it
breaking; the token in the first line of an entry means nothing.

Level asked by an entry, for a package whose version starts with `0.` (pre-1.0) or not:

| entry | version 1.0 or later | version 0.x |
|---|---|---|
| breaking | `major` | `minor` |
| `feat` | `minor` | `patch` |
| `fix`, `perf`, `revert` | `patch` | `patch` |
| `refactor`, `docs`, `chore`, anything else | `none` | `none` |

The package level is the highest of its entries (`none` when there are none).

## Dependencies (stage 2)

`pkg.json` lists `deps` (name to range). Let D be a dependency of P, and F(D) the final level of D (after D's own
propagation). If P is private, or D is private, nothing propagates through that pair. A private package is never
released: its final level is `none` whatever its changelog says. Otherwise P's final level is at least:

- F(D) = `major`: `minor` for P, or `patch` when P's version starts with `0.`;
- F(D) = `minor` or `patch`: `patch`;
- F(D) = `none`: no effect.

## Versions (stage 3)

`major` gives `(M+1).0.0`, `minor` gives `M.(m+1).0`, `patch` gives `M.m.(p+1)`, `none` leaves the version.

## Plan (stage 4, given)

`packages` lists the packages whose final level is not `none`; `pins` gives each of them the new caret range
`^<new version>` for every dependency that is itself released.
