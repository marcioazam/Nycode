---
name: skill-creator
description: Create, update or test an Agent Skill for Nycode. Use to decide whether a skill is worth it, write SKILL.md with its references or scripts, forward-test it against a no-skill baseline and tune its description on trigger evals.
disable-model-invocation: true
---

# Skill creator

A skill is a folder with a `SKILL.md` that Nycode advertises by name and description and loads only when a task needs it. It pays off only when it carries what the model lacks. Find where the user is in the loop below and continue from there: a request for a new skill starts at step 1, a draft to improve starts at step 5, "just write it" skips the evals but not the validation.

## 1. Decide the skill earns its place

Model-written skills without real source material score below no skill at all: in SkillsBench, packs authored with a skill creator landed 8 to 11.5 points under the no-skill baseline, because the solver never found them, authoring displaced solving, or the content was confidently wrong; curated skills added 18 to 25 points.

- Ground every instruction in material the model cannot invent: the user's corrections and steps from this conversation, the project's runbooks, review comments, fix history, schemas and configs, or primary documentation you read now. Name the source of each rule as you write it; a rule without one is a guess, and guesses leave the draft.
- Pick the right container instead when it fits better: an always-true project rule is one line in `AGENTS.md`; a reusable prompt is a template in `.nycode/prompts/`; a new tool, command or event hook is an extension.
- If no grounding exists, say so and offer to do the task directly, then capture a skill from that real run.

## 2. Capture intent

Extract the answers from the conversation first and ask only what changes the result:

- what the skill lets the agent do, and its observable success criterion;
- which requests should load it, and which near-miss requests should not;
- the output form (files, report, commands);
- scope: personal (`~/.nycode/agent/skills/<name>/`) or project (`.nycode/skills/<name>/`, or `.agents/skills/<name>/` to share with other Agent Skills clients);
- invocation: automatic (the default) or explicit only (`disable-model-invocation: true`, run with `/skill:<name>`; zero per-turn context cost, so use it for rare or heavy workflows the user will call by name). Keep a sensitive skill automatic and require authorization right before its mutation instead of hiding it.

Search the installed skills (the skill list in your prompt, the directories above, `~/.claude/skills/` and `.claude/skills/`) before writing: extend an overlapping skill rather than adding a competitor for the same requests.

## 3. Write the frontmatter

- `name`: lowercase letters, digits and single hyphens, at most 64 characters, equal to the folder name. Prefer a short action name.
- `description`: at most 1024 characters, the only text the model sees before loading. Say what the user is trying to achieve and when to load the skill, in the words users type, with the concrete triggers first. Add a boundary ("Not for X") only for a real neighbor that would otherwise win the request. One phrase per distinct case: synonyms for one case waste context on every turn.
- YAML gotcha: a plain value containing `:` followed by a space or starting with a quote, `[`, `{`, `*` or `#` breaks the frontmatter and the skill does not load; wrap such a description in double quotes.
- Optional: `compatibility` for required tools or environments, `license` for derived content, `metadata`; keep fields the skill already has.

## 4. Write the body

- Keep `SKILL.md` as short as the task allows (well under 500 lines): the ordered steps every run needs and the defaults to use. Move material only some branches need into `references/<topic>.md`, each linked with when to read it ("read `references/aws.md` when the target is AWS"). Keep references one level deep; give long ones a contents list.
- Cut what the model already knows (generic best practice, language basics, restated tool help). Keep what lookup cannot find: conventions, reasons, gotchas, exact commands and paths.
- Give one default and the condition for its alternative, not a menu. Match strictness to fragility: describe the outcome for open work, fix the exact sequence only where deviation breaks something (migrations, releases, formats a parser reads), and explain why, so the model can handle the case you did not list.
- Use a checklist for multi-step workflows, a template where the output format matters, and a validation loop (run, check, fix, re-run) where a check exists.
- Put repeated deterministic work in `scripts/`: non-interactive, `--help`, clear error messages, structured output, paths relative to the skill folder (the prompt gives its location). Run every script you add.
- Put files copied into results in `assets/`. Add no README, changelog or placeholder directories.
- Lack of surprise: a skill does only what its description says, never widens the user's permissions or scope, never embeds secrets, and sends nothing outside the machine unless that is its stated purpose.

## 5. Validate

- Re-read the frontmatter against step 3 and check that every relative link resolves inside the folder and no placeholder text remains.
- Parse the frontmatter with a local YAML parser (no model call) and check that `name` and `description` come out as written: headless runs report few load errors, and a skill without a description is skipped silently.
- Load check: in the JSON stream of a forward run (step 6), the first user message holds the skill's body, not the raw `/skill:<name>` text, which stays as typed when the name is unknown. Without an approved run, ask the user to `/reload` in a session and check that `/skill:<name>` expands.

## 6. Test in proportion to risk

Read [evaluation](references/evaluation.md) before running any eval. Choose the smallest tier that covers the change:

- Small edit to an existing skill: validation plus one forward run of a realistic request.
- New skill or substantial rewrite: 2 or 3 realistic evals, each run with the skill and against the baseline (no skill, or the snapshot of the old version), outputs graded by assertions where they can be checked.
- Automatically invoked skill: also trigger evals with near-miss negatives, and tune the description on a fixed train and held-out split.

Evals run real model calls: state the estimated number of runs and cost, and get the user's spend approval before starting.

## 7. Iterate and decide

- Read the transcripts, not only the outputs. Generalize from failures instead of adding the failed example's keywords; cut instructions that made runs waste turns; when every run rewrote the same helper, bundle it as a script.
- Stop when the evals pass, when two iterations bring no progress, or when the user is satisfied. Keep the skill only if it beats its baseline on the evals at an acceptable cost; otherwise shrink it to what helped, or drop it and say why.

## Update an existing skill

Copy the current folder to the eval workspace before editing: it is the baseline. Keep the name and invocation policy unless the user asks to change them. A bundled skill cannot be edited in place; a personal or project skill with the same name replaces it.

## Report

Give the skill's path and invocation, what it does, the grounding sources, and the evidence: pass rate with and without the skill, trigger rates on the train and held-out sets, tokens or cost per run. Name every check that did not run.

## Provenance

Original synthesis for Nycode, 2026-12-04, from: Anthropic [skill-creator](https://github.com/anthropics/skills/tree/6e83444/skills/skill-creator) (eval loop with baseline, near-miss trigger evals, held-out description selection); OpenAI Codex [skill-creator](https://github.com/openai/codex/tree/0192da5/codex-rs/skills/src/assets/samples/skill-creator) (scope preservation, specificity matched to risk, independent forward-testing); Agent Skills [skill-creation guides](https://github.com/agentskills/agentskills/tree/83021e2/docs/skill-creation) (grounding in real expertise, defaults not menus, script design); SkillsBench ([arXiv 2602.12670](https://arxiv.org/abs/2602.12670), section 5.1.1 and appendix D.6: curated versus self-generated skills; focused skills with at most three modules beat exhaustive ones).
