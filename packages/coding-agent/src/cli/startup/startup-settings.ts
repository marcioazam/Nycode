// Settings available before the project-trust prompt: saved trust decides whether project settings load at all.

import { SettingsManager } from "../../core/settings/settings-manager.ts";
import { ProjectTrustStore } from "../../core/trust/trust-manager.ts";

export function createStartupSettingsManager(
	cwd: string,
	agentDir: string,
	projectTrustOverride: boolean | undefined,
): { settingsManager: SettingsManager; trustStore: ProjectTrustStore } {
	const trustStore = new ProjectTrustStore(agentDir);
	let projectTrusted = (projectTrustOverride ?? trustStore.get(cwd)) === true;
	if (!projectTrusted && projectTrustOverride === undefined && trustStore.get(cwd) === null) {
		// Same decision as runtime project trust: with no explicit override or saved entry, the global
		// defaultProjectTrust setting decides. Read it from global settings only, so project settings
		// never load before the trust decision.
		projectTrusted =
			SettingsManager.create(cwd, agentDir, { projectTrusted: false }).getDefaultProjectTrust() === "always";
	}
	return { settingsManager: SettingsManager.create(cwd, agentDir, { projectTrusted }), trustStore };
}
