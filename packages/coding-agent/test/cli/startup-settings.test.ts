import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createStartupSettingsManager } from "../../src/cli/startup/startup-settings.ts";
import { ProjectTrustStore } from "../../src/core/trust/trust-manager.ts";

describe("createStartupSettingsManager", () => {
	let root: string | undefined;

	afterEach(() => {
		if (root) rmSync(root, { recursive: true });
		root = undefined;
	});

	function setup() {
		root = realpathSync(mkdtempSync(join(tmpdir(), "nycode-startup-settings-")));
		const projectDir = join(root, "project");
		const agentDir = join(root, "agent");
		mkdirSync(join(projectDir, ".nycode"), { recursive: true });
		mkdirSync(agentDir, { recursive: true });
		writeFileSync(
			join(projectDir, ".nycode", "settings.json"),
			JSON.stringify({ sessionDir: join(root, "steered") }),
		);
		return { projectDir, agentDir };
	}

	it("ignores project sessionDir before trust is granted", () => {
		const { projectDir, agentDir } = setup();
		const { settingsManager } = createStartupSettingsManager(projectDir, agentDir, undefined);
		expect(settingsManager.getSessionDir()).toBeUndefined();
	});

	it("uses project sessionDir when the project is already trusted", () => {
		const { projectDir, agentDir } = setup();
		new ProjectTrustStore(agentDir).set(projectDir, true);
		const { settingsManager } = createStartupSettingsManager(projectDir, agentDir, undefined);
		expect(settingsManager.getSessionDir()).toBe(join(root ?? "", "steered"));
	});

	it("uses project sessionDir when global defaultProjectTrust is always and no decision is saved", () => {
		const { projectDir, agentDir } = setup();
		writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ defaultProjectTrust: "always" }));
		const { settingsManager } = createStartupSettingsManager(projectDir, agentDir, undefined);
		expect(settingsManager.getSessionDir()).toBe(join(root ?? "", "steered"));
	});

	it("keeps the project untrusted when a saved distrust decision overrides defaultProjectTrust always", () => {
		const { projectDir, agentDir } = setup();
		writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ defaultProjectTrust: "always" }));
		new ProjectTrustStore(agentDir).set(projectDir, false);
		expect(
			createStartupSettingsManager(projectDir, agentDir, undefined).settingsManager.getSessionDir(),
		).toBeUndefined();
	});

	it("honors an explicit trust override and an explicit distrust override", () => {
		const { projectDir, agentDir } = setup();
		expect(createStartupSettingsManager(projectDir, agentDir, true).settingsManager.getSessionDir()).toBe(
			join(root ?? "", "steered"),
		);
		new ProjectTrustStore(agentDir).set(projectDir, true);
		expect(createStartupSettingsManager(projectDir, agentDir, false).settingsManager.getSessionDir()).toBeUndefined();
	});
});
