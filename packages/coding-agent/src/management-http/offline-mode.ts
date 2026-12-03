/**
 * Whether `NYCODE_OFFLINE` asks for offline mode: "1", "true" or "yes" in any case. Any other value, "0" and "false"
 * included, leaves the network on, as `--help` documents.
 */
export function isOfflineModeEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
	const value = env.NYCODE_OFFLINE;
	if (!value) return false;
	return value === "1" || value.toLowerCase() === "true" || value.toLowerCase() === "yes";
}
