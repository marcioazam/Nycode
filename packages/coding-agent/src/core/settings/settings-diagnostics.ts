import type { AgentSessionRuntimeDiagnostic } from "../agent-session/agent-session-services.ts";
import type { SettingsManager } from "./settings-manager.ts";

export function collectSettingsDiagnostics(settingsManager: SettingsManager): AgentSessionRuntimeDiagnostic[] {
	const errors = settingsManager.drainErrors().map(({ scope, path, error }) => ({
		type: "warning" as const,
		message: path ? `Invalid settings file ${path}: ${error.message}` : `Invalid ${scope} settings: ${error.message}`,
	}));
	const unknownKeys = settingsManager.drainWarnings().map(({ scope, path, error }) => ({
		type: "warning" as const,
		message: `${path ?? `${scope} settings`}: ${error.message}`,
	}));
	return [...errors, ...unknownKeys];
}

/**
 * Remove duplicate type/message diagnostics while preserving their first occurrence.
 * Startup and runtime settings managers can report the same file error.
 */
export function deduplicateDiagnostics(
	diagnostics: readonly AgentSessionRuntimeDiagnostic[],
): AgentSessionRuntimeDiagnostic[] {
	const seen = new Set<string>();
	return diagnostics.filter((diagnostic) => {
		const key = `${diagnostic.type}\0${diagnostic.message}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}
