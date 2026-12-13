import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { validateSettingsKeys } from "../../../src/core/settings/settings-explain.ts";
import { SettingsManager } from "../../../src/core/settings/settings-manager.ts";

// Keys that older versions migrated (queueMode, websockets, retry.maxDelayMs, the skills object) are no longer read:
// the file still loads without an error and every getter answers its default.
describe("settings keys that are no longer read", () => {
	let tempDir: string;
	let agentDir: string;
	let projectDir: string;

	beforeEach(() => {
		tempDir = mkdtempSync(join(tmpdir(), "nycode-settings-removed-keys-"));
		agentDir = join(tempDir, "agent");
		projectDir = join(tempDir, "project");
		mkdirSync(agentDir);
		mkdirSync(join(projectDir, ".nycode"), { recursive: true });
	});

	afterEach(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	function load(settings: unknown): SettingsManager {
		writeFileSync(join(agentDir, "settings.json"), JSON.stringify(settings));
		return SettingsManager.create(projectDir, agentDir);
	}

	it("warns Unknown setting for each removed key", () => {
		const warnings = validateSettingsKeys({ queueMode: "all", websockets: true, retry: { maxDelayMs: 1 } }, "global");

		expect(warnings.map((w) => w.message)).toEqual([
			expect.stringMatching(/^Unknown setting "queueMode"/),
			expect.stringMatching(/^Unknown setting "websockets"/),
			expect.stringMatching(/^Unknown setting "retry\.maxDelayMs"/),
		]);
	});

	it("forceHotReloadPrompt (Q12): a settings.json that still holds it loads without an error and only warns Unknown setting", () => {
		const manager = load({ forceHotReloadPrompt: true });

		expect(manager.drainErrors()).toEqual([]);
		expect(validateSettingsKeys({ forceHotReloadPrompt: true }, "global").map((w) => w.message)).toEqual([
			expect.stringMatching(/^Unknown setting "forceHotReloadPrompt"/),
		]);
	});

	it("ignores queueMode: the steering mode is the default", () => {
		const manager = load({ queueMode: "all" });

		expect(manager.drainErrors()).toEqual([]);
		expect(manager.getSteeringMode()).toBe("one-at-a-time");
	});

	it("ignores websockets: the transport is the default", () => {
		const manager = load({ websockets: true });

		expect(manager.drainErrors()).toEqual([]);
		expect(manager.getTransport()).toBe("auto");
	});

	it("ignores retry.maxDelayMs: the provider retry delay is the default and the other retry keys still apply", () => {
		const manager = load({ retry: { maxDelayMs: 1000, maxRetries: 3 } });

		expect(manager.drainErrors()).toEqual([]);
		expect(manager.getProviderRetrySettings().maxRetryDelayMs).toBe(60000);
		expect(manager.getRetrySettings().maxRetries).toBe(3);
	});

	it("ignores a skills object: no skill paths and skill commands stay enabled", () => {
		const manager = load({ skills: { enableSkillCommands: false, customDirectories: ["./skills"] } });

		expect(manager.drainErrors()).toEqual([]);
		expect(manager.getSkillPaths()).toEqual([]);
		expect(manager.getEnableSkillCommands()).toBe(true);
		expect(manager.getGlobalSettings().skills).toBeUndefined();
	});

	it.each([
		["a string", "./skills"],
		["null", null],
	])("ignores skills given as %s", (_name, skills) => {
		const manager = load({ skills });

		expect(manager.drainErrors()).toEqual([]);
		expect(manager.getSkillPaths()).toEqual([]);
	});

	it("still reads skills given as a list of paths", () => {
		const manager = load({ skills: ["./skills", "/abs/skills"] });

		expect(manager.getSkillPaths()).toEqual(["./skills", "/abs/skills"]);
	});

	it("saves another setting without failing on the old keys", async () => {
		const manager = load({ queueMode: "all", websockets: true, skills: { customDirectories: ["./skills"] } });

		manager.setSteeringMode("all");
		await manager.flush();

		expect(manager.drainErrors()).toEqual([]);
		const saved = JSON.parse(readFileSync(join(agentDir, "settings.json"), "utf-8")) as Record<string, unknown>;
		expect(saved.steeringMode).toBe("all");
		expect(saved.skills).toBeUndefined();
	});
});
