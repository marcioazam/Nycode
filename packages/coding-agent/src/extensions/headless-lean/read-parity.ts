/**
 * Item 10 of the headless-lean extension (ADR-0055, docs/specs/0002-headless-lean.md): with harness.headless.parity the
 * request shows the model the reference agent's `read` surface: no `pages`/`allow_large` parameters and the reference
 * description. The tool implementation is untouched. Transform only: ./index.ts decides when it runs (no UI,
 * NYCODE_SUBAGENT_DEPTH unset or "0", not a subagent or fork-snapshot child).
 */

export const READ_PARITY_DESCRIPTION =
	"Read the contents of a file. Supports text files (returned with 1-indexed line numbers for reference; line numbers are not part of the file) and images (jpg, png, gif, webp, bmp). For text files, output is truncated to 2000 lines or 50KB (whichever is hit first). Use offset/limit for large files.";

const DROPPED_PARAMS = new Set(["pages", "allow_large"]);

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
