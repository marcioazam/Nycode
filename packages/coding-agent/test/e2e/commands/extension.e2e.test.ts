// Extension slash commands without a terminal, driven over RPC (`prompt "/name args"` answers disposition "handled" and
// reports through `notify`): the permission aliases, /bypass, /redo, /reset, /team, the UI preference commands, the
// ponytail skill aliases and the provider status commands with a fake CLI. The TUI-only paths are in extension-2.
import { chmodSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect } from "vitest";
import { agenticTest as test } from "../agentic/helpers.ts";
import { command, notices } from "../context/helpers.ts";
import { dataOf } from "../sessions/session-helpers.ts";
import { runCli } from "../support/cli.ts";
import { lastUserText, reply, systemText, toolCall, toolNames } from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import type { Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";

type Rec = Record<string, unknown>;

/** Sends a slash command that starts a model turn (the command is "handled" at once, its turn follows) and waits for it. */
async function runCommand(rpc: Rpc, text: string): Promise<Rec[]> {
	const from = rpc.proc.records.length;
	const response = await rpc.request({ type: "prompt", message: text });
	if (response.success !== true) throw new Error(`prompt refused: ${JSON.stringify(response)}`);
	await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
	return rpc.proc.records.slice(from);
}

const isDialog = (r: Rec): boolean => r.type === "extension_ui_request" && r.method === "select";

/** Writes an executable shell script and returns its path. */
function script(box: Sandbox, relative: string, body: string): string {
	const path = box.write(relative, `#!/bin/sh\n${body}\n`);
	chmodSync(path, 0o755);
	return path;
}

describe.concurrent("/allowed-tools and /peers: aliases of /permissions and /list-agents", () => {
	test("K1-1 /allowed-tools shows the mode and the active tools, switches the mode, and bad arguments get the usage line", async ({
		llm,
		startRpcWith,
	}) => {
		llm.script(reply("a"));
		const rpc = startRpcWith();
		const [status] = await command(rpc, "/allowed-tools");
		expect(status).toMatch(/^Modo de permissão: Ask · bypass: desligado/);
		expect(status).toContain("Ferramentas ativas (");
		// The alias runs the very same handler as /permissions.
		expect(await command(rpc, "/permissions status")).toEqual([status]);
		expect(await command(rpc, "/allowed-tools dontAsk")).toEqual(["Modo de permissão: Don't Ask"]);
		expect((await command(rpc, "/allowed-tools status"))[0]).toMatch(/^Modo de permissão: Don't Ask/);
		expect(await command(rpc, "/allowed-tools bogus")).toEqual([
			"Uso: /permissions [status] | ask|auto|plan|dontAsk | bypass on|off | rules [remove <n>] | tools on|off <ferramenta>",
		]);
		expect(await command(rpc, "/allowed-tools tools off bash")).toEqual(['"bash" desligada nesta sessão.']);
		await rpc.prompt("hello");
		const turn = llm.turns().at(-1) as NonNullable<ReturnType<typeof llm.turns>[0]>;
		expect(toolNames(turn)).not.toContain("bash");
		expect(toolNames(turn)).toContain("read");
	});

	test("K1-2 /peers prints the same agent list as /list-agents, defined agents first and the running fleet after", async ({
		llm,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		const [peers] = await command(rpc, "/peers");
		expect(peers).toMatch(/^Agentes definidos \(\d+\):\n/);
		expect(peers).toContain("  Explore — ");
		expect(peers).toMatch(/\nsubagentes em execução: nenhum$/);
		expect(await command(rpc, "/list-agents")).toEqual([peers]);
		expect(llm.requests).toHaveLength(0);
	});
});

describe.concurrent("/bypass", () => {
	test("K1-3 on lets a write that would ask run silently, off asks again; status and the bare toggle follow the state", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		expect(await command(rpc, "/bypass status")).toEqual(["Bypass desligado · /bypass on liga"]);
		expect(await command(rpc, "/bypass on")).toEqual([
			"Bypass ligado: o Nycode age sem perguntar (bloqueios catastróficos continuam) · /bypass off desliga",
		]);
		expect(await command(rpc, "/bypass status")).toEqual(["Bypass ligado · /bypass off desliga"]);
		llm.script(toolCall("write", { path: "silent.txt", content: "x\n" }), reply("WROTE"));
		const records = await rpc.prompt("go");
		expect(records.filter(isDialog)).toEqual([]);
		expect(readFileSync(join(box.work, "silent.txt"), "utf8")).toBe("x\n");

		expect(await command(rpc, "/bypass off")).toEqual(["Bypass desligado: o Nycode volta a perguntar"]);
		llm.script(toolCall("write", { path: "asked.txt", content: "x\n" }), reply("MUST-NOT-RUN"));
		const from = rpc.proc.records.length;
		rpc.proc.send({ type: "prompt", message: "again", id: "k1-ask" });
		const dialog = await rpc.proc.waitForRecord("the permission dialog", isDialog, 30_000, from);
		expect(String(dialog.title)).toContain("Allow write?");
		rpc.proc.send({ type: "extension_ui_response", id: dialog.id, value: "Negar" });
		await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
		expect(existsSync(join(box.work, "asked.txt"))).toBe(false);

		// A bare /bypass flips the state each time.
		expect((await command(rpc, "/bypass"))[0]).toMatch(/^Bypass ligado:/);
		expect((await command(rpc, "/bypass"))[0]).toBe("Bypass desligado: o Nycode volta a perguntar");
	});
});

describe.concurrent("/redo", () => {
	/** Sends `/rewind`, picks the newest checkpoint and the mode whose label starts with `modePrefix`. */
	async function rewind(rpc: Rpc, modePrefix: string): Promise<string[]> {
		const from = rpc.proc.records.length;
		rpc.proc.send({ type: "prompt", message: "/rewind", id: `k1-rewind-${from}` });
		const dialog = (skip?: unknown) =>
			rpc.proc.waitForRecord("a select dialog", (r) => isDialog(r) && r.id !== skip, 20_000, from);
		const which = await dialog();
		rpc.proc.send({ type: "extension_ui_response", id: which.id, value: (which.options as string[])[0] });
		const mode = await dialog(which.id);
		const option = (mode.options as string[]).find((o) => o.startsWith(modePrefix));
		expect(option, JSON.stringify(mode.options)).toBeDefined();
		rpc.proc.send({ type: "extension_ui_response", id: mode.id, value: option });
		await rpc.proc.waitForRecord(
			"the rewind response",
			(r) => r.type === "response" && r.id === `k1-rewind-${from}`,
			20_000,
			from,
		);
		return notices(rpc.proc.records.slice(from));
	}

	test("K1-4 /redo undoes the last /rewind, restoring the file and the conversation, and a second /redo has nothing left", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		box.setSettings(ALLOW_MUTATIONS);
		box.write("a.txt", "orig\n");
		llm.script(
			toolCall("read", { path: "a.txt" }),
			toolCall("edit", { path: "a.txt", edits: [{ oldText: "orig", newText: "changed" }] }),
			reply("EDITED"),
		);
		const rpc = startRpcWith();
		expect(await command(rpc, "/redo")).toEqual(["Nada para refazer"]);
		await rpc.prompt("edit it");
		const messages = async () =>
			((dataOf(await rpc.request({ type: "get_messages" })).messages ?? []) as unknown[]).length;
		const full = await messages();
		expect(readFileSync(join(box.work, "a.txt"), "utf8")).toBe("changed\n");

		const notes = await rewind(rpc, "Código e conversa");
		expect(notes.at(-1)).toMatch(/^✓ Voltou para “edit it” · /);
		expect(readFileSync(join(box.work, "a.txt"), "utf8")).toBe("orig\n");
		expect(await messages()).toBeLessThan(full);

		expect(await command(rpc, "/redo")).toEqual(["✓ Refeito · o estado de antes do /rewind foi restaurado"]);
		expect(readFileSync(join(box.work, "a.txt"), "utf8")).toBe("changed\n");
		expect(await messages()).toBe(full);
		// One level only: the saved state was consumed.
		expect(await command(rpc, "/redo")).toEqual(["Nada para refazer"]);
		expect(readFileSync(join(box.work, "a.txt"), "utf8")).toBe("changed\n");
	});
});

describe.concurrent("/reset", () => {
	const state = async (rpc: Rpc) => dataOf(await rpc.request({ type: "get_state" }));

	/** Sends `/reset [name]` and polls get_state until the session id differs from `previous`. */
	async function reset(rpc: Rpc, text: string, previous: unknown): Promise<Rec> {
		await rpc.request({ type: "prompt", message: text });
		const deadline = Date.now() + 20_000;
		for (;;) {
			const now = await state(rpc);
			if (now.sessionId !== previous) return now;
			if (Date.now() > deadline) throw new Error(`${text} did not start a new session`);
		}
	}

	test("K1-5 /reset starts a new empty session without a model turn; /reset <name> labels the one it leaves", async ({
		llm,
		startRpcWith,
	}) => {
		llm.script(reply("first answer"), reply("second answer"));
		const rpc = startRpcWith();
		await rpc.prompt("hello there");
		const first = await state(rpc);
		expect(first.messageCount).toBeGreaterThan(0);
		const requests = llm.requests.length;

		const second = await reset(rpc, "/reset", first.sessionId);
		expect(second.sessionFile).not.toBe(first.sessionFile);
		expect(second.messageCount).toBe(0);
		expect(llm.requests).toHaveLength(requests);

		await rpc.prompt("again");
		const third = await state(rpc);
		const fourth = await reset(rpc, "/reset kept-name", third.sessionId);
		expect(fourth.messageCount).toBe(0);
		// The session left behind carries the label, the first one does not.
		expect(readFileSync(String(third.sessionFile), "utf8")).toContain("kept-name");
		expect(readFileSync(String(first.sessionFile), "utf8")).not.toContain("kept-name");
	});
});

describe.concurrent("/team", () => {
	test("K1-6 /team on adds the team tool and its prompt section to the next request, off removes them; status and any other word report", async ({
		llm,
		startRpcWith,
	}) => {
		llm.script(reply("a"), reply("b"), reply("c"));
		const rpc = startRpcWith();
		expect(await command(rpc, "/team")).toEqual(["team mode off; 0 running members"]);
		await rpc.prompt("one");
		expect(await command(rpc, "/team on")).toEqual(["team mode on (agents started from now on join it)"]);
		expect(await command(rpc, "/team status")).toEqual(["team mode on; 0 running members"]);
		// Anything but on/off is the status line, never a state change.
		expect(await command(rpc, "/team sideways")).toEqual(["team mode on; 0 running members"]);
		await rpc.prompt("two");
		expect(await command(rpc, "/team off")).toEqual(["team mode off"]);
		await rpc.prompt("three");
		const [one, two, three] = llm.turns() as NonNullable<ReturnType<typeof llm.turns>[0]>[];
		const tools = [one, two, three].map((t) => toolNames(t as NonNullable<typeof t>).includes("team"));
		expect(tools).toEqual([false, true, false]);
		expect(systemText(one as NonNullable<typeof one>)).not.toContain("Team mode is on");
		expect(systemText(two as NonNullable<typeof two>)).toContain("Team mode is on");
		expect(systemText(three as NonNullable<typeof three>)).not.toContain("Team mode is on");
	});
});

describe.concurrent("/dicas and /movimento", () => {
	const uiState = (box: Sandbox): Rec => JSON.parse(readFileSync(join(box.agentDir, "ui-state.json"), "utf8"));

	test("K1-7 /dicas flips the wait hints and keeps the choice in ui-state.json, which the next process reads", async ({
		box,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		expect(existsSync(join(box.agentDir, "ui-state.json"))).toBe(false);
		expect(await command(rpc, "/dicas")).toEqual(["Dicas na espera desligadas"]);
		expect(uiState(box)).toEqual({ dicas: false });
		expect(await command(rpc, "/dicas")).toEqual(["Dicas na espera ligadas"]);
		expect(uiState(box)).toEqual({ dicas: true });
		expect(await command(rpc, "/dicas")).toEqual(["Dicas na espera desligadas"]);
		// A second process starts with the saved state (off), so its first /dicas turns them on.
		expect(await command(startRpcWith(), "/dicas")).toEqual(["Dicas na espera ligadas"]);
	});

	test("K1-8 /movimento reports the level, saves a valid one, refuses an unknown one, and says when the environment overrides it", async ({
		box,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		expect(await command(rpc, "/movimento")).toEqual([
			"Movimento: normal (uso: /movimento normal|reduzido|desligado)",
		]);
		expect(await command(rpc, "/movimento reduzido")).toEqual(["Movimento: reduzido"]);
		expect(uiState(box)).toEqual({ movimento: "reduzido" });
		expect(await command(rpc, "/movimento foo")).toEqual([
			"Movimento desconhecido: foo (use normal, reduzido, desligado)",
		]);
		expect(uiState(box)).toEqual({ movimento: "reduzido" });
		// The next process reads the saved level.
		expect((await command(startRpcWith(), "/movimento"))[0]).toBe(
			"Movimento: reduzido (uso: /movimento normal|reduzido|desligado)",
		);
		// The environment can only make it stricter: normal stays saved but reduced motion wins.
		const strict = startRpcWith([], { NYCODE_REDUCED_MOTION: "1" });
		expect(await command(strict, "/movimento normal")).toEqual([
			"Movimento: reduzido (o ambiente pede reduzido; normal fica salvo)",
		]);
		expect(uiState(box)).toEqual({ movimento: "normal" });
	});
});

describe.concurrent("/ponytail-* skill aliases", () => {
	const ALIASES = [
		"/ponytail-review",
		"/ponytail-audit",
		"/ponytail-gain",
		"/ponytail-debt",
		"/ponytail-help",
	] as const;

	test("K1-9 each alias runs its /skill:ponytail-<name> with the arguments after the skill body", async ({
		llm,
		startRpcWith,
	}) => {
		const rpc = startRpcWith();
		for (const alias of ALIASES) {
			llm.script(reply(`ok ${alias}`));
			await runCommand(rpc, `${alias} ARG-${alias}`);
			const text = lastUserText(llm.turns().at(-1) as NonNullable<ReturnType<typeof llm.turns>[0]>);
			expect(text, alias).toContain(`<skill name="${alias.slice(1)}"`);
			expect(text, alias).toContain(`ARG-${alias}`);
		}
		expect(llm.turns()).toHaveLength(ALIASES.length);
	});

	test("K1-9 a bare alias sends the skill alone; --no-skills leaves the text as typed, with no skill body", async ({
		llm,
		startRpcWith,
	}) => {
		llm.script(reply("a"), reply("b"));
		await runCommand(startRpcWith(), "/ponytail-debt");
		const expanded = lastUserText(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>);
		expect(expanded).toContain('<skill name="ponytail-debt"');
		await runCommand(startRpcWith(["--no-skills"]), "/ponytail-debt src/x.ts");
		const raw = lastUserText(llm.turns()[1] as NonNullable<ReturnType<typeof llm.turns>[0]>);
		expect(raw).toBe("/skill:ponytail-debt src/x.ts");
	});

	test("K1-9 in -p the alias runs and the process waits for its turn", async ({ llm, box }) => {
		llm.script(reply("AUDITED"));
		const run = await runCli(box, ["-p", "/ponytail-audit the diff"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("AUDITED");
		expect(lastUserText(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>)).toContain(
			'<skill name="ponytail-audit"',
		);
	});
});

describe.concurrent("/subagents-setup", () => {
	const POLICY = { version: 1, models: { "fake/m2": ["low", "high"] } };
	const policyPath = (box: Sandbox) => join(box.agentDir, "subagent-routing.json");

	test("K1-10 show prints the policy in force, off removes the file, a bad argument gets the usage, and without the TUI the dialog is not offered", async ({
		box,
		startRpcWith,
	}) => {
		box.writeAgent("subagent-routing.json", JSON.stringify(POLICY));
		const rpc = startRpcWith();
		expect(await command(rpc, "/subagents-setup show")).toEqual([
			`Subagent routing: on (${policyPath(box)})\n  fake/m2: low, high`,
		]);
		expect(await command(rpc, "/subagents-setup bogus")).toEqual(["Usage: /subagents-setup [project] [show|off]"]);
		// Over RPC there is no modal: the setup dialog resolves empty and nothing changes.
		expect(await command(rpc, "/subagents-setup")).toEqual(["Subagent routing unchanged."]);
		expect(existsSync(policyPath(box))).toBe(true);
		expect(await command(rpc, "/subagents-setup off")).toEqual([
			`Subagent routing off (removed ${policyPath(box)}).`,
		]);
		expect(existsSync(policyPath(box))).toBe(false);
		const none = `Subagent routing: off (no policy at ${policyPath(box)}).`;
		expect(await command(rpc, "/subagents-setup off")).toEqual([none]);
		expect(await command(rpc, "/subagents-setup show")).toEqual([none]);
	});

	test("K1-11 the project form needs a trusted project; once trusted it targets the project's own file, which wins over the global one", async ({
		box,
		startRpcWith,
	}) => {
		box.writeAgent("subagent-routing.json", JSON.stringify(POLICY));
		box.write(".nycode/settings.json", "{}\n");
		const projectFile = join(box.work, ".nycode", "subagent-routing.json");
		const untrusted = startRpcWith();
		expect(await command(untrusted, "/subagents-setup project off")).toEqual([
			"/subagents-setup project needs a trusted project (/trust).",
		]);
		expect(existsSync(policyPath(box))).toBe(true);

		const trusted = startRpcWith(["--approve"]);
		expect(await command(trusted, "/subagents-setup project off")).toEqual([
			`Subagent routing: off (no policy at ${projectFile}).`,
		]);
		box.write(".nycode/subagent-routing.json", JSON.stringify({ version: 1, models: { "fake/m1": ["medium"] } }));
		expect(await command(trusted, "/subagents-setup show")).toEqual([
			`Subagent routing: on (${projectFile})\n  fake/m1: medium`,
		]);
		expect(await command(trusted, "/subagents-setup project off")).toEqual([
			`Subagent routing off (removed ${projectFile}).`,
		]);
		expect(existsSync(projectFile)).toBe(false);
		expect(existsSync(policyPath(box))).toBe(true); // the global policy is untouched
		expect((await command(trusted, "/subagents-setup show"))[0]).toContain(`on (${policyPath(box)})`);
	});
});

describe.concurrent("/claude-plugins outside the terminal UI", () => {
	const plugin = (box: Sandbox, name: string, manifest = "{}"): void => {
		box.writeAgent(`plugins/cache/mk/${name}/1.0.0/.claude-plugin/plugin.json`, manifest);
	};

	test("K1-12 with no plugin installed it says how to install one; with plugins it lists each with its state and the source that decided it", async ({
		box,
		startRpcWith,
	}) => {
		expect(await command(startRpcWith(), "/claude-plugins")).toEqual([
			"No Claude Code plugins installed. Install them with Claude Code's /plugin.",
		]);
		plugin(box, "on");
		plugin(box, "off", JSON.stringify({ defaultEnabled: false }));
		plugin(box, "blocked");
		box.setSettings({ enabledPlugins: { "on@mk": true, "blocked@mk": false } });
		const [list] = await command(startRpcWith(), "/claude-plugins");
		expect(list?.split("\n").sort()).toEqual([
			"○ blocked@mk: off (user settings)",
			"○ off@mk: off (plugin default)",
			"● on@mk: on (user settings)",
		]);
		// Listing changes nothing on disk.
		expect(JSON.parse(readFileSync(join(box.agentDir, "settings.json"), "utf8")).enabledPlugins).toEqual({
			"on@mk": true,
			"blocked@mk": false,
		});
	});
});

describe.concurrent("provider commands with a fake CLI", () => {
	const FAMILIES = JSON.stringify({
		families: [
			{
				family_label: "E2E Family",
				family_uid: "e2e-family",
				slug: "e2e-family",
				variants: [{ model_uid: "e2e-family", label: "E2E Family" }],
			},
		],
	});

	test("K1-13 /devin-refresh is refused offline; online it runs `devin models list --format json` from DEVIN_CLI and registers the catalog", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		expect(await command(startRpcWith(), "/devin-refresh")).toEqual([
			"Devin refresh failed: NYCODE_OFFLINE is set; the catalog was not refreshed",
		]);
		const log = join(box.root, "devin.log");
		const devin = script(
			box,
			"bin/devin",
			`echo "$@" >> '${log}'\nif [ "$1 $2" = "models list" ]; then printf '%s' '${FAMILIES}'; else exit 3; fi`,
		);
		const online = startRpcWith([], { NYCODE_OFFLINE: "0", DEVIN_CLI: devin, NYCODE_MODEL_CATALOG_URL: llm.url });
		expect((await command(online, "/devin-status"))[0]).toContain("Catalog: not cached yet");
		const [done] = await command(online, "/devin-refresh");
		expect(done).toMatch(/^Devin: loaded \d+ models? from the local CLI\./);
		// /devin-status itself probes `version` too; only the refresh lists the models.
		expect(
			readFileSync(log, "utf8")
				.split("\n")
				.filter((line) => line.startsWith("models")),
		).toEqual(["models list --format json"]);
		// The refreshed catalog is cached: /devin-status stops saying "not cached yet".
		const [status] = await command(online, "/devin-status");
		expect(status).toContain("Catalog: Devin CLI (API unavailable: Devin API: no Devin API key), cached 0 min ago");
	});

	test("K1-13 /devin-refresh reports the CLI's own error when it fails, and a missing CLI as such", async ({
		llm,
		box,
		startRpcWith,
	}) => {
		const online = { NYCODE_OFFLINE: "0", NYCODE_MODEL_CATALOG_URL: llm.url };
		const broken = script(box, "bin/devin", "echo 'E2E-DEVIN-BROKE' >&2; exit 2");
		expect(await command(startRpcWith([], { ...online, DEVIN_CLI: broken }), "/devin-refresh")).toEqual([
			"Devin refresh failed: E2E-DEVIN-BROKE",
		]);
		const missing = await command(
			startRpcWith([], { ...online, DEVIN_CLI: join(box.root, "nope") }),
			"/devin-refresh",
		);
		expect(missing[0]).toMatch(/^Devin refresh failed: Devin CLI not found\./);
	});

	test("K1-14 /gemini-acp is the deprecated alias of /antigravity-acp: it reports the server it finds, validates its subcommands and saves the permission mode", async ({
		box,
		startRpcWith,
	}) => {
		const missing = (await command(startRpcWith(), "/gemini-acp status"))[0] as string;
		expect(missing).toContain("Antigravity ACP provider");
		expect(missing).toContain(
			"Antigravity server: Google Antigravity ACP server is not installed. Install/enable agy ACP or set AGY_ACP_BIN.",
		);
		const same = (await command(startRpcWith(), "/antigravity-acp status"))[0];
		expect(same).toBe(missing);

		const bin = script(box, "bin/agy_acp_server.par", "exit 0");
		const rpc = startRpcWith([], { PATH: `${join(box.work, "bin")}:${process.env.PATH ?? ""}` });
		const found = (await command(rpc, "/gemini-acp status"))[0] as string;
		expect(found).not.toContain("is not installed");
		expect(found).toContain(`Antigravity server: ${bin}`);
		expect(await command(rpc, "/gemini-acp bogus")).toEqual([
			"Usage: /antigravity-acp [setup|doctor|status|quota|update|updates|logout|account|qualify|permissions|tool-activity]",
		]);
		expect(await command(rpc, "/gemini-acp permissions nope")).toEqual([
			"Usage: /antigravity-acp permissions [default|auto-edit|yolo]",
		]);
		expect(await command(rpc, "/gemini-acp permissions default")).toEqual(["Antigravity permission mode: default."]);
		expect(await command(rpc, "/gemini-acp tool-activity nope")).toEqual([
			"Usage: /antigravity-acp tool-activity [off|compact|full]",
		]);
		expect(await command(rpc, "/gemini-acp tool-activity full")).toEqual(["Antigravity tool activity: full"]);
	});
});

describe.concurrent("/guided-goal and /imagem outside the terminal UI", () => {
	test("K1-15 /guided-goal refuses without the TUI and points at /goal; no turn runs", async ({
		llm,
		startRpcWith,
	}) => {
		expect(await command(startRpcWith(), "/guided-goal")).toEqual([
			"/guided-goal só roda no modo interativo; use /goal <condição>.",
		]);
		expect(llm.requests).toHaveLength(0);
	});

	test("K1-16 /imagem with no image in the transcript warns and opens nothing", async ({ box, startRpcWith }) => {
		const log = join(box.root, "opener.log");
		const opener = script(box, "bin/opener", `echo "$@" >> '${log}'`);
		expect(await command(startRpcWith([], { NYCODE_IMAGE_OPENER: opener }), "/imagem")).toEqual([
			"não há imagem para abrir",
		]);
		expect(existsSync(log)).toBe(false);
	});
});
