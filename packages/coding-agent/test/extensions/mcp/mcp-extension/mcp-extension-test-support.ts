// Servers, configs and clients shared by the MCP extension tests of this directory.

// Config values are resolved at connect time, so the literal reference must survive loading.
// biome-ignore lint/suspicious/noTemplateCurlyInString: literal config value reference
export const TOKEN_HEADER = "Bearer ${TOKEN}";

export function must<T>(value: T | undefined, what: string): T {
	if (value === undefined) throw new Error(`missing ${what}`);
	return value;
}
