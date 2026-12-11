// Permission prompts over RPC (docs/rpc-extension-ui.md): a call that needs confirmation emits an
// `extension_ui_request` on stdout and the client's `extension_ui_response` decides. Native asks use a `select` with
// "Permitir / Permitir nesta sessão / Permitir sempre (neste projeto) / Negar"; an ask the guard cannot turn into a saved
// rule (a declarative ask rule, the home directory, an untrusted project) uses a `confirm`.
// NYCODE_FOLHA=0 keeps the built-in confirm card (extension `folha`) out of the way where a scenario needs `confirm`.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type CliProcess, spawnCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;
let proc: CliProcess;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	await proc?.close();
	box.cleanup();
	await llm.close();
});

type Rec = Record<string, unknown>;
const isDialog = (r: Rec): boolean =>
	r.type === "extension_ui_request" && (r.method === "select" || r.method === "confirm");
const NO_FOLHA = { NYCODE_FOLHA: "0" };
const exists = (name: string): boolean => existsSync(join(box.work, name));
const toolEnd = (records: Rec[]): Rec | undefined => records.find((r) => r.type === "tool_execution_end");

/** Sends a prompt, answers the first permission dialog with `answer(request)` and waits for the run to settle. */
async function promptAnswering(p: CliProcess, answer: (request: Rec) => Rec, message = "go") {
	const from = p.records.length;
	p.send({ type: "prompt", message, id: "e2e-prompt" });
	const request = await p.waitForRecord("permission dialog", isDialog, 30_000, from);
	p.send({ type: "extension_ui_response", id: request.id, ...answer(request) });
	await p.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
	return { request, records: p.records.slice(from) };
}

const writeCall = () => toolCall("write", { path: "n.txt", content: "x\n" });

describe("native ask: select dialog", () => {
	beforeEach(() => {
		proc = startRpc(box).proc;
	});

	test("T59 asks with the four options and the rule it would save; Permitir runs the call", async () => {
		llm.script(writeCall(), reply("ALL-DONE"));
		const { request, records } = await promptAnswering(proc, () => ({ value: "Permitir" }));
		expect(request).toMatchObject({
			method: "select",
			options: ["Permitir", "Permitir nesta sessão", "Permitir sempre (neste projeto)", "Negar"],
		});
		expect(String(request.title)).toContain("Allow write?");
		expect(String(request.title)).toContain(`Rule: Write(/${join(box.work, "n.txt")})`);
		expect(toolEnd(records)).toMatchObject({ toolName: "write", isError: false });
		expect(readFileSync(join(box.work, "n.txt"), "utf8")).toBe("x\n");
		expect(llm.turns()).toHaveLength(2);
	});

	test.each([
		["Negar", { value: "Negar" }],
		["a cancelled dialog", { cancelled: true }],
		["a confirm-shaped answer", { confirmed: true }],
	])("T60 %s refuses the call, writes nothing and ends the run without another model request", async (_name, answer) => {
		llm.script(writeCall(), reply("MUST-NOT-BE-REQUESTED"));
		const { records } = await promptAnswering(proc, () => answer);
		expect(toolEnd(records)).toMatchObject({ toolName: "write", isError: true });
		expect(JSON.stringify(toolEnd(records))).toContain("Confirmação necessária (modo default)");
		expect(exists("n.txt")).toBe(false);
		expect(llm.turns()).toHaveLength(1);
		expect(records.at(-1)).toMatchObject({ type: "agent_settled", aborted: false });
	});

	test("T61 Permitir nesta sessão approves an identical later call without another dialog", async () => {
		const call = toolCall("bash", { command: "echo hi >> made.txt" });
		llm.script(call, call, reply("ALL-DONE"));
		const { records } = await promptAnswering(proc, () => ({ value: "Permitir nesta sessão" }));
		expect(records.filter(isDialog)).toHaveLength(1);
		expect(llm.turns()).toHaveLength(3);
		expect(readFileSync(join(box.work, "made.txt"), "utf8")).toBe("hi\nhi\n");
		expect(exists(".nycode/settings.local.json")).toBe(false); // kept in memory only
	});

	test("T62 Permitir sempre saves the rule in the project's .nycode/settings.local.json", async () => {
		llm.script(writeCall(), reply("ALL-DONE"));
		await promptAnswering(proc, () => ({ value: "Permitir sempre (neste projeto)" }));
		const saved: unknown = JSON.parse(readFileSync(join(box.work, ".nycode", "settings.local.json"), "utf8"));
		expect(saved).toMatchObject({ permissions: { allow: [`Write(/${join(box.work, "n.txt")})`] } });
		expect(readFileSync(join(box.work, "n.txt"), "utf8")).toBe("x\n");
	});
});

describe("ask the guard cannot save as a rule: confirm dialog", () => {
	test("T63 a declarative ask rule asks with confirm; confirmed:true runs the call", async () => {
		box.setSettings({ permissions: { ask: ["Write"] } });
		proc = startRpc(box, [], NO_FOLHA).proc;
		llm.script(writeCall(), reply("ALL-DONE"));
		const { request } = await promptAnswering(proc, () => ({ confirmed: true }));
		expect(request).toMatchObject({ method: "confirm", title: "Allow write?" });
		expect(String(request.message)).toContain("Confirmação necessária por regra declarativa (Write)");
		expect(readFileSync(join(box.work, "n.txt"), "utf8")).toBe("x\n");
		expect(llm.turns()).toHaveLength(2);
	});

	test("T64 confirmed:false refuses the call and ends the run", async () => {
		box.setSettings({ permissions: { ask: ["Write"] } });
		proc = startRpc(box, [], NO_FOLHA).proc;
		llm.script(writeCall(), reply("MUST-NOT-BE-REQUESTED"));
		const { records } = await promptAnswering(proc, () => ({ confirmed: false }));
		expect(toolEnd(records)).toMatchObject({ toolName: "write", isError: true });
		expect(exists("n.txt")).toBe(false);
		expect(llm.turns()).toHaveLength(1);
	});

	test("T65 the home directory is never a project: confirm without a rule to save", async () => {
		proc = spawnCli(box, ["--mode", "rpc", "--session-dir", box.sessions], { cwd: box.home, env: NO_FOLHA });
		llm.script(writeCall(), reply("ALL-DONE"));
		const { request } = await promptAnswering(proc, () => ({ confirmed: true }));
		expect(request).toMatchObject({ method: "confirm" });
		expect(String(request.message)).not.toContain("Rule:");
		expect(readFileSync(join(box.home, "n.txt"), "utf8")).toBe("x\n");
	});

	test("T66 an untrusted project gets confirm; --approve makes it a trusted one with the select dialog", async () => {
		box.write(".nycode/settings.json", "{}");
		proc = startRpc(box, [], NO_FOLHA).proc;
		llm.script(writeCall());
		const untrusted = await promptAnswering(proc, () => ({ confirmed: false }));
		expect(untrusted.request.method).toBe("confirm");
		await proc.close();
		proc = startRpc(box, ["--approve"], NO_FOLHA).proc;
		llm.script(writeCall());
		const trusted = await promptAnswering(proc, () => ({ value: "Negar" }));
		expect(trusted.request.method).toBe("select");
	});

	// Documented: a dialog method emits an extension_ui_request (docs/rpc-extension-ui.md). Regression guard for
	// d32649d97: the folha confirm card (extension sheet-dialogs) answered false at once outside the TUI, so a declarative
	// ask rule was refused with no request on stdout. Waiting for either record fails at once instead of at the timeout.
	test("T67 with the default extensions a declarative ask rule over RPC emits a confirm; confirmed:false refuses", async () => {
		box.setSettings({ permissions: { ask: ["Write"] } });
		proc = startRpc(box).proc;
		llm.script(writeCall(), reply("MUST-NOT-BE-REQUESTED"));
		const from = proc.records.length;
		proc.send({ type: "prompt", message: "go", id: "e2e-prompt" });
		const first = await proc.waitForRecord(
			"dialog or settled",
			(r) => isDialog(r) || r.type === "agent_settled",
			30_000,
			from,
		);
		expect(first).toMatchObject({ type: "extension_ui_request", method: "confirm" });
		proc.send({ type: "extension_ui_response", id: first.id, confirmed: false });
		await proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
		expect(toolEnd(proc.records.slice(from))).toMatchObject({ toolName: "write", isError: true });
		expect(exists("n.txt")).toBe(false);
		expect(llm.turns()).toHaveLength(1);
	});
});
