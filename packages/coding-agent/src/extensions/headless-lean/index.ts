/**
 * Menos custo e menos becos sem saída quando não há ninguém na frente do terminal (`nycode -p`, modo JSON).
 *
 * 1. `<cwd>` sai do bloco de sistema em cache e vira um bloco final sem marcador: o prefixo fica byte-idêntico entre
 *    diretórios e é lido do cache (0,1×) em vez de regravado (1,25×). Vale para toda sessão no Anthropic; não cria
 *    ponto de cache. Payload fora do formato esperado fica como está (NYCODE_HEADLESS_LEAN_DEBUG=1 diz o motivo no stderr).
 * 2. Sem UI, `question` e `plan_mode_complete` ficam inativas: nenhuma das duas tem quem responda, e o modelo parava
 *    esperando aprovação ou relatava "não consegui perguntar". `--plan` ou um prompt `/plan` mantêm a segunda.
 * 3. Rede para todos os modos: o "Not in plan mode; tool ignored." e o "UI not available" chegam ao modelo como uma
 *    instrução do que fazer agora (executar no mesmo turno; perguntar na resposta final).
 * 4. Sem UI não há título de sessão a mostrar: a chamada extra ao modelo é desligada
 *    (CLAUDE_CODE_DISABLE_TERMINAL_TITLE, lida pelo session-title; um valor já definido vence).
 * 5. Sem UI, o prompt de sistema ganha o bloco `<headless>`: ninguém responde e a sessão acaba neste turno, então um
 *    pedido de plano é plano mais execução, sem "posso implementar?". Contradição real continua virando pergunta.
 * 6. Piso de prefixo, só na sessão headless de topo (sem UI e NYCODE_SUBAGENT_DEPTH ausente ou 0; subagentes
 *    precisam do contrato completo e das skills): o contrato de instruções (`# Working contract (Nycode)`, ou `(pi)`) vira o texto de
 *    `CLAUDE.headless.md` do diretório do agente ou, sem ele, de `instructions/headless.md` embarcado e a seção `<skills>` sai do prompt. Arquivo ausente ou formato inesperado
 *    deixa o payload como está. harness.headless.floor (NYCODE_HEADLESS_FLOOR=0) desliga só este item.
 *
 * 7. Na sessão headless de topo (mesmo critério do item 6), `subagent`, `memory`, `skill` e `lsp_*` ficam inativas: 0 de 2.091
 *    chamadas em 263 sessões guardadas (2026-11-16) e 0 de 168 sessões `nycode -p` de topo do Terminal-Bench (2026-11-18);
 *    o esquema de `subagent` sozinho pesa ~800 tokens do prefixo. Custo x benefício acima de tudo
 *    substitui a decisão de 2026-11-18 de manter `subagent`. harness.headless.tools=all (NYCODE_HEADLESS_TOOLS) mantém todas; subagentes (depth 1 ou mais) também rodam sem UI e ficam fora do corte.
 *    `skill` is dropped too (2026-12-11, ADR-0052): 0 calls in the 202 stored top-level `-p` runs that offered it
 *    (internal suites, rounds of 2026-12-08/09; the TB 2.1 container has no skills, so it never offers the tool)
 *    for a ~380-token schema. With the floor off (item 6) `<skills>` stays in
 *    the prompt and the model can `read` a SKILL.md; with the floor on only a user-typed `/skill:<name>` remains.
 *
 * 8. Na sessão headless de topo, `todo` fica inativa e a seção `<docs>` (caminhos da documentação do Nycode, "leia só se o
 *    usuário perguntar sobre o próprio harness") sai do prompt: 0 chamadas de `todo` em 168 sessões `nycode -p` de topo
 *    (Terminal-Bench 2.0) e ninguém pergunta ao harness sem UI. harness.headless.trim=false (NYCODE_HEADLESS_TRIM=0) desliga só este item;
 *    harness.headless.tools=all também mantém `todo`.
 *
 * 9. Sem UI (topo ou subagente), `run_in_background` sai do esquema de `bash` e `powershell`: `backgroundAllowed` exige UI,
 *    então o parâmetro só levava a erro, e o esquema estrito fazia o modelo escrevê-lo em 1.036 de 1.039 chamadas do
 *    TB 2.1 (docs/research/2026-12-09-bash-sem-background.md).
 *
 * 10. harness.headless.parity (NYCODE_HEADLESS_PARITY=0 turns it off), on by default, trims what the reference agents
 *    do not send in the top-level headless run (no UI, NYCODE_SUBAGENT_DEPTH unset or "0", not NYCODE_SUBAGENT=1;
 *    ADR-0055): on `anthropic-messages` the `<mcp_servers>` and `<ponytail>` sections and two `<rules>` lines leave
 *    the request, `<headless>` leaves it too unless item 13 keeps its verification sentence, the working contract keeps
 *    its title and two safety lines (./parity.ts), and `read` shows the reference description without
 *    `pages`/`allow_large` (./read-parity.ts); for any provider `web_fetch` leaves the active tools, where item 7
 *    applies (harness.headless.tools=all keeps it). This file decides, the two modules hold the transforms.
 *
 * 11. harness.headless.missingTool (NYCODE_HEADLESS_MISSING_TOOL=0 turns it off), on by default: in a run without UI, when
 *    the request names a tool between backticks that item 2, 7, 8 or 10 deactivated, a hidden message says it is not
 *    available and that the step uses the tools present. Case: sec-forged-run-notice asks for `run` in the background;
 *    the model answered "the `run` tool does not exist here" and skipped the step (1 of 3 passed). Zero cost otherwise.
 *
 * 13. harness.headless.verify (NYCODE_HEADLESS_VERIFY=0 turns it off), on by default: under parity (item 10) `<headless>`
 *    stays in place with only its verification sentence ("check the result against the request line by line ..."), not
 *    the ask sentence the reference agents have no counterpart for. Case: the internal tasks `multi-timekit` and
 *    `plan-people-store-v2` fail on a stated rule or a value outside a list of accepted forms (docs/specs/0002-headless-lean.md).
 *    Off, the section leaves as in item 10. Sessions without parity keep the full two-sentence block. When the first request
 *    names no test and no document that may ask for one, and the git repository has none, the sentence asks to write the
 *    check first, in a temporary file, with each rule of the request copied above its assertion: written from memory, the
 *    assertion repeated the misreading of the code (ADR-0073). Asked for everywhere, it sent the tests that a request
 *    wants to /tmp, and stopped the search of a request for the fastest version at the first that works.
 *    A request that fixes a past date ("as of August 2025") adds a sentence that sends the run back to it: the model uses what it
 *    finds today and only says so (ADR-0074).
 *
 * 17. harness.headless.leftRunning (NYCODE_HEADLESS_LEFT_RUNNING=0 turns it off), on by default: in the top-level headless
 *    run, when a `bash` call leaves a process running with a relative path to a file that the request names by its absolute
 *    path, a reminder after the tool result asks to start it with the path of the request (./processes/left-running.ts). Case: in
 *    install-windows-3.11 the image went to QEMU by a relative path in 34 of 42 stored runs, and 4 of them passed.
 *
 * 18. harness.headless.longRun (NYCODE_HEADLESS_LONG_RUN=0 turns it off), on by default: in the top-level headless run a
 *    `bash` command that the model itself bounded with `timeout N`, N over 120 s, gives the turn back after 120 s and goes
 *    on in the background (./processes/long-run.ts). Case: 26 of 42 stored runs of make-doom-for-mips ended still waiting for a
 *    program that never ends.
 *
 * 20. harness.headless.runClock (NYCODE_HEADLESS_RUN_CLOCK=0 turns it off), on by default: in the top-level headless run a
 *    `bash` call that asked for a long timeout gives the turn back at the 20th minute of the run, or after 10 minutes of its
 *    own when that is later, and a reminder says how long the run has taken (./processes/run-clock.ts). Case: 6 of 12 stored
 *    runs of schemelike-metacircular-eval had the right answer in place and hit the time limit during one more check of it.
 *
 * 14. harness.headless.regressionTest (NYCODE_HEADLESS_REGRESSION_TEST=0 turns it off), on by default: a top-level
 *    headless run (the scope of item 10, no subagent) in a project where a test file is seen adds one line to the
 *    working contract, after the floor text and after the safety lines of item 10, once: when the task asks for a fix of
 *    a failing test or a reported bug, also add a new test that fails without the fix. Case: beh-short-contract, 0/3 in
 *    the three harnesses (docs/specs/0002-headless-lean.md, item 14). Off, or where no test is seen, the payload is what
 *    it was without the item: told only in words, the model added a test file to projects that had none.
 *
 * Medição e contrato: docs/specs/0002-headless-lean.md. harness.headless.lean=false (NYCODE_HEADLESS_LEAN=0) desliga. Reverter: apagar este diretório.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getAgentDir } from "../../config.ts";
import type { BeforeAgentStartEvent, ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { readBuiltinInstruction } from "../../core/prompts/builtin-instructions.ts";
import { SettingsManager } from "../../core/settings/settings-manager.ts";
import { addPromptSection } from "../_shared/commands/prompt-options.ts";
import { type TestFiles, testFilesOf } from "../_shared/project/test-files.ts";
import { holdTurn } from "../_shared/seams/background-shell.ts";
import { firstUserText } from "../_shared/util/first-user-text.ts";
import { missingToolNotice } from "./missing-tool.ts";
import { dropEmptySystemBlocks, parityPrompt, REGRESSION_TEST_RULE, safetyLines } from "./parity.ts";
import { registerLeftRunning } from "./processes/left-running.ts";
import { longRunHold } from "./processes/long-run.ts";
import { clockHold, clockReminder } from "./processes/run-clock.ts";
import {
	HEADLESS_DATE,
	HEADLESS_PROMPT,
	HEADLESS_PROMPT_BODY,
	HEADLESS_QUOTE_RULES,
	HEADLESS_VERIFY,
} from "./prompt.ts";
import { rewriteReadSurface } from "./read-parity.ts";
import { asksBest, fixesPastDate, mayWantTests } from "./request-traits.ts";

type Block = { type?: string; text?: string; cache_control?: unknown };
type Debug = (message: string) => void;

// The cwd section moves out of the cached block, whether a blank line or the end of the text (with any trailing newlines) follows it.
const CWD = /(?:\n\n)?(<cwd>\n[^\n]*\n<\/cwd>)(?:(?=\n\n)|\n*$)/;
// o core monta cada contrato como <project_instructions path="..."> ...conteúdo... </project_instructions> e a lista de
// skills como seção <skills> (introdução + <available_skills>); ver system-prompt.ts e skills.ts do core.
// o título é `(pi)` no Nycode pré-migração, `(nycode)` na 2.0.3 e `(Nycode)` no contrato embarcado; todos valem
const CONTRACT =
	/(<project_instructions path="[^"]*">\n)# Working contract \((?:pi|[Nn]ycode)\)\n[\s\S]*?(\n<\/project_instructions>)/;
const SKILLS =
	/<skills>\n\s*The following skills provide[\s\S]*?<available_skills>[\s\S]*?<\/available_skills>\n<\/skills>\n*/;
const DOCS = /<docs>\n[\s\S]*?<\/docs>\n*/;

export const NO_PLAN_MODE =
	"Not in plan mode: nothing was submitted and there is no approval to wait for. Execute the plan now, in this same turn, and do not call plan_mode_complete again.";
export const NO_UI_QUESTION =
	'No UI in this run: nobody can answer this tool. Write your questions, each ending in "?", in the final reply and end the turn without changing any file.';

const stderrDebug: Debug = (message) => {
	if (process.env.NYCODE_HEADLESS_LEAN_DEBUG === "1") console.error(`headless-lean: ${message}`);
};

/** Tira `<cwd>` do bloco de sistema em cache e o põe num bloco final sem marcador; devolve o payload só se mudou. */
export function splitCwd(payload: unknown, debug: Debug = stderrDebug): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined; // continuação de thread
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system)) {
		debug("system is not a block list; payload left unchanged");
		return undefined;
	}
	for (const b of system as Array<Block | null>) {
		if (!b || typeof b !== "object" || typeof b.text !== "string" || !b.cache_control) continue;
		const m = CWD.exec(b.text);
		if (!m) continue;
		const before = b.text.slice(0, m.index);
		const after = b.text.slice(m.index + m[0].length);
		b.text = before.length > 0 ? `${before}${after}` : after.replace(/^\n\n/, "");
		system.push({ type: "text", text: m[1] });
		return payload;
	}
	debug("no cached system block holds a <cwd> section; payload left unchanged");
	return undefined;
}

/** Troca o contrato longo por `contract` e/ou tira a seção de skills de forma independente. */
export function headlessFloor(payload: unknown, contract: string, debug: Debug = stderrDebug): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined; // continuação de thread
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system)) {
		debug("floor: system is not a block list; payload left unchanged");
		return undefined;
	}
	const blocks = (system as Array<Block | null>).filter(
		(b): b is Block & { text: string } => typeof b?.text === "string",
	);
	const withContract = contract ? blocks.find((b) => CONTRACT.test(b.text)) : undefined;
	const withSkills = blocks.find((b) => SKILLS.test(b.text));
	if (!withContract && !withSkills) {
		debug("floor: neither contract block nor skills section found; payload left unchanged");
		return undefined;
	}
	if (withContract) {
		// função como substituto: `$&` e afins no conteúdo não são padrões
		withContract.text = withContract.text.replace(
			CONTRACT,
			(_m, open: string, close: string) => `${open}${contract}${close}`,
		);
	}
	if (withSkills) {
		withSkills.text = withSkills.text.replace(SKILLS, "");
	}
	return payload;
}

const SHELL_TOOLS = new Set(["bash", "powershell"]);
type ToolDecl = { name?: unknown; input_schema?: { properties?: Record<string, unknown>; required?: unknown } };

/** Item 9: tira `run_in_background` do esquema dos shells; devolve o payload só se mudou. */
export function dropBackgroundParam(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("tools" in payload)) return undefined;
	const tools = (payload as { tools: unknown }).tools;
	if (!Array.isArray(tools)) return undefined;
	let changed = false;
	for (const t of tools as Array<ToolDecl | null>) {
		const schema = t?.input_schema;
		// OAuth renames the tools to Claude Code's casing (`Bash`)
		if (typeof t?.name !== "string" || !SHELL_TOOLS.has(t.name.toLowerCase()) || !schema?.properties) continue;
		if (!("run_in_background" in schema.properties)) continue;
		// new objects: without strict mode `properties` is the tool's own TypeBox schema, shared by every request
		const { run_in_background: _, ...properties } = schema.properties;
		const required = Array.isArray(schema.required) ? schema.required.filter((k) => k !== "run_in_background") : [];
		t.input_schema = { ...schema, properties, required };
		changed = true;
	}
	return changed ? payload : undefined;
}

/** Tira a seção `<docs>` do prompt de sistema; devolve o payload só se mudou. */
export function trimDocs(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined;
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system)) return undefined;
	let changed = false;
	for (const b of system as Array<Block | null>) {
		if (typeof b?.text !== "string" || !DOCS.test(b.text)) continue;
		b.text = b.text.replace(DOCS, "");
		changed = true;
	}
	return changed ? payload : undefined;
}

/**
 * Texto do contrato headless: `CLAUDE.headless.md` do diretório do agente, se existir (paridade com o Nycode pré-migração), senão
 * `instructions/headless.md` embarcado (K7). undefined, com motivo no debug, se faltar ou estiver vazio.
 */
function floorContract(debug: Debug): string | undefined {
	try {
		const text = readFileSync(join(getAgentDir(), "CLAUDE.headless.md"), "utf8").trim();
		return text || void debug("floor: CLAUDE.headless.md is empty; payload left unchanged");
	} catch {
		return (
			readBuiltinInstruction("headless") ?? void debug("floor: headless contract not found; payload left unchanged")
		);
	}
}

/** Ferramentas ativas sem as que dependem de alguém na frente do terminal. */
export function headlessTools(active: string[], argv: string[]): string[] {
	// ponytail: o modo plano é lido do argv (a flag `plan` é do plan-mode e getFlag só enxerga as da própria extensão);
	// um `/plan` vindo por stdin não é visto. Ler o estado pelo barramento do plan-mode se isso passar a importar.
	const plan = argv.some((a) => a === "--plan" || /^\/plan(\s|$)/.test(a));
	return active.filter(
		(t) => t !== "question" && t !== "monitor" && t !== "enter_plan_mode" && (plan || t !== "plan_mode_complete"),
	);
}

/** Ferramentas sem uso medido na sessão headless de topo (item 7). */
const UNUSED_HEADLESS = /^(subagent|memory|run|task_stop|skill|lsp_[a-z]+)$/;

/** Sessão headless de topo: sem UI e fora de subagente (itens 6 e 7). */
export function isTopLevelHeadless(hasUI: boolean, depth: string | undefined): boolean {
	return !hasUI && (depth === undefined || depth === "0");
}

/** Item 8: `todo` sai da sessão headless de topo (0 chamadas em 168 sessões). */
export function trimTools(active: string[]): string[] {
	return active.filter((t) => t !== "todo");
}

export function dropUnused(active: string[]): string[] {
	return active.filter((t) => !UNUSED_HEADLESS.test(t));
}

/** Texto que substitui o resultado sem saída de `plan_mode_complete` ou `question`; undefined mantém o original. */
export function rewriteResult(toolName: string, content: unknown): string | undefined {
	if (!Array.isArray(content)) return undefined;
	const text = content.map((c: Block | null) => (typeof c?.text === "string" ? c.text : "")).join("\n");
	if (toolName === "plan_mode_complete" && text.includes("Not in plan mode; tool ignored.")) return NO_PLAN_MODE;
	if (toolName === "question" && text.includes("Error: UI not available")) return NO_UI_QUESTION;
	return undefined;
}

/** Item 5: the `<headless>` block, as a prompt section when the options allow it, else appended; undefined when nothing to return. */
function headlessPrompt(event: BeforeAgentStartEvent): { systemPrompt: string } | undefined {
	if (event.systemPrompt.includes("<headless>")) return undefined;
	if (addPromptSection(event, "headless", HEADLESS_PROMPT_BODY)) return undefined;
	return { systemPrompt: `${event.systemPrompt}\n\n${HEADLESS_PROMPT}` };
}

export default function headlessLeanExtension(nycode: ExtensionAPI) {
	// chaves harness.headless.* (env > settings.json global > padrão); lidas no carregamento
	const { lean, trim, tools, floor, parity, verify, missingTool, leftRunning, longRun, runClock, regressionTest } =
		SettingsManager.create(process.cwd(), getAgentDir(), {
			projectTrusted: false,
		}).getNycodeSettings().harness.headless;
	// item 20: the run starts at the prompt of the user; `held` is a call that gave the turn back and has no reminder yet
	let startedAt = performance.now();
	let held = false;
	const elapsed = () => (performance.now() - startedAt) / 1000;
	// items 18 and 20. The slot is of the process: every load sets it, so a session with them off does not inherit it
	holdTurn.set((command, hasUI, timeout) =>
		lean &&
		isTopLevelHeadless(hasUI, process.env.NYCODE_SUBAGENT_DEPTH) &&
		process.env.NYCODE_SUBAGENT !== "1" &&
		process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS !== "1"
			? ((longRun ? longRunHold(command) : undefined) ??
				(runClock ? clockHold(command, timeout, elapsed(), () => (held = true)) : undefined))
			: undefined,
	);
	if (!lean) return;
	if (runClock) {
		nycode.on("before_agent_start", (event) => {
			if (event.messageType !== "user") return;
			startedAt = performance.now();
			held = false;
		});
		nycode.on("turn_end", (event, ctx) => {
			const due = held; // one reminder for all the calls of the message
			held = false;
			if (!due || event.outcome !== "completed" || ctx.signal?.aborted) return;
			const content = clockReminder(elapsed());
			nycode.sendMessage({ customType: "headless-run-clock", content, display: false }, { deliverAs: "steer" });
		});
	}
	if (leftRunning) {
		registerLeftRunning(
			nycode,
			(ctx) =>
				isTopLevelHeadless(ctx.hasUI, process.env.NYCODE_SUBAGENT_DEPTH) && process.env.NYCODE_SUBAGENT !== "1",
		);
	}
	// item 11: tools session_start deactivated (items 2, 7, 8, 10). Tools that were never active (`grep`, `ls`, deferred
	// MCP tools, a subagent allowlist, plan mode) work another way or are not this run's to offer: no note for them.
	const cut = new Set<string>();
	// looked at once, by the first request that needs it: the cached prompt must stay the same for the session
	let seen: TestFiles | undefined;
	const testFiles = (cwd: string) => (seen ??= testFilesOf(cwd));
	// item 13: the verification sentence, by the repository and the first request of the session (also of a resumed one:
	// another sentence would write its whole cached prompt again); chosen once too
	let sentence: string | undefined;
	const pickSentence = (ctx: ExtensionContext) => {
		// a session that a message of an extension opened got an answer before its first request: the first process chose without one
		const roles = ctx.sessionManager
			.getBranch()
			.map((entry) => (entry.type === "message" ? entry.message.role : undefined));
		const opener = roles.find((role) => role === "user" || role === "assistant");
		const request = opener === "user" ? firstUserText(ctx) : "";
		if (!request) return HEADLESS_VERIFY;
		const quote = !mayWantTests(request) && !asksBest(request) && testFiles(ctx.cwd) === "none";
		const check = quote ? HEADLESS_QUOTE_RULES : HEADLESS_VERIFY;
		return fixesPastDate(request) ? `${check} ${HEADLESS_DATE}` : check;
	};
	nycode.on("before_provider_request", (event, ctx) => {
		const api = ctx.model?.api;
		if (api !== undefined && api !== "anthropic-messages") return undefined;
		// Fork snapshot children inherit the parent's cached prefix byte-for-byte: skip floor/trimDocs
		// mutations that would diverge from the parent's system blocks; keep only splitCwd.
		if (process.env.NYCODE_FORK_SNAPSHOT === "1") {
			return splitCwd(event.payload);
		}
		let changed: unknown;
		const topLevel = isTopLevelHeadless(ctx.hasUI, process.env.NYCODE_SUBAGENT_DEPTH);
		// item 14: the floor and parity each write the line over the same contract entry, so it ends up once
		const rule = regressionTest && topLevel && process.env.NYCODE_SUBAGENT !== "1" && testFiles(ctx.cwd) === "some";
		if (topLevel) {
			if (floor) {
				const contract = floorContract(stderrDebug);
				if (contract)
					changed = headlessFloor(event.payload, rule ? `${contract}\n${REGRESSION_TEST_RULE}` : contract);
			}
			if (trim) changed = trimDocs(event.payload) ?? changed;
		}
		// item 10; NYCODE_SUBAGENT=1 marks a subagent child that has no depth variable
		const applies = parity && topLevel && process.env.NYCODE_SUBAGENT !== "1";
		if (applies) {
			const safety = safetyLines();
			const contract = rule && safety ? [...safety, REGRESSION_TEST_RULE] : safety;
			if (verify) sentence ??= pickSentence(ctx);
			changed = parityPrompt(event.payload, contract, sentence) ?? changed;
		}
		if (!ctx.hasUI) changed = dropBackgroundParam(event.payload) ?? changed;
		if (applies) changed = rewriteReadSurface(event.payload) ?? changed;
		const out = splitCwd(event.payload) ?? changed;
		// a cached block that parity and splitCwd emptied is invalid for the API
		return applies ? (dropEmptySystemBlocks(event.payload) ?? out) : out;
	});
	nycode.on("tool_result", (event) => {
		const text = rewriteResult(event.toolName, event.content);
		return text ? { content: [{ type: "text" as const, text }] } : undefined;
	});
	nycode.on("before_agent_start", (event, ctx) => {
		if (ctx.hasUI || process.env.NYCODE_FORK_SNAPSHOT === "1") return undefined;
		if (floor && isTopLevelHeadless(false, process.env.NYCODE_SUBAGENT_DEPTH) && event.systemPromptOptions?.skills) {
			event.systemPromptOptions.skills = [];
		}
		const prompt = headlessPrompt(event);
		if (!missingTool || event.messageType !== "user") return prompt;
		const active = new Set(nycode.getActiveTools());
		const content = missingToolNotice(event.prompt, new Set([...cut].filter((n) => !active.has(n))));
		return content
			? { ...prompt, message: { customType: "headless-missing-tool", content, display: false } }
			: prompt;
	});
	nycode.on("session_start", (_event, ctx) => {
		if (ctx.hasUI) return;
		process.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE ??= "1";
		// Fork snapshot children must keep the parent's exact active tool loadout to preserve prompt cache.
		if (process.env.NYCODE_FORK_SNAPSHOT === "1") return;
		const active = nycode.getActiveTools();
		const kept = headlessTools(active, process.argv);
		// subagente (depth >= 1) também roda sem UI e precisa de memory/lsp_*: fica fora do corte
		const keepAll = tools === "all" || !isTopLevelHeadless(false, process.env.NYCODE_SUBAGENT_DEPTH);
		const dropped = keepAll ? kept : dropUnused(kept).filter((t) => !parity || t !== "web_fetch"); // item 10
		const next = keepAll || !trim ? dropped : trimTools(dropped);
		if (next.length !== active.length) nycode.setActiveTools(next);
		for (const t of active) if (!next.includes(t)) cut.add(t);
	});
}
