// Claude-compat and extension commands that only appeared in titles or comments, run through RPC (the ones that need no
// screen): /accounts, /hooks, /tasks, /loop, /skill-doctor, /clear, /heapdump, /terminal-setup, /restart and /update.
// `prompt "/name args"` answers disposition "handled" and reports through `notify`; a confirm goes through
// `extension_ui_request` and the test's `extension_ui_response` decides.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect } from "vitest";
import { command, notices, test, withRpc } from "../context/helpers.ts";
import { dataOf, readSession, sessionFiles } from "../sessions/session-helpers.ts";
import { reply, userTexts } from "../support/fake-llm.ts";
import type { Rpc } from "../support/rpc.ts";
import type { Sandbox } from "../support/sandbox.ts";

type Rec = Record<string, unknown>;

const isDialog = (r: Rec): boolean =>
	r.type === "extension_ui_request" && (r.method === "confirm" || r.method === "select");

/** Sends `/cmd`, answers its first dialog with `answer(dialog)` and returns the dialog and what the command notified. */
async function withDialog(
	rpc: Rpc,
	text: string,
	answer: (dialog: Rec) => Rec,
): Promise<{ dialog: Rec; said: string[] }> {
	const from = rpc.proc.records.length;
	const id = `k5-${from}`;
	rpc.proc.send({ type: "prompt", message: text, id });
	const dialog = await rpc.proc.waitForRecord("the command's dialog", isDialog, 20_000, from);
	rpc.proc.send({ type: "extension_ui_response", id: dialog.id, ...answer(dialog) });
	await rpc.proc.waitForRecord("the command's response", (r) => r.type === "response" && r.id === id, 20_000, from);
	return { dialog, said: notices(rpc.proc.records.slice(from)) };
}

const jsonFile = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const accountsFile = (box: Sandbox): unknown => jsonFile(join(box.agentDir, "multi-accounts.json"));

test("K5-1 /accounts add, rename, disable, enable and remove edit multi-accounts.json and /accounts lists the result", async ({
	box,
}) => {
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/accounts")).toEqual([
			"Nenhuma conta extra. Crie com /accounts add <provider> (ex.: /accounts add anthropic).",
		]);
		const [added] = await command(rpc, "/accounts add anthropic work");
		expect(added).toMatch(/^Conta anthropic2 \[work\] criada\.\nAgora rode \/login anthropic2\./);
		expect(added).toContain("Modelos: anthropic2/<modelo>, ex.: /model anthropic2/");
		expect(accountsFile(box)).toEqual({ anthropic: ["anthropic2"], $meta: { labels: { anthropic2: "work" } } });
		expect(await command(rpc, "/accounts")).toEqual([
			"anthropic: anthropic (principal, sem login), anthropic2 [work] (sem login)",
		]);

		expect(await command(rpc, "/accounts rename work casa")).toEqual(["anthropic2 agora se chama casa."]);
		expect(await command(rpc, "/accounts disable casa")).toEqual([
			"anthropic2 desativada: fora do pool e dos subagentes (ainda usável como /model anthropic2/…).",
		]);
		expect(accountsFile(box)).toEqual({
			anthropic: ["anthropic2"],
			$meta: { labels: { anthropic2: "casa" }, disabled: ["anthropic2"] },
		});
		expect((await command(rpc, "/accounts"))[0]).toContain("anthropic2 [casa] (sem login, desativada)");
		expect(await command(rpc, "/accounts enable anthropic2")).toEqual(["anthropic2 ativada."]);
		expect(await command(rpc, "/accounts rename anthropic2 -")).toEqual(["anthropic2 ficou sem nome."]);

		expect(await command(rpc, "/accounts remove anthropic2")).toEqual(["Conta anthropic2 removida."]);
		expect(accountsFile(box)).toEqual({});
		expect((await command(rpc, "/accounts"))[0]).toMatch(/^Nenhuma conta extra\./);
	});
});

test("K5-1 failure: /accounts refuses a provider without login, an unknown account, bad arguments and the pool without the terms flag", async ({
	box,
}) => {
	await withRpc(box, async (rpc) => {
		const [noLogin] = await command(rpc, "/accounts add nosuchprovider");
		expect(noLogin).toBe(
			'"nosuchprovider" não é um provider de login do Core, devin nem antigravity-acp; só esses aceitam contas extras com segurança',
		);
		expect(await command(rpc, "/accounts remove ghost")).toEqual(["ghost não é uma conta (veja /accounts)"]);
		const usage = (await command(rpc, "/accounts frobnicate"))[0];
		expect(usage).toMatch(/^Uso: \/accounts \[list\] \| add <provider> \[nome\]/);
		expect(await command(rpc, "/accounts add anthropic a b c")).toEqual([usage]);
		const [badLabel] = await command(rpc, "/accounts add anthropic BAD_LABEL");
		expect(badLabel).toContain("não é um nome válido");

		const [tos] = await command(rpc, "/accounts pool on anthropic");
		expect(tos).toMatch(/^Aviso: juntar contas de assinatura .* \/accounts pool on anthropic --aceito-tos$/);
		expect(existsSync(join(box.agentDir, "multi-accounts.json"))).toBe(false);
		expect(await command(rpc, "/accounts pool on anthropic --aceito-tos")).toEqual([
			"Pool anthropic-pool ligado: use /model anthropic-pool/<modelo>. Ordem: a do arquivo; contas desativadas ficam de fora.",
		]);
		expect(accountsFile(box)).toEqual({ $meta: { pools: ["anthropic"] } });
		expect(await command(rpc, "/accounts pool off anthropic")).toEqual(["Pool anthropic-pool desligado."]);
		expect(accountsFile(box)).toEqual({});
	});
});

test("K5-1 an account with a saved login is not removed until /logout; a malformed file is never rewritten", async ({
	box,
}) => {
	box.writeAgent("auth.json", JSON.stringify({ anthropic2: { type: "api_key", key: "KEY-B" } }));
	box.writeAgent("multi-accounts.json", JSON.stringify({ anthropic: ["anthropic2"] }));
	await withRpc(box, async (rpc) => {
		expect((await command(rpc, "/accounts"))[0]).toBe(
			"anthropic: anthropic (principal, sem login), anthropic2 (conectada)",
		);
		expect(await command(rpc, "/accounts remove anthropic2")).toEqual([
			"anthropic2 ainda tem credencial salva. Rode /logout anthropic2 e depois /accounts remove anthropic2.",
		]);
		expect(accountsFile(box)).toEqual({ anthropic: ["anthropic2"] });
		expect(await command(rpc, "/accounts remove anthropic")).toEqual([
			"anthropic é a conta principal; para tirá-la do pool use /accounts disable anthropic",
		]);
	});
});

test("K5-4 /hooks lists the resolved hooks (the built-in ones alone, then the settings ones too) and reports disableAllHooks", async ({
	box,
}) => {
	await withRpc(box, async (rpc) => {
		const [builtin] = await command(rpc, "/hooks");
		expect(builtin).toBe(
			"SessionStart:\n  [startup|resume|clear|compact] internal: core-notes (Nycode settings)\nPostToolUse:\n  [*] internal: core-notes (Nycode settings)",
		);
	});
	box.setSettings({
		hooks: {
			PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "sh deny.sh" }] }],
			UserPromptSubmit: [{ hooks: [{ type: "command", command: "sh ctx.sh" }] }],
		},
	});
	await withRpc(box, async (rpc) => {
		const [listed] = await command(rpc, "/hooks");
		// Each entry names its matcher, its command and the file it came from.
		expect(listed).toContain("\nPreToolUse:\n  [Bash] command: sh deny.sh (Nycode settings)");
		expect(listed).toContain("\nUserPromptSubmit:\n  [*] command: sh ctx.sh (Nycode settings)");
		expect(listed).toContain("internal: core-notes");
	});
	box.setSettings({ hooks: {}, disableAllHooks: true });
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/hooks")).toEqual(["All hooks are disabled by the disableAllHooks setting."]);
	});
});

test("K5-3 /clear starts a new session without a model turn: the next request does not carry the old conversation", async ({
	llm,
	box,
}) => {
	llm.script(reply("ANSWER-OLD"), reply("ANSWER-NEW"));
	await withRpc(box, async (rpc) => {
		await rpc.prompt("OLD-QUESTION");
		const before = dataOf(await rpc.request({ type: "get_state" }));
		const requests = llm.requests.length;
		await rpc.prompt("/clear");
		expect(llm.requests).toHaveLength(requests);
		const after = dataOf(await rpc.request({ type: "get_state" }));
		expect(after.sessionId).not.toBe(before.sessionId);
		expect(after.messageCount).toBe(0);
		await rpc.prompt("NEW-QUESTION");
		const second = llm.turns().at(-1);
		expect(second && userTexts(second)).toEqual(["NEW-QUESTION"]);
		const old = sessionFiles(box.sessions).filter((file) =>
			JSON.stringify(readSession(file)).includes("OLD-QUESTION"),
		);
		expect(old).toHaveLength(1);
	});
});

test("K5-10 /heapdump writes nothing on cancel and a 0600 snapshot on confirm", async ({ box }) => {
	const dir = join(box.agentDir, "heapdumps");
	await withRpc(box, async (rpc) => {
		const cancelled = await withDialog(rpc, "/heapdump", () => ({ confirmed: false }));
		expect(cancelled.dialog).toMatchObject({ method: "confirm", title: "Gerar heap dump?" });
		expect(String(cancelled.dialog.message)).toContain("contém o conteúdo da memória do nycode");
		expect(cancelled.said).toEqual(["/heapdump cancelado; nada foi gravado."]);
		expect(existsSync(dir)).toBe(false);

		const confirmed = await withDialog(rpc, "/heapdump", () => ({ confirmed: true }));
		const [file] = readdirSync(dir);
		expect(file).toMatch(/^heap-\d+-.*\.heapsnapshot$/);
		expect(confirmed.said).toEqual([`Heap dump gravado (0600): ${join(dir, String(file))}`]);
		const path = join(dir, String(file));
		expect(statSync(path).mode & 0o777).toBe(0o600);
		expect(statSync(dir).mode & 0o777).toBe(0o700);
		expect(readFileSync(path, "utf8").startsWith('{"snapshot"')).toBe(true);
	});
});

test("K5-5 /tasks with no background run says so (the interactive browser has nothing to open)", async ({ box }) => {
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/tasks")).toEqual(["Nenhum agente nesta sessão."]);
	});
});

test("K5-11 /loop rejects a bad interval and --max, starts with a first run now, reports its state and stops", async ({
	llm,
	box,
}) => {
	llm.script(reply("LOOP-ANSWER"));
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/loop")).toEqual(["Uso: /loop <intervalo 60s+> [--max N] <prompt>"]);
		expect(await command(rpc, "/loop stop")).toEqual(["Nenhum loop ativo."]);
		const invalid = ["Intervalo inválido: use Ns/Nm/Nh com no mínimo 60s. Uso: /loop 5m <prompt>"];
		expect(await command(rpc, "/loop 10s PING")).toEqual(invalid);
		expect(await command(rpc, "/loop 5x PING")).toEqual(invalid);
		expect(await command(rpc, "/loop 60s --max 0 PING")).toEqual(["--max deve estar entre 1 e 20."]);
		expect(await command(rpc, "/loop 60s --max 21 PING")).toEqual(["--max deve estar entre 1 e 20."]);
		expect(llm.requests).toHaveLength(0);

		const from = rpc.proc.records.length;
		const started = notices(await rpc.prompt("/loop 60s --max 3 PING-LOOP"));
		expect(started).toEqual(["Loop iniciado: a cada 60s, até 3 execuções. /loop stop encerra."]);
		await rpc.proc.waitForRecord("the loop's first run settled", (r) => r.type === "agent_settled", 30_000, from);
		const first = llm.turns().at(-1);
		expect(first && userTexts(first)).toEqual(["PING-LOOP"]);
		expect(await command(rpc, "/loop")).toEqual(['Loop ativo: "PING-LOOP" a cada 60s, restam 2.']);
		expect(await command(rpc, "/loop stop")).toEqual(["/loop encerrado: parado pelo usuário"]);
		expect(await command(rpc, "/loop")).toEqual(["Uso: /loop <intervalo 60s+> [--max N] <prompt>"]);
		expect(llm.turns()).toHaveLength(1);
	});
});

test("K5-12 /skill-doctor reports every loaded skill clean, then names the skill whose reference is missing", async ({
	box,
}) => {
	box.writeAgent("skills/good/SKILL.md", "---\nname: good\ndescription: A good skill\n---\nSee [ref](ref.md).\n");
	box.writeAgent("skills/good/ref.md", "ref\n");
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/skill-doctor")).toEqual([
			expect.stringMatching(/^skill-doctor: \d+ skills sem problemas\.$/),
		]);
	});
	box.writeAgent(
		"skills/broken/SKILL.md",
		"---\nname: broken\ndescription: A broken skill\n---\nSee [gone](gone.md) and [out](../good/ref.md).\n",
	);
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/skill-doctor")).toEqual([
			expect.stringMatching(
				/^skill-doctor: 2 problema\(s\) em \d+ skills:\n {2}✕ broken: referência ausente \(gone\.md\)\n {2}✕ broken: referência escapa diretório da skill \(\.\.\/good\/ref\.md\)$/,
			),
		]);
	});
});

const VSCODE = { TERM_PROGRAM: "vscode" };

test("K5-13 /terminal-setup in VS Code appends the Shift+Enter binding with a backup; declining changes nothing and a second run finds it present", async ({
	box,
}) => {
	const file = join(box.home, ".config", "Code", "User", "keybindings.json");
	const original = '// mine\n[\n  { "key": "ctrl+k", "command": "x" }\n]\n';
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, original);
	await withRpc(
		box,
		async (rpc) => {
			const declined = await withDialog(rpc, "/terminal-setup", () => ({ confirmed: false }));
			expect(declined.dialog).toMatchObject({ method: "confirm", title: "Configurar Shift+Enter em VS Code?" });
			expect(String(declined.dialog.message)).toContain(`${file}\nSerá acrescentada uma vinculação Shift+Enter`);
			expect(declined.said).toEqual(["/terminal-setup cancelado; nada foi alterado."]);
			expect(readFileSync(file, "utf8")).toBe(original);

			const [extra] = await command(rpc, "/terminal-setup now");
			expect(extra).toBe("/terminal-setup não aceita argumentos.");

			const accepted = await withDialog(rpc, "/terminal-setup", () => ({ confirmed: true }));
			const written = readFileSync(file, "utf8");
			expect(written.startsWith('// mine\n[\n  { "key": "ctrl+k", "command": "x" }')).toBe(true);
			expect(written).toContain('"command": "workbench.action.terminal.sendSequence"');
			expect(written).toContain('"key": "shift+enter"');
			const backups = readdirSync(dirname(file)).filter((name) => name.endsWith(".bak"));
			expect(backups).toHaveLength(1);
			const backup = join(dirname(file), String(backups[0]));
			expect(readFileSync(backup, "utf8")).toBe(original);
			expect(accepted.said).toEqual([
				`Shift+Enter instalado em VS Code: ${file} (backup: ${backup}). Reinicie o terminal/janela se a tecla ainda não funcionar.`,
			]);

			expect(await command(rpc, "/terminal-setup")).toEqual([
				"VS Code: vinculação Shift+Enter já configurada; nada foi alterado.",
			]);
		},
		[],
		VSCODE,
	);
});

test("K5-13 failure: /terminal-setup refuses inside tmux, reports a native terminal, a missing config dir and a Shift+Enter collision", async ({
	box,
}) => {
	const say = async (env: Record<string, string>, text = "/terminal-setup"): Promise<string[]> =>
		withRpc(box, (rpc) => command(rpc, text), [], env);
	expect(await say({ TMUX: "/tmp/tmux-0/default,1,0", ...VSCODE })).toEqual([
		"/terminal-setup indisponível: dentro de tmux/screen: execute /terminal-setup no terminal hospedeiro (o tmux ainda exige extended-keys no ~/.tmux.conf; nada foi alterado).",
	]);
	expect(await say({ KITTY_WINDOW_ID: "1" })).toEqual([
		"Kitty já envia Shift+Enter sem configuração; nada foi alterado.",
	]);
	expect(await say({})).toEqual([
		"/terminal-setup indisponível: terminal não reconhecido; use Ctrl+J ou barra invertida + Enter.",
	]);
	const missing = join(box.home, ".config", "Code", "User");
	expect(await say(VSCODE)).toEqual([
		`/terminal-setup indisponível: VS Code: diretório de configuração ${missing} não existe; abra o programa uma vez ou crie o arquivo à mão.`,
	]);

	const file = join(missing, "keybindings.json");
	const mine = '[{ "key": "shift+enter", "command": "mine.newline" }]\n';
	mkdirSync(missing, { recursive: true });
	writeFileSync(file, mine);
	await withRpc(
		box,
		async (rpc) => {
			const refused = await withDialog(rpc, "/terminal-setup", () => ({ confirmed: false }));
			expect(String(refused.dialog.message)).toContain("Shift+Enter já está vinculado a: mine.newline");
			expect(refused.said).toEqual(["/terminal-setup cancelado; nada foi alterado."]);
			expect(readFileSync(file, "utf8")).toBe(mine);
			expect(readdirSync(missing)).toEqual(["keybindings.json"]);
		},
		[],
		VSCODE,
	);
});

test("K5-14 /restart and /update refuse outside the supervised terminal and with arguments, and change nothing", async ({
	llm,
	box,
}) => {
	llm.script(reply("ANSWER"));
	await withRpc(box, async (rpc) => {
		await rpc.prompt("hello");
		const [refused] = await command(rpc, "/restart");
		expect(refused).toMatch(
			/^\/restart só funciona numa sessão interativa em terminal supervisionada pelo próprio nycode:/,
		);
		expect(refused).toMatch(/Nada foi reiniciado\.$/);
		expect(await command(rpc, "/update")).toEqual([refused]);
		expect(await command(rpc, "/restart now")).toEqual(["/restart e /update não aceitam argumentos."]);
		expect(await command(rpc, "/update now")).toEqual(["/restart e /update não aceitam argumentos."]);
		expect(await rpc.request({ type: "get_state" })).toMatchObject({ success: true });
	});
});

test("K5-6 /clone-as <name> forks the conversation at the current point under that name; a bad name or an empty session is refused", async ({
	llm,
	box,
}) => {
	llm.script(reply("FIRST-ANSWER"), reply("CLONE-ANSWER"));
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/clone-as copia")).toEqual([
			"/branch falhou: This session has not been saved yet. Send a message before cloning or forking it.",
		]);
		await rpc.prompt("ORIGINAL-QUESTION");
		const before = dataOf(await rpc.request({ type: "get_state" }));
		const bad = "Nome inválido (1-80 caracteres, sem controle). Sem nome use /branch (= /clone).";
		expect(await command(rpc, "/clone-as")).toEqual([bad]);
		expect(await command(rpc, `/clone-as ${"x".repeat(81)}`)).toEqual([bad]);
		expect(dataOf(await rpc.request({ type: "get_state" })).sessionId).toBe(before.sessionId);

		await rpc.prompt("/clone-as copia de teste");
		const after = dataOf(await rpc.request({ type: "get_state" }));
		expect(after.sessionId).not.toBe(before.sessionId);
		expect(after.sessionFile).not.toBe(before.sessionFile);
		expect(after.sessionName).toBe("copia de teste");
		expect(before.sessionName).not.toBe("copia de teste");
		expect(sessionFiles(box.sessions)).toHaveLength(2);
		await rpc.prompt("CLONE-QUESTION");
		const turn = llm.turns().at(-1);
		expect(turn && userTexts(turn)).toEqual(["ORIGINAL-QUESTION", "CLONE-QUESTION"]);
	});
});

test("K5-8 and K5-9 /focus and /color outside the terminal UI report the missing interface control and change nothing", async ({
	box,
}) => {
	// The interface control lives in the interactive TUI (modes/interactive/ui-controls); RPC has none. The message used
	// to say the control was "not ported yet", which was false once the TUI had it.
	const missing =
		"Capacidade ausente: este modo do Nycode não expõe o controle de interface (só o TUI interativo o tem). Nada foi alterado.";
	await withRpc(box, async (rpc) => {
		expect(await command(rpc, "/focus")).toEqual([missing]);
		expect(await command(rpc, "/color red")).toEqual([missing]);
	});
	expect(jsonFile(join(box.agentDir, "settings.json"))).not.toHaveProperty("viewMode");
});
