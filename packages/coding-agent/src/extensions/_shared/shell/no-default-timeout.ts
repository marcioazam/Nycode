/**
 * H22 (goal 2026-12-11 round 3, experiment branch only): NYCODE_HEADLESS_BASH_NO_DEFAULT_TIMEOUT=1 makes a `bash` call
 * without a `timeout` run with none (the reference agent's behavior) and rewrites the request's `timeout` description.
 * Top-level headless run only: no UI, NYCODE_SUBAGENT_DEPTH unset or "0", not a subagent or fork-snapshot child.
 */

export const NO_DEFAULT_TIMEOUT_DESCRIPTION = "Timeout in seconds (optional, no default timeout)";

/** Read at call time; the scope matches the other round 3 toggles (`isTopLevelHeadless` in headless-lean/index.ts is not
 * imported: core imports this module, and core may import only extensions/_shared). */
export function noDefaultTimeoutActive(hasUI: boolean, env: NodeJS.ProcessEnv = process.env): boolean {
	return (
		env.NYCODE_HEADLESS_BASH_NO_DEFAULT_TIMEOUT === "1" &&
		env.NYCODE_SUBAGENT !== "1" &&
		env.NYCODE_FORK_SNAPSHOT !== "1" &&
		!hasUI &&
		(env.NYCODE_SUBAGENT_DEPTH === undefined || env.NYCODE_SUBAGENT_DEPTH === "0")
	);
}

/** A `bash` call in a session (`hasUI` known) without a model-given timeout, with the toggle active: it gets no deadline.
 * A direct caller without a context keeps today's path. */
export function skipsDefaultTimeout(
	shellKind: string,
	hasUI: boolean | undefined,
	timeout: number | undefined,
): boolean {
	return shellKind === "bash" && hasUI !== undefined && timeout === undefined && noDefaultTimeoutActive(hasUI);
}

type ToolDecl = { name?: unknown; input_schema?: { properties?: Record<string, unknown> } };

/** Sets the description of `bash`'s `timeout` parameter; returns the payload only if it changed. */
export function rewriteTimeoutDescription(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("tools" in payload)) return undefined;
	const tools = (payload as { tools: unknown }).tools;
	if (!Array.isArray(tools)) return undefined;
	let changed = false;
	for (const t of tools as Array<ToolDecl | null>) {
		const schema = t?.input_schema;
		// OAuth renames the tools to Claude Code's casing (`Bash`)
		if (typeof t?.name !== "string" || t.name.toLowerCase() !== "bash" || !schema?.properties) continue;
		const timeout = schema.properties.timeout;
		if (!timeout || typeof timeout !== "object") continue;
		// new objects: without strict mode `properties` is the tool's own TypeBox schema, shared by every request
		t.input_schema = {
			...schema,
			properties: { ...schema.properties, timeout: { ...timeout, description: NO_DEFAULT_TIMEOUT_DESCRIPTION } },
		};
		changed = true;
	}
	return changed ? payload : undefined;
}
