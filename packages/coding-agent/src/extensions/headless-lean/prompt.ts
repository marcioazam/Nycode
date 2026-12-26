/**
 * The `<headless>` prompt text of the headless-lean extension (items 4 and 13, docs/specs/0002-headless-lean.md).
 * Constants only: the full-suite V8 coverage misplaces line counts in ./index.ts (docs/MEMORY.md, 2026-12-17), and a
 * module without functions has no ranges to misplace.
 */

export const HEADLESS_ASK = `Nobody can reply in this run. First decide whether the request is clear. If it contradicts itself or the code, or leaves open a choice that changes the result (which behavior to keep, which data to delete, which format), change no file and end with your questions. Otherwise never ask for permission or confirmation to start: a request for a plan is fulfilled by stating the plan and implementing it in this same turn.`;
export const HEADLESS_VERIFY = `Before the final reply, check the result against the request line by line: run one assertion for each rule and example it states, and for each list of accepted forms one input just outside the list, which must be rejected.`;
/** Instead of HEADLESS_VERIFY where no test is involved: with the rule of the request copied above it, the assertion no longer
 * repeats the misreading of the code it checks. The last sentence keeps a question from getting a check (ADR-0073). */
export const HEADLESS_QUOTE_RULES = `Write the check before the work, in a temporary file, from the request alone: for each rule and example it states, a comment that copies it and one assertion under it, and for each list of accepted forms one input just outside the list, which must be rejected. Run it before the final reply. Skip it when no file has to change.`;
/** The full block: both sentences, as a session without parity gets it (item 13 splits it for parity). */
export const HEADLESS_PROMPT_BODY = `${HEADLESS_ASK}\n${HEADLESS_VERIFY}`;
/** Bloco só em modo não interativo; fontes e medição em docs/specs/0002-headless-lean.md. */
export const HEADLESS_PROMPT = `<headless>\n${HEADLESS_PROMPT_BODY}\n</headless>`;

/** After the check, when the request fixes a past date: the model sees the date, uses what it finds today and says so (ADR-0074). */
export const HEADLESS_DATE = `The request fixes a date, and what you fetch is from today: go back to that date (the commit, the release or the archived copy of the time), do not filter today's data by judgement.`;
