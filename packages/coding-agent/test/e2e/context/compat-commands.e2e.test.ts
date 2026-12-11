// claude-compat slash commands that act without a terminal, driven through RPC (`prompt "/name args"` answers
// disposition "handled" and reports through `notify`), with the fake provider where the command calls a model.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { lastUserText, reply, systemText, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { command, test, withRpc } from "./helpers.ts";

const lastTurn = (llm: { turns(): Parameters<typeof toolNames>[0][] }) =>
	llm.turns().at(-1) as NonNullable<ReturnType<typeof llm.turns>[0]>;

test("F2-16 /config-set lists the settable keys, refuses an unknown key or a bad value, and writes settings.json", async ({
	box,
}) => {
	await withRpc(box, async (rpc) => {
		const [list] = await command(rpc, "/config-set");
		expect(list).toMatch(/^Configuráveis:\n {2}theme = .*\n {2}tuiMode = /);
		expect(list).toContain("compaction.enabled = ");
		const [unknown] = await command(rpc, "/config-set foo=bar");
		expect(unknown).toMatch(/^chave "foo" não é configurável aqui\. Permitidas: theme, tuiMode, /);
		const [badTheme] = await command(rpc, "/config-set theme=nope");
		expect(badTheme).toContain('Tema "nope" não existe');
		const [badValue] = await command(rpc, "/autocompact 300k");
		expect(badValue).toBe("valor inválido para compaction.enabled: use true/false (ou on/off)");
		expect(JSON.parse(readFileSync(join(box.agentDir, "settings.json"), "utf8"))).not.toHaveProperty("compaction");

		const set = await command(rpc, "/config-set compaction.enabled=false");
		expect(set[0]).toBe("compaction.enabled = false (gravado em settings.json)");
		expect(JSON.parse(readFileSync(join(box.agentDir, "settings.json"), "utf8"))).toMatchObject({
			compaction: { enabled: false },
		});
		// The command reloads the session to apply the change and the server keeps answering.
		expect(await rpc.request({ type: "get_state" })).toMatchObject({ success: true });
		expect(await command(rpc, "/autocompact")).toEqual(["compaction.enabled = false"]);
	});
});

test("F2-16 /scroll-speed N and /tui-set write their key; /theme-set refuses an unknown theme", async ({ box }) => {
	await withRpc(box, async (rpc) => {
		expect((await command(rpc, "/scroll-speed 3"))[0]).toBe(
			"fullscreenWheelScrollLines = 3 (gravado em settings.json)",
		);
		expect(JSON.parse(readFileSync(join(box.agentDir, "settings.json"), "utf8"))).toMatchObject({
			fullscreenWheelScrollLines: 3,
		});
		expect((await command(rpc, "/theme-set nope"))[0]).toContain('Tema "nope" não existe');
	});
});

test("F2-17 /effort sets the session's reasoning level (visible in the next request) and refuses an invalid level", async ({
	llm,
	box,
}) => {
	llm.script(reply("a"), reply("b"), reply("c"));
	await withRpc(box, async (rpc) => {
		expect((await command(rpc, "/effort"))[0]).toMatch(
			/^Esforço \(thinking\) atual: medium\. Níveis: auto, off, minimal/,
		);
		expect(await command(rpc, "/effort high")).toEqual(["Esforço aplicado agora: high"]);
		await rpc.prompt("one");
		expect(await command(rpc, "/effort bogus")).toEqual([
			'Nível "bogus" inválido. Use auto ou off, minimal, low, medium, high, xhigh, max.',
		]);
		await rpc.prompt("two"); // the invalid level changed nothing
		expect(await command(rpc, "/effort auto")).toEqual(["Esforço aplicado agora: medium"]);
		await rpc.prompt("three");
	});
	expect(llm.turns().map((t) => t.body.reasoning_effort)).toEqual(["high", "high", "medium"]);
});

test("F2-18 /recap summarizes the session's requests without a model call", async ({ llm, box }) => {
	llm.script(reply("first answer"));
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/recap")).toEqual(["Nada a resumir ainda."]);
		await rpc.prompt("hello there");
		const requests = llm.requests.length;
		const [recap] = await command(rpc, "/recap");
		expect(recap).toBe(
			"Recap (extraído do histórico, sem modelo):\n  1. hello there\n  Última resposta: first answer",
		);
		expect(llm.requests).toHaveLength(requests);
	});
});

test("F2-19 /advisor fake/m2 turns on the advisor tool: the model's question goes to m2 and its answer comes back as the tool result", async ({
	llm,
	box,
}) => {
	llm.route((request) =>
		systemText(request).startsWith("Você é um consultor sênior") ? reply("ADVISOR-ANSWER") : undefined,
	);
	llm.script(reply("before"), toolCall("advisor", { question: "Which index?" }), reply("AFTER-ADVISOR"));
	await withRpc(box, async (rpc) => {
		await rpc.prompt("hello");
		expect(toolNames(lastTurn(llm))).not.toContain("advisor");
		expect(await command(rpc, "/advisor fake/m2")).toEqual(["Advisor: fake/m2. A ferramenta advisor está ativa."]);
		await rpc.prompt("ask the advisor");
	});
	const advisor = llm.requests.find((r) => systemText(r).startsWith("Você é um consultor sênior"));
	expect(advisor?.body.model).toBe("m2");
	expect(lastUserText(advisor as NonNullable<typeof advisor>)).toBe("Which index?");
	const final = lastTurn(llm);
	expect(toolNames(final)).toContain("advisor");
	expect(toolResults(final)).toEqual(["ADVISOR-ANSWER"]);
});

test("F2-19 /advisor refuses a malformed or unavailable model, reports a failing advisor in the tool result, and off removes the tool", async ({
	llm,
	box,
}) => {
	llm.route((request) =>
		systemText(request).startsWith("Você é um consultor sênior")
			? { kind: "error", status: 400, message: "E2E-ADVISOR-BROKE" }
			: undefined,
	);
	llm.script(toolCall("advisor", { question: "anything" }), reply("AFTER-FAILURE"), reply("OFF"));
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/advisor")).toEqual(["Advisor desligado. Uso: /advisor provider/modelo | off"]);
		expect((await command(rpc, "/advisor nope"))[0]).toMatch(/^Formato: \/advisor provider\/modelo/);
		expect(await command(rpc, "/advisor fake/zzz")).toEqual([
			"Modelo fake/zzz não está disponível (sem autenticação ou desconhecido).",
		]);
		await command(rpc, "/advisor fake/m2");
		await rpc.prompt("ask");
		expect(toolResults(lastTurn(llm))[0]).toContain("advisor falhou:");
		expect(toolResults(lastTurn(llm))[0]).toContain("E2E-ADVISOR-BROKE");
		expect(await command(rpc, "/advisor off")).toEqual(["Advisor desligado."]);
		await rpc.prompt("again");
		expect(toolNames(lastTurn(llm))).not.toContain("advisor");
	});
});

// Defect found by this suite (BUG-I): the /cd cwd transition is wired only in interactive mode, yet under RPC /cd
// reopened the session in the old cwd and announced the new one. docs/claude-code-compat.md: without it /cd refuses.
const CD_REFUSED = "/cd: a transição de cwd do core não está disponível neste modo; nada foi alterado";

test("F2-20 /add-dir lists and adds directories; under RPC /cd is refused, a missing path too", async ({
	llm,
	box,
}) => {
	const target = box.write("sub/keep.txt", "x\n").replace(/\/keep\.txt$/, "");
	await withRpc(box, async (rpc) => {
		expect((await command(rpc, "/add-dir"))[0]).toBe("Nenhum diretório adicional. Uso: /add-dir <dir>");
		expect(await command(rpc, `/add-dir ${target}`)).toEqual([`Adicionado: ${target}`]);
		expect(await command(rpc, "/add-dir")).toEqual([`Diretórios adicionais:\n  ${target}`]);
		expect(await command(rpc, "/add-dir /nonexistent-e2e")).toEqual([
			"/add-dir: /nonexistent-e2e não existe ou não é acessível",
		]);
		expect(await command(rpc, "/cd /nonexistent-e2e")).toEqual([
			"/cd: /nonexistent-e2e não existe ou não é acessível",
		]);
		expect(await command(rpc, `/cd ${target}`)).toEqual([CD_REFUSED]);
	});
	expect(llm.requests).toHaveLength(0);
});

test("F2-20 after a refused /cd under RPC the tools still run in the session's cwd", async ({ llm, box }) => {
	box.setSettings({ permissions: { allow: ["Bash"] } });
	const target = box.write("sub/keep.txt", "x\n").replace(/\/keep\.txt$/, "");
	llm.script(toolCall("bash", { command: "pwd" }), reply("WHERE"));
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, `/cd ${target}`)).toEqual([CD_REFUSED]);
		await rpc.prompt("where are you?");
	});
	expect(toolResults(lastTurn(llm))).toEqual([`${box.work}\n`]);
});

test("F2-21 /permissions tools off <tool> removes it from the next request; modes and bad arguments are reported", async ({
	llm,
	box,
}) => {
	llm.script(reply("a"));
	await withRpc(box, async (rpc) => {
		const [status] = await command(rpc, "/permissions");
		expect(status).toMatch(/^Modo de permissão: Ask · bypass: desligado/);
		expect(status).toContain("Ferramentas ativas (");
		expect(await command(rpc, "/permissions dontAsk")).toEqual(["Modo de permissão: Don't Ask"]);
		expect(await command(rpc, "/permissions ask")).toEqual(["Modo de permissão: Ask"]);
		expect(await command(rpc, "/permissions bogus")).toEqual([
			"Uso: /permissions [status] | ask|auto|plan|dontAsk | bypass on|off | rules [remove <n>] | tools on|off <ferramenta>",
		]);
		expect(await command(rpc, "/permissions tools off bash")).toEqual(['"bash" desligada nesta sessão.']);
		await rpc.prompt("hello");
	});
	expect(toolNames(lastTurn(llm))).not.toContain("bash");
	expect(toolNames(lastTurn(llm))).toContain("read");
});

test("F2-21 information commands: /sandbox, /plugin, /list-agents, /stop, /insights, /skills, /compat and /help", async ({
	box,
}) => {
	await withRpc(box, async (rpc) => {
		expect((await command(rpc, "/sandbox status"))[0]).toMatch(/^Sandbox: OFF\nBackend: none\n/);
		expect((await command(rpc, "/sandbox bogus"))[0]).toBe(
			'Unknown /sandbox subcommand "bogus". Usage: /sandbox [status|on|off|violations]',
		);
		expect(await command(rpc, "/sandbox violations")).toEqual(["Sandbox violations: none recorded in this session."]);
		expect(await command(rpc, "/plugin list")).toEqual(["Nenhum pacote configurado."]);
		expect(await command(rpc, "/plugins")).toEqual(["Nenhum pacote configurado."]);
		expect((await command(rpc, "/list-agents"))[0]).toMatch(/^Agentes definidos \(\d+\):\n/);
		expect(await command(rpc, "/stop")).toEqual(["Nada em execução."]);
		expect(await command(rpc, "/insights")).toEqual(["Sessão vazia: sem dados para insights."]);
		expect((await command(rpc, "/skills"))[0]).toMatch(/^Skills carregadas \(\d+\); use \/skill:<nome>:\n/);
		const [compat] = await command(rpc, "/compat");
		expect(compat).toMatch(/^Compatibilidade Claude Code → Nycode\n/);
		expect((await command(rpc, "/help"))[0]).toContain("Matriz completa: docs/claude-code-compat.md");
	});
});

test("F2-21 /simplify and /security-review start the bundled skill with the arguments as the user message", async ({
	llm,
	box,
}) => {
	llm.script(reply("a"), reply("b"));
	await withRpc(box, async (rpc) => {
		for (const text of ["/simplify src/a.ts", "/security-review the login flow"]) {
			const from = rpc.proc.records.length;
			await rpc.request({ type: "prompt", message: text });
			await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
		}
	});
	const [simplify, review] = llm.turns().map(lastUserText);
	expect(simplify).toContain('<skill name="code-simplification"');
	expect(simplify).toContain("src/a.ts");
	expect(review).toContain('<skill name="security-audit"');
	expect(review).toContain("the login flow");
});

test("F2-21 /deep-research without its skill installed fails with a message and sends nothing to the model", async ({
	llm,
	box,
}) => {
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/deep-research topic")).toEqual([
			'/deep-research: a skill "deep-search" não está instalada.',
		]);
	});
	expect(llm.requests).toHaveLength(0);
	expect(existsSync(join(box.work, "AGENTS.md"))).toBe(false);
});
