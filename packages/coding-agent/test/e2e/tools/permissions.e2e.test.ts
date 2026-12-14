// Permission guard without a UI (`-p`): declarative deny/ask/allow rules from the user's settings.json, the permission
// modes, bypass and safe, the prompt switch and project trust. A call the guard stops never runs: the model gets the
// reason in the tool result and the disk is unchanged. With no UI an ask is a denial (docs/settings.md, saved rules).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type FakeLlm, startFakeLlm, toolCall } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { runTools } from "./helpers.ts";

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

const write = (name = "n.txt") => toolCall("write", { path: name, content: "x\n" });
const exists = (name: string): boolean => existsSync(join(box.work, name));
const NOT_RUN = "The whole call was rejected before it ran";

describe("deny rules", () => {
	test("T40 a deny rule blocks the call, beats an allow rule and leaves the disk unchanged", async () => {
		box.setSettings({ permissions: { deny: ["Write"], allow: ["Write"] } });
		const { results } = await runTools(box, llm, [write()]);
		expect(results[0]).toContain("Bloqueado por regra declarativa (Write)");
		expect(results[0]).toContain(NOT_RUN);
		expect(exists("n.txt")).toBe(false);
	});

	test("T41 a Bash(pattern) deny blocks matching commands only; the rest of Bash stays allowed", async () => {
		box.write("keep.txt", "keep\n");
		box.setSettings({ permissions: { deny: ["Bash(rm *)"], allow: ["Bash"] } });
		const { results } = await runTools(box, llm, [
			toolCall("bash", { command: "rm keep.txt" }),
			toolCall("bash", { command: "echo allowed > ok.txt" }),
		]);
		expect(results[0]).toContain("Bloqueado por regra declarativa (Bash(rm *))");
		expect(exists("keep.txt")).toBe(true);
		expect(exists("ok.txt")).toBe(true);
	});

	test("T42 a Read(path) deny blocks that file and not the others", async () => {
		box.write("secret.txt", "TOP-SECRET-BODY\n");
		box.write("open.txt", "OPEN-BODY\n");
		box.setSettings({ permissions: { deny: ["Read(secret.txt)"] } });
		const { results } = await runTools(box, llm, [
			toolCall("read", { path: "secret.txt" }),
			toolCall("read", { path: "open.txt" }),
		]);
		expect(results[0]).toContain("Bloqueado por regra declarativa (Read(secret.txt))");
		expect(results[0]).not.toContain("TOP-SECRET-BODY");
		expect(results[1]).toContain("OPEN-BODY");
	});

	test("T43 --bypass does not lift a deny rule", async () => {
		box.setSettings({ permissions: { deny: ["Write(n.txt)"] } });
		const { results } = await runTools(box, llm, [write()], ["--bypass"]);
		expect(results[0]).toContain("Bloqueado por regra declarativa (Write(n.txt))");
		expect(exists("n.txt")).toBe(false);
	});

	test("T44 --bypass does not lift the guard's own deny of a destructive command", async () => {
		// The target never exists, so even a guard bug could not delete anything.
		const { results } = await runTools(
			box,
			llm,
			[toolCall("bash", { command: `rm -rf ${join(box.root, "never-created")}` })],
			["--bypass"],
		);
		expect(results[0]).toContain("Bloqueado pelo guard: rm recursivo forçado");
	});
});

describe("ask without a UI", () => {
	test("T45 an allow rule lets the call through; the tools it does not cover are still refused", async () => {
		box.setSettings({ permissions: { allow: ["Write"] } });
		const { results } = await runTools(box, llm, [write(), toolCall("bash", { command: "echo no > b.txt" })]);
		expect(results[0]).toContain("Successfully wrote to n.txt");
		expect(results[1]).toContain("comando não comprovadamente seguro");
		expect(exists("n.txt")).toBe(true);
		expect(exists("b.txt")).toBe(false);
	});

	test("T46 with no rule the guard's own ask is a denial and the model sees why", async () => {
		const { results } = await runTools(box, llm, [write()]);
		expect(results[0]).toContain("Confirmação necessária (modo default): edição requer confirmação");
		expect(results[0]).toContain(NOT_RUN);
		expect(exists("n.txt")).toBe(false);
	});

	test("T47 an ask rule beats an allow rule and is a denial without a UI", async () => {
		box.setSettings({ permissions: { ask: ["Write"], allow: ["Write"] } });
		const { results } = await runTools(box, llm, [write()]);
		expect(results[0]).toContain("Confirmação necessária por regra declarativa (Write)");
		expect(exists("n.txt")).toBe(false);
	});

	test("T48 read-only commands and reads need no confirmation", async () => {
		box.write("a.txt", "alpha\n");
		const { results } = await runTools(box, llm, [
			toolCall("bash", { command: "ls" }),
			toolCall("read", { path: "a.txt" }),
		]);
		expect(results[0]).toContain("a.txt");
		expect(results[1]).toContain("1\talpha");
	});

	test("T49 --no-permission-prompts names the switch in the refusal", async () => {
		const { results } = await runTools(box, llm, [write()], ["--no-permission-prompts"]);
		expect(results[0]).toContain("Permission prompt suppressed (--no-permission-prompts)");
		expect(exists("n.txt")).toBe(false);
	});
});

describe("bypass and safe", () => {
	test("T50 --bypass approves what would have asked, ask rules included", async () => {
		box.setSettings({ permissions: { ask: ["Write"] } });
		const { results } = await runTools(
			box,
			llm,
			[write(), toolCall("bash", { command: "echo hi > b.txt" })],
			["--bypass"],
		);
		expect(results[0]).toContain("Successfully wrote to n.txt");
		expect(exists("b.txt")).toBe(true);
	});

	test("T51 NYCODE_BYPASS_PERMISSIONS=1 bypasses, and --safe overrides it", async () => {
		const env = { NYCODE_BYPASS_PERMISSIONS: "1" };
		const on = await runTools(box, llm, [write("on.txt")], [], env);
		expect(on.results[0]).toContain("Successfully wrote to on.txt");
		const off = await runTools(box, llm, [write("off.txt")], ["--safe"], env);
		expect(off.results[0]).toContain("Confirmação necessária");
		expect(exists("on.txt")).toBe(true);
		expect(exists("off.txt")).toBe(false);
	});

	test("T52 permissions.bypass in settings.json bypasses, and --safe overrides it", async () => {
		box.setSettings({ permissions: { bypass: true } });
		const on = await runTools(box, llm, [write("on.txt")]);
		expect(on.results[0]).toContain("Successfully wrote to on.txt");
		const off = await runTools(box, llm, [write("off.txt")], ["--safe"]);
		expect(off.results[0]).toContain("Confirmação necessária");
		expect(exists("off.txt")).toBe(false);
	});
});

describe("permission modes", () => {
	test("T53 dontAsk turns every ask into a denial and still allows read-only commands", async () => {
		box.write("a.txt", "alpha\n");
		const { results } = await runTools(
			box,
			llm,
			[write(), toolCall("bash", { command: "ls" })],
			["--permission-mode", "dontAsk"],
		);
		expect(results[0]).toContain("Denied in dontAsk mode: edição requer confirmação");
		expect(results[1]).toContain("a.txt");
		expect(exists("n.txt")).toBe(false);
	});

	test("T54 acceptEdits writes inside the project but still refuses an unproven shell command", async () => {
		const { results } = await runTools(
			box,
			llm,
			[write(), toolCall("bash", { command: "echo hi > b.txt" })],
			["--permission-mode", "acceptEdits"],
		);
		expect(results[0]).toContain("Successfully wrote to n.txt");
		expect(results[1]).toContain("Confirmação necessária (modo acceptEdits)");
		expect(exists("b.txt")).toBe(false);
	});

	test("T55 plan mode blocks a write to a code file", async () => {
		const { results } = await runTools(box, llm, [write()], ["--permission-mode", "plan"]);
		expect(results[0]).toContain("Plan mode: write blocked");
		expect(exists("n.txt")).toBe(false);
	});
});

describe("project trust", () => {
	const projectAllow = () => box.write(".nycode/settings.json", JSON.stringify({ permissions: { allow: ["Write"] } }));

	test("T56 a project settings.json allow rule is ignored while the project is untrusted (default ask, no UI)", async () => {
		projectAllow();
		const { results } = await runTools(box, llm, [write()]);
		expect(results[0]).toContain("Confirmação necessária");
		expect(exists("n.txt")).toBe(false);
	});

	test("T57 --approve trusts the project for the run and its allow rule applies", async () => {
		projectAllow();
		const { results } = await runTools(box, llm, [write()], ["--approve"]);
		expect(results[0]).toContain("Successfully wrote to n.txt");
	});

	test("T58 defaultProjectTrust always trusts without a flag; --no-approve overrides it", async () => {
		box.setSettings({ defaultProjectTrust: "always" });
		projectAllow();
		const trusted = await runTools(box, llm, [write("t.txt")]);
		expect(trusted.results[0]).toContain("Successfully wrote to t.txt");
		const refused = await runTools(box, llm, [write("r.txt")], ["--no-approve"]);
		expect(refused.results[0]).toContain("Confirmação necessária");
		expect(exists("r.txt")).toBe(false);
		expect(readFileSync(join(box.work, "t.txt"), "utf8")).toBe("x\n");
	});
});
