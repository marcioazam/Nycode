/**
 * H23 (goal 2026-12-11 round 3, experiment branch only): NYCODE_HEADLESS_READ_PARITY=1 shows the model the reference
 * agent's `read` surface in the request: no `pages`/`allow_large` parameters and the reference description. The tool
 * implementation is untouched. Top-level headless run only: no UI, NYCODE_SUBAGENT_DEPTH unset or "0", not a subagent
 * or fork-snapshot child.
 */

export const READ_PARITY_DESCRIPTION =
	"Read the contents of a file. Supports text files (returned with 1-indexed line numbers for reference; line numbers are not part of the file) and images (jpg, png, gif, webp, bmp). For text files, output is truncated to 2000 lines or 50KB (whichever is hit first). Use offset/limit for large files.";

const DROPPED_PARAMS = new Set(["pages", "allow_large"]);

/** Read at call time; same scope as `noDefaultTimeoutActive` (`isTopLevelHeadless` in ./index.ts, not imported: cycle). */
export function readParityActive(hasUI: boolean, env: NodeJS.ProcessEnv = process.env): boolean {
	return (
		env.NYCODE_HEADLESS_READ_PARITY === "1" &&
		env.NYCODE_SUBAGENT !== "1" &&
		env.NYCODE_FORK_SNAPSHOT !== "1" &&
		!hasUI &&
		(env.NYCODE_SUBAGENT_DEPTH === undefined || env.NYCODE_SUBAGENT_DEPTH === "0")
	);
}

type ToolDecl = {
	name?: unknown;
	description?: unknown;
	input_schema?: { properties?: Record<string, unknown>; required?: unknown };
};

/** Rewrites the `read` tool declaration to the reference surface; returns the payload only if it changed. */
export function rewriteReadSurface(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("tools" in payload)) return undefined;
	const tools = (payload as { tools: unknown }).tools;
	if (!Array.isArray(tools)) return undefined;
	let changed = false;
	for (const t of tools as Array<ToolDecl | null>) {
		const schema = t?.input_schema;
		// OAuth renames the tools to Claude Code's casing (`Read`)
		if (!t || typeof t.name !== "string" || t.name.toLowerCase() !== "read" || !schema?.properties) continue;
		// new objects: without strict mode `properties` is the tool's own TypeBox schema, shared by every request
		const properties = Object.fromEntries(Object.entries(schema.properties).filter(([k]) => !DROPPED_PARAMS.has(k)));
		const required = Array.isArray(schema.required)
			? schema.required.filter((k) => !DROPPED_PARAMS.has(k as string))
			: schema.required;
		t.description = READ_PARITY_DESCRIPTION;
		t.input_schema = { ...schema, properties, ...(required === undefined ? {} : { required }) };
		changed = true;
	}
	return changed ? payload : undefined;
}
