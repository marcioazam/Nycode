# Nycode evals

Behavioral evals for Nycode's coding agent, built with `vitest-evals`.

## File conventions

Eval definitions live under `evals/`:

- `evals/docs/*.docs.eval.ts` are documentation-lift evals. `eval:docs` runs each case in isolated `without_docs` and `with_docs` containers and reports lift. Their runtime oracles (the Acme fixture provider server and the `ModelRuntime` inspectors) live in `evals/docs/oracles/`.
- The other `evals/*.eval.ts` files are host evals. `eval:host` runs the smoke and compaction suites; `eval:edit` runs the edit-format comparison; `eval:audit` runs the documentation audit. They are ordinary vitest-evals suites, not paired comparisons.

Runner code lives in `src/`:

- `cli.ts` orchestrates a comparison; `cli-options.ts` parses its arguments
- `docker.ts` builds the two images, discovers cases, and runs one isolated arm
- `plan.ts` expands cases into `(case, variant, repetition)` tasks
- `report.ts` reads Vitest JSON, pairs arms, and computes lift
- `harness.ts` is the vitest-evals adapter
- `input-validation.ts` checks the ids and paths the runner and the harness read from the environment, arguments and fixtures
- `edit-format/` holds the edit-format eval's cases and its hashline-lite tools

Image build files live in `docker/`. Offline unit tests live in `test/`, mirroring `src/` and `evals/docs/oracles/`; `npm test -w packages/evals` runs them with `vitest.test.config.ts`, with no provider and no Docker.

## Run evals

The host smoke eval, on-demand documentation audit, and documentation-lift evals need `NYCODE_PROVIDER` and `NYCODE_MODEL`.

```bash
NYCODE_PROVIDER=openai-codex NYCODE_MODEL=gpt-5.6-sol npm run eval -w packages/evals
```

That runs the host smoke eval, then the documentation comparison. The documentation audit remains explicit because it scans every documentation page. Extra CLI flags after `--` go to `eval:docs` only.

Host smoke only:

```bash
NYCODE_PROVIDER=openai-codex NYCODE_MODEL=gpt-5.6-sol npm run eval:host -w packages/evals
```

Edit-format comparison (audit finding 13): the same single-file bug fixes and multi-file changes through `edit` (oldText/newText), through the hashline-lite prototype (`read_tagged` + `edit_lines`, `src/edit-format/hashline-lite.ts`) and through `apply_patch`, plus edits whose first plausible oldText misses with the miss hint off and on (cases in `src/edit-format/cases.ts`). Compare pass rate and the per-run token usage of the `Edit format` suites before changing the edit tool:

```bash
NYCODE_PROVIDER=openai-codex NYCODE_MODEL=gpt-5.6-sol npm run eval:edit -w packages/evals
```

Documentation audit:

```bash
NYCODE_PROVIDER=openai-codex NYCODE_MODEL=gpt-5.6-sol \
  npm run eval:audit -w packages/evals
```

## Run documentation comparisons

From the repository root:

```bash
npm run eval:docs -w packages/evals -- \
  --provider openai-codex \
  --model gpt-5.6-sol
```

`NYCODE_PROVIDER` and `NYCODE_MODEL` provide the same defaults. Both values are required.

The default is one run per variant. Increase repetitions explicitly when measuring stability:

```bash
npm run eval:docs -w packages/evals -- \
  evals/docs/extensions.docs.eval.ts \
  --runs-per-variant 5
```

`NYCODE_EVAL_RUNS_PER_VARIANT=5` is equivalent. Vitest filters are applied during discovery:

```bash
npm run eval:docs -w packages/evals -- -t "adds the model"
```

The runner:

1. Mounts the repository ephemerally for a Docker build, packs the current workspace packages using the repository's consumer-install machinery, then creates separate `without_docs` and `with_docs` images from the staged runtime. Both build stages start from `node:26-slim` pinned by digest (`docker/Dockerfile`); Dependabot proposes digest updates monthly, and a Node major update stays a manual change.
2. Discovers the selected cases in both images and requires identical cohorts.
3. Plans every `(case, variant, model, runNumber)` arm before execution.
4. Runs each arm in a fresh container. Inside it, Vitest gets a hard limit: `NYCODE_EVAL_TASK_TIMEOUT_MS` milliseconds when the variable is set on the host (a positive integer, passed to discovery and to every arm), otherwise 30 minutes; past it, Vitest is killed with `SIGKILL`. A failed, missing, or timed-out arm is recorded as `errored` and the planned cohort continues. An invalid limit fails discovery before any arm runs.
5. Reads native Vitest JSON through `@vitest-evals/core/node` when a report exists.
6. Pairs exact arms and writes the comparison report. Blocked pairs withhold headline lift; the process exits nonzero.

Repetition order alternates by run number to reduce order bias.

Ctrl-C stops the runner but not an arm that already started: Docker forwards the signal to the container's PID 1, the entrypoint, and a PID 1 process does not die from a signal's default action. The arm runs to completion or to the limit, then gives `.eval/` back to your user. `docker kill`, and `docker stop` after its 10-second grace period, end the container without that ownership restore, so files under `.eval/` can stay owned by root.

## Documentation variants

`without_docs` omits the coding-agent `README.md`, `CHANGELOG.md`, `docs/`, and `examples/`, then removes the Nycode documentation-routing section from the default system prompt.

`with_docs` includes those files and uses the unchanged default prompt.

Both variants install the same local workspace tarballs. Existing npm overrides ensure coding-agent's internal Nycode dependencies also come from the current repository rather than the registry. Documentation and source files from internal dependency packages are removed symmetrically so they cannot act as alternate instructions. Startup validates the image allowlist and verifies that the installed coding-agent package resolves from `dist/`. Eval definitions, evaluator helpers, fixtures, and Vitest configuration are root-owned and unreadable after the harness permanently drops to an unprivileged UID. Each run receives a new home, agent directory, workspace, session directory, and container filesystem.

Each container runs read-only with `--security-opt no-new-privileges`, `--cap-drop ALL`, `--pids-limit 1024`, and `--memory 4g` with `--memory-swap 4g`, which leaves it no swap (`src/docker.ts`). The root startup phase keeps only `CHOWN`, `DAC_OVERRIDE`, `FOWNER`, `KILL`, `SETUID`, and `SETGID`. Rootless Docker applies the pids and memory limits only with cgroup v2 and systemd, and otherwise ignores them. The artifact mount stays closed to the unprivileged UID, so only root-run Vitest writes reports there.

The containers get only the selected provider's entry from the host `auth.json` (`$NYCODE_CODING_AGENT_DIR` or `~/.nycode/agent`). The runner copies that entry to a `0600` file in a new `0700` directory `nycode-eval-auth-*` under the system temp directory (Node's `os.tmpdir()`, usually `$TMPDIR` or `/tmp`), mounts it read-only, and deletes the directory when it exits. If a signal kills the runner (Ctrl-C included), the directory stays behind; delete it by hand. Code the model writes can still reach the selected provider's credential.

Use a dedicated API key with a spend cap for evals. Code the model writes, and the eval sources the root phase makes readable only to itself, can reach the selected provider's credential through the Vitest worker RPC; the runner accepts that risk instead of running extensions outside the worker.

An `oauth` credential is accepted, but a token the container renews is held in memory and never written back to the host `auth.json`. If the provider rotates the refresh token, the host's copy may stop working (not verified against any provider); prefer an API key.

Documentation evals allow only `read`, `write`, `edit`, `grep`, `find`, and `ls` by default. They do not expose shell or web-search tools. Provider traffic still requires container network access, so Docker alone cannot prove that arbitrary code written by an agent never uses the network.

## Results

Each invocation creates an ignored `.eval/<timestamp>_<id>/` directory containing:

- `protocol.json`: model, image IDs, cases, tasks, and protocol digest.
- `expected-runs.json`: the complete planned cohort.
- `observations.jsonl`: normalized outcomes and telemetry.
- `tasks/*/vitest.json`: native JSON for each isolated arm.
- `<variant>/sessions/*/session.jsonl`: native Nycode sessions.
- `report.json` and `report.txt`: paired comparisons (`report.txt` is plain text).

A pair contributes to pass-rate lift only when both arms produce exactly one score. Missing, duplicate, skipped, pending, unscored, or errored arms block the pair. If any pair in an eval set is blocked, headline pass rates are withheld. Missing telemetry remains unavailable rather than being treated as zero.

The report flags no lift, negative deltas, saturated controls or treatments, and observed flakiness. One repetition cannot establish stability.

Artifacts may contain prompts, responses, generated code, and tool output.

## Write an eval

Use one ordinary `describeEval(...)` suite and one explicit `run(...)` call per case:

```ts
import { describeEval, StructuredOutputJudge } from "vitest-evals";
import { createNycodeDocumentationEvalHarness } from "../../src/harness.ts";

const harness = createNycodeDocumentationEvalHarness();
const judge = StructuredOutputJudge({ expected: { ok: true }, match: "strict", allowExtras: false });

describeEval("Target workflow", { harness, judges: [judge], judgeThreshold: null }, (it) => {
  it("completes the task", async ({ run }) => {
    await run("Complete the target task.");
  });
});
```

The outer runner owns variants, repetitions, isolation, identity, persistence, and reporting. Eval files should contain only scenario setup, the model task, and deterministic grading.

Use `judgeThreshold: null` for comparative scoring. A low score is data, not an infrastructure failure. Reserve Vitest assertions for broken suite invariants.
