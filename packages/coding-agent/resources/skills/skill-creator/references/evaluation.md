# Evaluating a skill

Two separate questions, tested separately: does the skill improve the work once loaded (output quality), and does its description make the model load it for the right requests and only those (triggering)? Every run is a real model call, so get the user's spend approval with the run count first, and cap each run with `--max-budget-usd`.

## Workspace

Keep everything outside the project tree so eval artifacts never reach a commit or leak into later runs:

```text
/tmp/skill-evals/<name>/
├── evals.json              # the cases, fixed across iterations
├── skill-snapshot/         # copy of the old version when updating a skill
├── triggers-train.json     # trigger queries used to revise the description
├── triggers-heldout.json   # trigger queries used only to select it
└── iteration-<N>/<case>/
    ├── with_skill/         # scratch working copy, outputs, events.jsonl
    └── baseline/
```

`evals.json` lists each case once: `{"id": "short-descriptive-name", "prompt": "...", "files": ["fixture paths"], "expected": "what a good result contains", "assertions": ["checkable statements"]}`. Write prompts the way a user would: concrete paths, names, a little context, casual wording.

## Quality: with the skill against a baseline

Each case runs in two arms from identical scratch copies of its fixtures. The baseline is no skill for a new skill, or the snapshot for an update. Both arms run without the skill catalog, so other installed skills cannot interfere: `--no-skills` drops Nycode's own discovery and `NYCODE_SUBAGENT_NO_SKILLS=1` the extra directories and the `skill` tool (`~/.claude/skills`, the built-in skills). The skill arm forces the skill, so this test measures its content and not its routing:

```bash
cd /tmp/skill-evals/<name>/iteration-1/<case>/with_skill
NYCODE_SUBAGENT_NO_SKILLS=1 nycode --mode json --no-session --no-skills --skill <skill-folder> \
  --max-budget-usd 1 -- "/skill:<name> <prompt>" > events.jsonl
cd ../baseline
NYCODE_SUBAGENT_NO_SKILLS=1 nycode --mode json --no-session --no-skills --max-budget-usd 1 -- "<prompt>" > events.jsonl
```

For an update, the baseline arm passes `--skill /tmp/skill-evals/<name>/skill-snapshot` and the same `/skill:<name>` prefix. Start independent runs together (`run start` or background jobs) so they finish close in time.

Grade each run against its assertions:

- Check what a script can check with a script (file exists, test passes, output parses, value matches) and keep the script for later iterations.
- Judge the rest by reading the output, quoting the evidence for each pass or fail. For a subjective comparison, give a fresh subagent both outputs labeled A and B in random order, without saying which arm made which, and ask for a winner with reasons.
- An assertion that passes in both arms does not measure the skill: keep it as regression coverage and add a harder case.

Read cost from the stream: each assistant `message_end` event carries the message's `usage`; sum it per run. Report per arm the pass rate, tokens or cost and turns, and compare cost only between runs that both succeeded or both failed, since a failed run looks cheap when the agent gave up. Read the transcripts of passing runs too: a workaround or error that the run survived is still a defect of the skill.

## Triggering: does the description load the skill

Write about 20 queries, 8 to 10 that should load the skill and 8 to 10 near misses that share its words but need something else (an adjacent skill, a plain tool call, a different domain). Obvious negatives test nothing. Queries must be substantial: a one-step request may not load any skill, whatever the description says.

Split them once, randomly and with the same mix of positives and negatives in each part: about 60% train, 40% held out. Keep the split fixed across iterations.

Probe from the project where the skill will be used, with the skill installed where it will live, so it competes with the real neighbors; the model the user normally runs decides the result, so pass it with `--model`. Read-only tools keep the probe harmless, and a few turns leave room for the usual look around before a skill loads (two turns produced misses in testing). The probe stops at the first sign that the skill loaded: the `skill` tool naming it (with or without a leading `/` or `skill:`), or a `read` of its `SKILL.md`. A run that failed (provider error, abort, ambiguous model) is neither result, so tell it apart: a failed turn still emits `turn_end`, with `stopReason` `error` or `aborted`. Hitting `--max-turns` exits non-zero but is a valid not-loaded result.

```bash
#!/usr/bin/env bash
# MODEL=<provider/id> probe.sh <skill-name> <query>: prints loaded, not-loaded or error
: "${MODEL:?set MODEL to the provider/id the user runs}"
n=$1 q=$2 ev=$(mktemp)
trap 'rm -f "$ev" "$ev.err"' EXIT
# jq exits on the first match; tee and then nycode stop on their next write.
if nycode --mode json --no-session --model "$MODEL" --tools read,grep,find,ls,skill --max-turns 4 \
    --max-budget-usd 0.5 --verbatim-prompts -- "$q" 2>"$ev.err" | tee "$ev" \
  | jq -n -e --arg n "$n" 'first(inputs | select(.type == "tool_execution_start")
      | select((.toolName == "skill" and ((.args.skill // ((.args.command // "") | ltrimstr(" ") | split(" ")[0]))
            | ltrimstr("/") | ltrimstr("skill:")) == $n)
        or (.toolName == "read" and ((.args.path // "") | . == ($n + "/SKILL.md") or endswith("/" + $n + "/SKILL.md")))))' \
    >/dev/null; then echo loaded
elif jq -e -s 'any(.[]; .type == "turn_end")
    and all(.[] | select(.type == "turn_end"); .message.stopReason != "error" and .message.stopReason != "aborted")' \
    "$ev" >/dev/null 2>&1; then echo not-loaded
else echo "error: $(tail -c 300 "$ev.err")"; fi
```

Run each query 3 times; its trigger rate is the share of runs that loaded the skill, and errors are rerun, not counted. A positive passes above 0.5, a negative below. Single runs are noisy (the same query can load on one run and not the next), so never judge a description on one run per query. Run independent probes in parallel and record one line per query.

## Tuning the description

1. Measure the current description on both sets.
2. Revise using only the train failures. Missed positives: the description is too narrow or names the wrong intent. False triggers: add the boundary with the neighbor that should win. Address the category a failure represents, not its literal words. After two iterations without progress, try a structurally different description instead of another tweak.
3. Re-measure both sets; stop after five iterations or when the train set passes.
4. Keep the description with the best held-out pass rate, which may be an earlier one. Never revise on held-out failures: that turns the held-out set into training data.

Show the user the old and new descriptions with both pass rates. If nothing improves, the queries may be too easy, too hard or mislabeled: fix them before blaming the description.

## Re-evaluate later

Rerun the baseline when the model changes: a stronger model can absorb what the skill added, and the skill can then be shrunk or retired.
