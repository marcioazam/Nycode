/**
 * Item 12 of the headless-lean extension (docs/specs/0002-headless-lean.md): with harness.headless.absPaths the
 * `bash` description in the request ends with a sentence telling the model to keep the working directory by using
 * absolute paths. Transform only: ./index.ts decides when it runs (no UI, NYCODE_SUBAGENT_DEPTH unset or "0", not
 * NYCODE_SUBAGENT=1).
 */

/** Exact text: the A/B tooling greps for it. */
export const ABS_PATHS_SENTENCE =
	"Try to keep the current working directory for the whole session: use absolute paths and avoid `cd`, unless the user explicitly asks for `cd`.";

type ToolDecl = { name?: unknown; description?: unknown };

/** Appends the sentence to the `bash` tool description; returns the payload only if it changed. */
export function addAbsPathsSentence(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("tools" in payload)) return undefined;
	const tools = (payload as { tools: unknown }).tools;
	if (!Array.isArray(tools)) return undefined;
	let changed = false;
	for (const t of tools as Array<ToolDecl | null>) {
		// OAuth renames the tools to Claude Code's casing (`Bash`)
		if (typeof t?.name !== "string" || t.name.toLowerCase() !== "bash") continue;
		if (typeof t.description !== "string" || t.description.includes(ABS_PATHS_SENTENCE)) continue;
		t.description = `${t.description} ${ABS_PATHS_SENTENCE}`;
		changed = true;
	}
	return changed ? payload : undefined;
}
