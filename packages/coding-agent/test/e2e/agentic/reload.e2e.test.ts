// User extensions in <agentDir>/extensions: a command registered by one answers over RPC, ctx.reload() (what /reload
// runs) picks up an edited file, and a broken file never takes the live session down. (/reload itself is a TUI built-in.)
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import { notifications, type Rec, agenticTest as test } from "./helpers.ts";

const command = (name: string): string =>
	`export default function (nycode) {\n  nycode.registerCommand("${name}", { description: "e2e ${name}", handler: async (args, ctx) => { ctx.ui.notify("${name.toUpperCase()}-RAN " + args, "info"); } });\n}\n`;
const RELOADER =
	'export default function (nycode) {\n  nycode.registerCommand("reload-runtime", { description: "reload", handler: async (args, ctx) => { await ctx.reload(); return; } });\n}\n';

const commandNames = async (rpc: Rpc): Promise<string[]> =>
	(((await rpc.request({ type: "get_commands" })).data as Rec).commands as Rec[]).map((c) => String(c.name));

test("E1-9 a user extension command answers over RPC; after the file is edited and reloaded the new command answers", async ({
	box,
	startRpcWith,
}) => {
	box.writeAgent("extensions/hello.js", command("hello1"));
	box.writeAgent("extensions/reloader.js", RELOADER);
	const rpc = startRpcWith();
	expect(await commandNames(rpc)).toContain("hello1");
	await rpc.prompt("/hello1 a");
	expect(notifications(rpc.proc.records)).toContain("HELLO1-RAN a");

	box.writeAgent("extensions/hello.js", command("hello2"));
	await rpc.prompt("/reload-runtime");
	const names = await commandNames(rpc);
	expect(names).toContain("hello2");
	expect(names).not.toContain("hello1");
	await rpc.prompt("/hello2 b");
	expect(notifications(rpc.proc.records)).toContain("HELLO2-RAN b");
});

test("E1-9 an extension with a syntax error at reload drops only itself: the session keeps serving prompts", async ({
	llm,
	box,
	startRpcWith,
}) => {
	box.writeAgent("extensions/hello.js", command("hello1"));
	box.writeAgent("extensions/reloader.js", RELOADER);
	const rpc = startRpcWith();
	expect(await commandNames(rpc)).toContain("hello1");
	box.writeAgent("extensions/hello.js", "export default function (nycode) {{{\n");
	await rpc.prompt("/reload-runtime");
	const names = await commandNames(rpc);
	expect(names).toContain("reload-runtime");
	expect(names).not.toContain("hello1");
	llm.script(reply("STILL-ALIVE"));
	await rpc.prompt("ping");
	expect(await rpc.request({ type: "get_last_assistant_text" })).toMatchObject({ data: { text: "STILL-ALIVE" } });
});

test("E1-9 an extension with a syntax error at startup stops the run with exit 1, naming the file and the -ne hint", async ({
	llm,
	box,
}) => {
	box.writeAgent("extensions/hello.js", "export default function (nycode) {{{\n");
	llm.script(reply("MUST-NOT-BE-REQUESTED"));
	const run = await runCli(box, ["-p", "ping"]);
	expect(run.code).toBe(1);
	expect(run.stderr).toContain('Failed to load extension "');
	expect(run.stderr).toContain("hello.js");
	expect(run.stderr).toContain("nycode -ne");
	expect(llm.requests).toHaveLength(0);
	// -ne skips the extension and the run goes on.
	const skipped = await runCli(box, ["-ne", "-p", "ping"]);
	expect(skipped.code, skipped.stderr).toBe(0);
});
