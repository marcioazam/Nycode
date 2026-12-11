// Package and maintenance subcommands (docs/cli.md "Package commands"): install, remove/uninstall, list, update,
// doctor and purge, run offline in a sandbox HOME with a local package directory as the source.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { commandNames, sessionFiles, writePackage } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const packages = (path: string): string[] => {
	const settings = JSON.parse(readFileSync(path, "utf8")) as { packages?: string[] };
	return settings.packages ?? [];
};
const globalSettings = () => join(box.agentDir, "settings.json");
const projectSettings = () => join(box.work, ".nycode", "settings.json");

describe("install, list and remove", () => {
	test("install records the package, list shows it, its extension loads, remove undoes all three", async () => {
		const pkg = writePackage(box);
		const install = await runCli(box, ["install", "./pkg"]);
		expect(install.code, install.stderr).toBe(0);
		expect(install.stdout).toContain("Installed ./pkg");
		const [entry] = packages(globalSettings());
		expect(packages(globalSettings())).toHaveLength(1);
		expect(resolve(box.agentDir, entry as string)).toBe(pkg);

		const list = await runCli(box, ["list"]);
		expect(list.code, list.stderr).toBe(0);
		expect(list.stdout).toContain("User packages:");
		expect(list.stdout).toContain(pkg);
		expect(await commandNames(box)).toContain("pkgcmd");

		const remove = await runCli(box, ["remove", "./pkg"]);
		expect(remove.code, remove.stderr).toBe(0);
		expect(remove.stdout).toContain("Removed ./pkg");
		expect(packages(globalSettings())).toEqual([]);
		expect((await runCli(box, ["list"])).stdout).toContain("No packages installed.");
		expect(await commandNames(box)).not.toContain("pkgcmd");
	});

	test("uninstall is an alias of remove", async () => {
		writePackage(box);
		await runCli(box, ["install", "./pkg"]);
		const run = await runCli(box, ["uninstall", "./pkg"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("Removed ./pkg");
		expect(packages(globalSettings())).toEqual([]);
	});

	test("install without a source, with a missing path, and remove of an unknown package exit 1 and change nothing", async () => {
		const before = readFileSync(globalSettings(), "utf8");
		const none = await runCli(box, ["install"]);
		expect(none.code).toBe(1);
		expect(`${none.stdout}${none.stderr}`).toContain("Missing install source");
		const missing = await runCli(box, ["install", "./nonexistent"]);
		expect(missing.code).toBe(1);
		expect(`${missing.stdout}${missing.stderr}`).toContain("Path does not exist");
		const unknown = await runCli(box, ["remove", "./never-installed"]);
		expect(unknown.code).toBe(1);
		expect(`${unknown.stdout}${unknown.stderr}`).toContain("No matching package found");
		expect(readFileSync(globalSettings(), "utf8")).toBe(before);
	});

	test("-l installs into the project settings only, and removing there needs --approve", async () => {
		writePackage(box);
		const install = await runCli(box, ["install", "./pkg", "-l"]);
		expect(install.code, install.stderr).toBe(0);
		expect(packages(projectSettings())).toEqual(["../pkg"]);
		expect(packages(globalSettings())).toEqual([]);

		const denied = await runCli(box, ["remove", "./pkg", "-l"]);
		expect(denied.code).toBe(1);
		expect(`${denied.stdout}${denied.stderr}`).toContain("not trusted");
		expect(packages(projectSettings())).toEqual(["../pkg"]);

		const approved = await runCli(box, ["remove", "./pkg", "-l", "--approve"]);
		expect(approved.code, approved.stderr).toBe(0);
		expect(packages(projectSettings())).toEqual([]);
	});
});

describe("update", () => {
	test("--models refreshes the bundled catalogs and --extensions skips the network offline", async () => {
		const models = await runCli(box, ["update", "--models"]);
		expect(models.code, models.stderr).toBe(0);
		expect(models.stdout).toContain("Model catalogs refreshed");
		const extensions = await runCli(box, ["update", "--extensions"]);
		expect(extensions.code, extensions.stderr).toBe(0);
		expect(extensions.stdout).toContain("offline mode");
	});

	test("an unknown package and a self update with no release information exit 1", async () => {
		const unknown = await runCli(box, ["update", "nonexistent"]);
		expect(unknown.code).toBe(1);
		expect(`${unknown.stdout}${unknown.stderr}`).toContain("No matching package found");
		const self = await runCli(box, ["update", "self"]);
		expect(self.code).toBe(1);
		expect(`${self.stdout}${self.stderr}`).toContain("Could not determine latest");
	});
});

describe("doctor", () => {
	test("a clean sandbox reports ok in text and JSON with exit 0", async () => {
		const text = await runCli(box, ["doctor"]);
		expect(text.code, text.stderr).toBe(0);
		expect(text.stdout).toContain("healthy");
		const json = JSON.parse((await runCli(box, ["doctor", "--json"])).stdout) as {
			ok: boolean;
			checks: { name: string; ok: boolean }[];
		};
		expect(json.ok).toBe(true);
		expect(json.checks.find((c) => c.name === "settings")).toMatchObject({ ok: true });
	});

	test("a broken settings.json fails the settings check and the run with exit 1", async () => {
		box.writeAgent("settings.json", "{broken");
		const run = await runCli(box, ["doctor", "--json"]);
		expect(run.code).toBe(1);
		const json = JSON.parse(run.stdout) as { ok: boolean; checks: { name: string; ok: boolean; message: string }[] };
		expect(json.ok).toBe(false);
		expect(json.checks.find((c) => c.name === "settings")).toMatchObject({ ok: false });
		expect((await runCli(box, ["doctor"])).code).toBe(1);
	});
});

describe("purge", () => {
	test("--dry-run lists the session and keeps it, --older-than keeps a fresh one, --yes removes it", async () => {
		llm.script(reply("PURGE-ME"));
		expect((await runCli(box, ["-p", "make a session"])).code).toBe(0);
		const [file] = sessionFiles(box);
		expect(sessionFiles(box)).toHaveLength(1);

		const dry = await runCli(box, ["purge", "--dry-run"]);
		expect(dry.code, dry.stderr).toBe(0);
		expect(dry.stdout).toContain("would remove 1 item(s)");
		expect(dry.stdout).toContain(file as string);
		expect(existsSync(file as string)).toBe(true);

		const young = await runCli(box, ["purge", "--older-than", "1d", "--dry-run"]);
		expect(young.stdout).toContain("no matching local files");

		const purge = await runCli(box, ["purge", "--yes"]);
		expect(purge.code, purge.stderr).toBe(0);
		expect(purge.stdout).toContain("Purged 1 item(s)");
		expect(existsSync(file as string)).toBe(false);
		expect((await runCli(box, ["purge", "--yes"])).stdout).toContain("Nothing to purge");
	});

	test("a malformed --older-than exits 1 and removes nothing", async () => {
		llm.script(reply("KEEP-ME"));
		await runCli(box, ["-p", "make a session"]);
		for (const value of ["xx", "0m", "5"]) {
			const run = await runCli(box, ["purge", "--older-than", value, "--yes"]);
			expect(run.code, value).toBe(1);
			expect(`${run.stdout}${run.stderr}`).toContain("Expected <N>d, <N>h, or <N>m");
		}
		expect(sessionFiles(box)).toHaveLength(1);
	});
});
