// Settings precedence (docs/settings.md, docs/configuration.md): agent-dir settings, project `.nycode/settings.json`
// (loaded only for a trusted project, `defaultProjectTrust` or --approve) and CLI flags, read from the model the
// request carries and from `nycode config explain`. Broken settings warn and fall back to the defaults.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { writePackage } from "./helpers.ts";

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

/** The model id the request of `nycode -p hi` carries. */
async function startupModel(args: string[] = []) {
	llm.script(reply("ACK"));
	const run = await runCli(box, [...args, "-p", "hi"]);
	const body = llm.turns().at(-1)?.body;
	return { run, model: body?.model };
}

const project = (settings: Record<string, unknown>) => box.write(".nycode/settings.json", JSON.stringify(settings));

describe("agent directory, project and flag precedence", () => {
	beforeEach(() => {
		box.setSettings({ defaultModel: "m2" });
		project({ defaultModel: "mcost" });
	});

	test.each([
		["an untrusted project (default `ask`, no UI) is ignored", {}, [], "m2"],
		["defaultProjectTrust always loads it and the project wins", { defaultProjectTrust: "always" }, [], "mcost"],
		["defaultProjectTrust never ignores it", { defaultProjectTrust: "never" }, [], "m2"],
		["--approve trusts it for the run", {}, ["--approve"], "mcost"],
		["--no-approve beats defaultProjectTrust always", { defaultProjectTrust: "always" }, ["--no-approve"], "m2"],
		["--model beats both settings files", { defaultProjectTrust: "always" }, ["--model", "tiny"], "tiny"],
	] as const)("%s", async (_name, agent, args, expected) => {
		box.setSettings({ defaultModel: "m2", ...agent });
		const { run, model } = await startupModel([...args]);
		expect(run.code, run.stderr).toBe(0);
		expect(model).toBe(expected);
	});

	test("defaultProjectTrust is read from the agent directory only: a project `never` does not stop the project", async () => {
		box.setSettings({ defaultModel: "m2", defaultProjectTrust: "always" });
		project({ defaultModel: "mcost", defaultProjectTrust: "never" });
		expect((await startupModel()).model).toBe("mcost");
	});

	test("list combines the packages of both files for a trusted project and shows only the user's otherwise", async () => {
		const first = writePackage(box, "pkg-user");
		const second = writePackage(box, "pkg-project");
		await runCli(box, ["install", "./pkg-user"]);
		await runCli(box, ["install", "./pkg-project", "-l", "--approve"]);
		const untrusted = await runCli(box, ["list"]);
		expect(untrusted.stdout).toContain(first);
		expect(untrusted.stdout).not.toContain(second);
		const trusted = await runCli(box, ["list", "--approve"]);
		expect(trusted.stdout).toContain(first);
		expect(trusted.stdout).toContain(second);
	});
});

describe("config explain", () => {
	test("reports the file each effective value comes from and warns about an unknown key", async () => {
		box.setSettings({ defaultModel: "m2", bogusKey: 1 });
		project({ defaultModel: "mcost" });
		const run = await runCli(box, ["config", "explain", "--json", "--approve"]);
		expect(run.code, run.stderr).toBe(0);
		const report = JSON.parse(run.stdout) as {
			entries: { key: string; value: unknown; source: string }[];
			diagnostics: string[];
		};
		const entry = (key: string) => report.entries.find((e) => e.key === key);
		expect(entry("defaultModel")).toMatchObject({
			value: "mcost",
			source: `project:${box.work}/.nycode/settings.json`,
		});
		expect(entry("defaultProvider")).toMatchObject({ value: "fake", source: `global:${box.agentDir}/settings.json` });
		expect(entry("editorMode")).toMatchObject({ source: "default" });
		expect(report.diagnostics.join("\n")).toContain('Unknown setting "bogusKey"');

		const untrusted = JSON.parse((await runCli(box, ["config", "explain", "--json"])).stdout) as typeof report;
		expect(untrusted.entries.find((e) => e.key === "defaultModel")).toMatchObject({ value: "m2" });
	});
});

describe("invalid settings", () => {
	test("a broken agent settings.json warns on stderr and the defaults apply", async () => {
		box.writeAgent("settings.json", "{broken json");
		const { run, model } = await startupModel();
		expect(run.code, run.stderr).toBe(0);
		expect(run.stderr).toContain(`Warning: Invalid settings file ${box.agentDir}/settings.json`);
		expect(model).toBe("m1"); // first model of the sandbox's models.json, not a configured default
		expect(run.stdout).toContain("ACK");
	});

	test("a settings file that is not a JSON object warns the same way", async () => {
		box.writeAgent("settings.json", "[1, 2]");
		const { run } = await startupModel();
		expect(run.code, run.stderr).toBe(0);
		expect(run.stderr).toContain("Settings file must contain a JSON object");
	});

	test("a broken project settings.json warns and leaves the agent settings in force", async () => {
		box.setSettings({ defaultModel: "m2", defaultProjectTrust: "always" });
		box.write(".nycode/settings.json", "{broken");
		const { run, model } = await startupModel();
		expect(run.code, run.stderr).toBe(0);
		expect(run.stderr).toContain(`Warning: Invalid settings file ${box.work}/.nycode/settings.json`);
		expect(model).toBe("m2");
	});
});
