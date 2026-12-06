// Settings available before the project-trust prompt: saved trust decides whether project settings load at all.

import { SettingsManager } from "../../core/settings/settings-manager.ts";
import { ProjectTrustStore } from "../../core/trust/trust-manager.ts";

export function createStartupSettingsManager(
	cwd: string,
	agentDir: string,
	projectTrustOverride: boolean | undefined,
): { settingsManager: SettingsManager; trustStore: ProjectTrustStore } {
	const trustStore = new ProjectTrustStore(agentDir);
	const projectTrusted = (projectTrustOverride ?? trustStore.get(cwd)) === true;
	return { settingsManager: SettingsManager.create(cwd, agentDir, { projectTrusted }), trustStore };
}
