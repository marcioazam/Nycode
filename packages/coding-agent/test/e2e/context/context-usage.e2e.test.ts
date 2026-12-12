// Context accounting and the optional providers: /context (context-usage), /contexto (compaction-controls),
// the status line command (status-line) and the offline negative of llama.cpp, devin and antigravity-acp.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import { fakeProviders, type Sandbox } from "../support/sandbox.ts";
import { command, test, withRpc } from "./helpers.ts";

test("F2-22 /context reports usage by part from the last request, the three views and the injections; a bad view prints the usage", async ({
	llm,
	box,
}) => {
	llm.script(reply("first answer"));
	await withRpc(box, async (rpc) => {
		await rpc.prompt("hello there");
		const requests = llm.requests.length;
		const [window] = await command(rpc, "/context window");
		expect(window).toMatch(/^Context usage\n {2}Used: {3}\d+ tokens \(/);
		expect(window).toContain("Window: 64,000 tokens");
		for (const part of ["System:", "Project docs:", "Tools (built-in):", "User messages:", "Compaction reserve:"]) {
			expect(window, part).toContain(part);
		}
		expect(window).toMatch(/Map \(window\): [A-Z·]+/);
		expect((await command(rpc, "/context fit"))[0]).toMatch(/Map \(fit\): [A-Z]+/);
		const [injections] = await command(rpc, "/context injections");
		expect(injections).toMatch(/^Context injections\n {2}Prompt sections:\n/);
		expect(injections).toContain("ponytail:");
		expect(await command(rpc, "/context zzz")).toEqual(["Usage: /context [window|fit|injections]"]);
		expect(llm.requests).toHaveLength(requests); // none of them asks the model
	});
});

/** models.json whose `fake/m1` has a 1M-token window, so a /contexto limit fits under it. */
function withBigWindow(box: Sandbox, url: string): void {
	const providers = fakeProviders({ url } as Parameters<typeof fakeProviders>[0]) as {
		fake: { models: { id: string; contextWindow?: number }[] };
	};
	for (const model of providers.fake.models) if (model.id === "m1") model.contextWindow = 1_000_000;
	box.writeAgent("models.json", `${JSON.stringify({ providers })}\n`);
}

test("F2-23 /contexto <N|Nk|padrao> sets the session's compaction limit within [default, window), saves it in the session and restores it on --continue", async ({
	llm,
	box,
}) => {
	withBigWindow(box, llm.url);
	llm.script(reply("a"));
	await withRpc(box, async (rpc) => {
		expect((await command(rpc, "/contexto"))[0]).toBe(
			"Compacta em 250k de 1000k. Uso: /contexto 400k | 600000 | padrao (atual: limite desta sessão)",
		);
		expect(await command(rpc, "/contexto 100k")).toEqual([
			"Valor inválido (mínimo 250k). Uso: /contexto 400k | 600000 | padrao (atual: limite desta sessão)",
		]);
		expect(await command(rpc, "/contexto abc")).toHaveLength(1);
		expect(await command(rpc, "/contexto 1000k")).toEqual(["1000k ≥ janela do modelo (1000k): use até 999k"]);
		expect(await command(rpc, "/contexto 400k")).toEqual([
			"Compactação automática desta sessão: a partir de 400k tokens (gravado na sessão)",
		]);
		expect((await command(rpc, "/contexto"))[0]).toContain("Compacta em 400k de 1000k.");
		await rpc.prompt("persist the session"); // a session file is written once the first answer is in
	});
	llm.script(reply("a"));
	await withRpc(
		box,
		async (rpc) => {
			expect((await command(rpc, "/contexto"))[0]).toContain("Compacta em 400k de 1000k."); // restored from the session
			expect((await command(rpc, "/contexto padrao"))[0]).toContain("a partir de 250k tokens");
		},
		["--continue"],
	);
});

test("F2-24 status-line: a statusLine command gets the session JSON on stdin and its output becomes the footer status (RPC setStatus)", async ({
	llm,
	box,
}) => {
	box.setSettings({ statusLine: { type: "command", command: "cat >status-input.json; echo SL-MARK-OK" } });
	llm.script(reply("a"));
	await withRpc(box, async (rpc) => {
		const records = await rpc.prompt("hello");
		const statuses = (rpcRecords: typeof records) =>
			rpcRecords
				.filter(
					(r) => r.type === "extension_ui_request" && r.method === "setStatus" && r.statusKey === "nycode-status",
				)
				.map((r) => String(r.statusText));
		await rpc.proc.waitForRecord(
			"status line output",
			(r) => r.method === "setStatus" && String(r.statusText).includes("SL-MARK-OK"),
			15_000,
			0,
		);
		expect(statuses(rpc.proc.records).some((s) => s.includes("SL-MARK-OK"))).toBe(true);
	});
	const input = JSON.parse(readFileSync(join(box.work, "status-input.json"), "utf8")) as Record<string, unknown>;
	expect(input).toMatchObject({
		hook_event_name: "Status",
		cwd: box.work,
		model: { id: "m1", provider: "fake" },
		context_window: { context_window_size: 64000 },
	});
});

test("F2-25 llama.cpp, devin and antigravity-acp stay out of a session without their CLIs: not in --list-models, the session still answers", async ({
	llm,
	box,
}) => {
	for (const search of ["llama", "devin", "antigravity", "windsurf"]) {
		const run = await runCli(box, ["--list-models", search]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toBe(`No models matching "${search}"\n`);
	}
	llm.script(reply("STILL-UP"));
	const run = await runCli(box, ["-p", "hi"]);
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("STILL-UP");
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/llama")).toEqual(["/llama is available in interactive mode"]);
		const [devin] = await command(rpc, "/devin-status");
		expect(devin).toContain("CLI: not found (optional;");
		expect(devin).toContain("Auth: not signed in.");
		const [acp] = await command(rpc, "/antigravity-acp");
		expect(acp).toContain("Antigravity server: Google Antigravity ACP server is not installed.");
		expect(acp).toContain("Authentication: missing");
	});
});
