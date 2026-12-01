# /goal

Goal Extension

Claude Code's /goal: a completion condition the session keeps working toward. After
each turn a separate model judges the condition against the conversation and returns
met, not yet met (its reason becomes the next turn's guidance), or impossible. Claude
implements it as a session-scoped prompt-based Stop hook; nycode runs the same loop
on agent_end next to the hooks extension's Stop path:
- `/goal <condition>` sets (or replaces) the goal and starts a turn with Claude's
  kickoff directive; `/goal` shows status; `/goal clear` (stop/off/reset/none/cancel)
  removes it. The condition is capped at 4,000 characters.
- The evaluator is Claude's small fast model: NYCODE_GOAL_MODEL or ANTHROPIC_DEFAULT_HAIKU_MODEL
  resolved against the models this user can run, else the newest Haiku of the session's
  provider, else the session model. It runs with thinking off (or the model's lowest
  level when it cannot be off), reads the branch transcript trimmed to half its context
  window plus the harness-measured turn and elapsed time, and cannot run tools, so the
  condition must be provable from output. An unreadable or failed verdict is retried
  (larger budget when cut off, session model when the evaluator is unreachable, brief
  backoff otherwise) before the goal pauses. `experimental.goalSessionJudge` first asks
  the session model on its own cached prefix (session-prefix.ts); `goalStallOnRepeat` also
  pauses after 3 verdicts in a row with the same reason (stall.ts).
- A failed turn whose error leaves the goal set is retried automatically up to three
  times (15/30/60 s) in an interactive session, then pauses; a rate or usage limit or a
  hook pauses at once (Claude 2.1.269 behavior).
- The Stop hooks' consecutive-block cap (CLAUDE_CODE_STOP_HOOK_BLOCK_CAP, default 8)
  bounds a stalled loop: that many not-met verdicts in a row on turns that used no tool
  pause the loop with a warning, goal still set, until the next user prompt.
- Evaluation is skipped while a subagent is still running (tracked from the subagent
  extension's bus events; nycode has no other background work). A check-in turn is
  injected once the wait reaches CLAUDE_CODE_GOAL_CHECKIN_MINUTES (30, doubling up to
  four times the first interval, at most three idle check-ins between user prompts;
  0 turns check-ins off).
- A turn ended by the user (Esc) or by an error is not evaluated, and an Esc during
  the evaluation cancels it with the goal left set. An unrecoverable
  error (authentication, credits, context overflow, model unavailable) clears the goal
  with a warning once the run settles; a transient one leaves it set.
- The active goal persists as a session entry and is restored on resume or reload with
  the turn count, timer, and token baseline reset; an achieved, failed, or cleared goal
  is not restored.
- Gated as Claude documents: unavailable when hooks are restricted (disableAllHooks or
  allowManagedHooksOnly), with the reason shown. Unlike Claude there is no trust gate (C-F6-13).
- Headless (`nycode -p "/goal ..."`), the command holds the process open until the goal
  resolves or pauses, and warnings also go to stderr since there is no notify surface.

Docs: <https://code.claude.com/docs/en/goal.md>

## Audit additions (achado 14)

- `--verify "<cmd>"` runs a command before each LLM check; it runs only when you confirmed it for that exact directory
  (stored as `sha256(realpath(cwd) NUL command)` in `<agentDir>/goal-verify-trust.json`, mode 0600), the permission guard
  still applies, it times out after 5 minutes and keeps the last 16 KiB of output. A failing command sends the goal back
  to work with its output, without an evaluator call.
- `--audit` judges with an independent read-only auditor (read, grep, find, ls; at most 8 tool calls and 2 minutes) whose
  last line must be `<approved/>` or `<disapproved/>`; without a valid verdict the transcript evaluator decides.
- `--max-idle-turns N` pauses the goal after N runs in a row that only read, searched or talked.
- The evaluator escapes `& < >` in the transcript as well as in the condition.
- Code: `src/core/goal/` (`verify.ts`, `auditor.ts`, `checks.ts`, `progress.ts`); this extension only wires them.
