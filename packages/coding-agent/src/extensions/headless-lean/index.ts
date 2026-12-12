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
 * 7. Na sessão headless de topo (mesmo critério do item 6), `subagent`, `memory` e `lsp_*` ficam inativas: 0 de 2.091
 *    chamadas em 263 sessões guardadas (2026-11-16) e 0 de 168 sessões `nycode -p` de topo do Terminal-Bench (2026-11-18);
 *    o esquema de `subagent` sozinho pesa ~800 tokens do prefixo. Custo x benefício acima de tudo
 *    substitui a decisão de 2026-11-18 de manter `subagent`. harness.headless.tools=all (NYCODE_HEADLESS_TOOLS) mantém as três; subagentes (depth 1 ou mais) também rodam sem UI e ficam fora do corte.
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
 * 10. Na sessão headless de topo, a descrição do parâmetro `timeout` de `bash` diz que o comando que chega ao timeout não é
 *    morto (120/600 s, pid e log no resultado), quando a política de `headlessBashPolicy` vale (H9, ADR-0053). A política é
 *    calculada uma vez em `session_start`, não a cada pedido.
 *
 * 11. Na sessão headless de topo (mesmo critério), o prompt perde o que os produtos de referência não enviam: as seções
 *    `<mcp_servers>`, `<ponytail>` e `<headless>`, duas linhas de `<rules>` e, do contrato de trabalho, tudo menos o título e as duas
 *    linhas de segurança de `instructions/headless.md` (lidas na hora, o arquivo é a única fonte). O arquivo de contexto do repositório fica.
 *    harness.headless.parity=false (NYCODE_HEADLESS_PARITY=0) desliga só este item (H11, ADR-0054).
 *
 * Medição e contrato: docs/specs/0002-headless-lean.md. harness.headless.lean=false (NYCODE_HEADLESS_LEAN=0) desliga. Reverter: apagar este diretório.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getAgentDir } from "../../config.ts";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { readBuiltinInstruction } from "../../core/prompts/builtin-instructions.ts";
import { SettingsManager } from "../../core/settings/settings-manager.ts";
import { resolveNycodeSettings } from "../../core/settings/settings-nycode.ts";
import { headlessBashPolicy } from "../../core/tools/shell/bash-timeout.ts";
import { addPromptSection } from "../_shared/commands/prompt-options.ts";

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
const HEADLESS_PROMPT_BODY = `Nobody can reply in this run. First decide whether the request is clear. If it contradicts itself or the code, or leaves open a choice that changes the result (which behavior to keep, which data to delete, which format), change no file and end with your questions. Otherwise never ask for permission or confirmation to start: a request for a plan is fulfilled by stating the plan and implementing it in this same turn.
Before the final reply, check the result against the request line by line: run one assertion for each rule and example it states, and for each list of accepted forms one input just outside the list, which must be rejected.`;
/** Bloco só em modo não interativo; fontes e medição em docs/specs/0002-headless-lean.md. */
export const HEADLESS_PROMPT = `<headless>\n${HEADLESS_PROMPT_BODY}\n</headless>`;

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

// The working contract entry, as the core renders it (system-prompt.ts) and as `headlessFloor` leaves it (`Nycode, headless`).
const CONTRACT_ENTRY =
	/(<project_instructions path="[^"]*">\n# Working contract \((?:pi|[Nn]ycode)(?:, headless)?\)\n)[\s\S]*?(\n<\/project_instructions>)/;
const PARITY_SECTIONS = ["mcp_servers", "ponytail", "headless"];
// buildRules in system-prompt.ts adds both lines; the gpt-base-prompt extension words them differently (GPT models only).
const PARITY_DROPPED_RULES = new Set([
	"- Keep to the scope of the request: make the smallest sufficient change and stop once its acceptance criteria are met",
	"- When the task is ambiguous, read the repository's requirements and instructions before deciding what to build",
]);

/** The two safety bullets that end `instructions/headless.md` (the single source); undefined when the file is missing or short. */
export function safetyLines(): string[] | undefined {
	const lines = readBuiltinInstruction("headless")
		?.split("\n")
		.filter((l) => l.startsWith("- "));
	return lines && lines.length >= 2 ? lines.slice(-2) : undefined;
}

/** True when a section may start at `i`: the start of the text or a blank line before it. */
const atSectionStart = (text: string, i: number) => i === 0 || (i >= 2 && text.startsWith("\n\n", i - 2));

/**
 * Removes the first `<tag>...</tag>` section that starts at or after `from`, with one blank-line separator (prompt
 * sections are joined by blank lines): the section followed by a blank line, else the last one at the end of the text.
 * Same result as `(?<=^|\n\n)<tag>[\s\S]*?</tag>\n\n`, then `(?:^|\n\n)<tag>[\s\S]*?</tag>\n*$`, in linear time: a lazy
 * regex rescans the rest of the text for every unterminated opener a repository file may hold.
 */
function stripSection(text: string, tag: string, from: number): string {
	const open = `<${tag}>`;
	const close = `</${tag}>`;
	// only the first opener that may start a section matters: with no closer after it there is none after a later one
	for (let i = text.indexOf(open, from); i !== -1; i = text.indexOf(open, i + 1)) {
		if (!atSectionStart(text, i)) continue;
		let closeAt = text.indexOf(close, i + open.length);
		while (closeAt !== -1 && !text.startsWith("\n\n", closeAt + close.length))
			closeAt = text.indexOf(close, closeAt + 1);
		if (closeAt === -1) break;
		return text.slice(0, i) + text.slice(closeAt + close.length + 2);
	}
	let end = text.length;
	while (end > 0 && text[end - 1] === "\n") end--;
	if (!text.endsWith(close, end)) return text;
	const lastOpen = end - close.length - open.length;
	for (let i = text.indexOf(open, from); i !== -1 && i <= lastOpen; i = text.indexOf(open, i + 1)) {
		if (atSectionStart(text, i)) return text.slice(0, i === 0 ? 0 : i - 2);
	}
	return text;
}

function parityText(text: string, safety: string[] | undefined): string {
	let out = safety
		? text.replace(CONTRACT_ENTRY, (_m, open: string, close: string) => `${open}\n${safety.join("\n")}${close}`)
		: text;
	// the custom sections follow the project context: a repository file may hold look-alikes, which stay
	const contextEnd = out.lastIndexOf("</project_context>");
	const from = contextEnd === -1 ? 0 : contextEnd + "</project_context>".length;
	for (const tag of PARITY_SECTIONS) out = stripSection(out, tag, from);
	// the real <rules> section precedes the project context; repository files may quote one
	const contextStart = out.indexOf("<project_context>");
	const head = contextStart === -1 ? out : out.slice(0, contextStart);
	return (
		head.replace(/<rules>\n[\s\S]*?\n<\/rules>/, (rules) =>
			rules
				.split("\n")
				.filter((line) => !PARITY_DROPPED_RULES.has(line))
				.join("\n"),
		) + (contextStart === -1 ? "" : out.slice(contextStart))
	);
}

/** Item 11: new blocks and strings; the payload is returned only if it changed. */
export function parityPrompt(payload: unknown, safety: string[] | undefined): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined;
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system)) return undefined;
	let changed = false;
	const next = (system as Array<Block | null>).map((b) => {
		if (typeof b?.text !== "string") return b;
		const text = parityText(b.text, safety);
		if (text === b.text) return b;
		changed = true;
		return { ...b, text };
	});
	if (!changed) return undefined;
	(payload as { system: unknown }).system = next;
	return payload;
}

/** A cached block emptied by `parityPrompt` and `splitCwd` is invalid for the API; drop it, its marker moves to the block before. */
export function dropEmptySystemBlocks(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined;
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system) || !(system as Array<Block | null>).some((b) => b?.text?.trim() === "")) return undefined;
	const next: Block[] = [];
	for (const b of system as Array<Block | null>) {
		if (!b) continue;
		if (b.text?.trim() !== "") next.push(b);
		else if (b.cache_control && next.length > 0) {
			const prev = next[next.length - 1] as Block;
			if (!prev.cache_control) next[next.length - 1] = { ...prev, cache_control: b.cache_control };
		}
	}
	(payload as { system: unknown }).system = next;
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

export const BASH_BG_TIMEOUT_DESCRIPTION =
	"Timeout in seconds (default 120, max 600). A command still running at its timeout is not killed: it keeps running in the background, and the result gives its pid and log path.";

/** H9 (ADR-0053): the `bash` tool's `timeout` description matches the 120/600 s policy; new objects, never the shared schema. */
export function rewriteTimeoutDescription(payload: unknown): unknown {
	if (!payload || typeof payload !== "object" || !("tools" in payload)) return undefined;
	const tools = (payload as { tools: unknown }).tools;
	if (!Array.isArray(tools)) return undefined;
	let changed = false;
	for (const t of tools as Array<ToolDecl | null>) {
		const schema = t?.input_schema;
		if (typeof t?.name !== "string" || t.name.toLowerCase() !== "bash" || !schema?.properties) continue;
		const timeout = schema.properties.timeout as { anyOf?: Array<{ type?: string }> } | undefined;
		if (!timeout || typeof timeout !== "object") continue;
		// strict mode wraps the optional parameter as `anyOf: [{type: "number", description}, {type: "null"}]`
		const described = timeout.anyOf
			? {
					...timeout,
					anyOf: timeout.anyOf.map((m) =>
						m.type === "number" ? { ...m, description: BASH_BG_TIMEOUT_DESCRIPTION } : m,
					),
				}
			: { ...timeout, description: BASH_BG_TIMEOUT_DESCRIPTION };
		t.input_schema = { ...schema, properties: { ...schema.properties, timeout: described } };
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
const UNUSED_HEADLESS = /^(subagent|memory|run|task_stop|lsp_[a-z]+)$/;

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

export default function headlessLeanExtension(nycode: ExtensionAPI) {
	// chaves harness.headless.* (env > settings.json global > padrão); lidas no carregamento
	const { lean, trim, tools, floor, parity } = SettingsManager.create(process.cwd(), getAgentDir(), {
		projectTrusted: false,
	}).getNycodeSettings().harness.headless;
	if (!lean) return;
	let bashPolicy: ReturnType<typeof headlessBashPolicy>;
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
		if (topLevel) {
			if (floor) {
				const contract = floorContract(stderrDebug);
				if (contract) changed = headlessFloor(event.payload, contract);
			}
			if (trim) changed = trimDocs(event.payload) ?? changed;
			if (parity) changed = parityPrompt(event.payload, safetyLines()) ?? changed;
		}
		if (!ctx.hasUI) changed = dropBackgroundParam(event.payload) ?? changed;
		// H9 (ADR-0053): decided once in session_start; never reads the settings per request
		if (!ctx.hasUI && bashPolicy?.advertise) changed = rewriteTimeoutDescription(event.payload) ?? changed;
		const out = splitCwd(event.payload) ?? changed;
		return topLevel && parity ? (dropEmptySystemBlocks(event.payload) ?? out) : out;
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
		if (event.systemPrompt.includes("<headless>")) return undefined;
		if (addPromptSection(event, "headless", HEADLESS_PROMPT_BODY)) return undefined;
		return { systemPrompt: `${event.systemPrompt}\n\n${HEADLESS_PROMPT}` };
	});
	nycode.on("session_start", (_event, ctx) => {
		if (ctx.hasUI) return;
		process.env.CLAUDE_CODE_DISABLE_TERMINAL_TITLE ??= "1";
		// Fork snapshot children must keep the parent's exact active tool loadout to preserve prompt cache.
		if (process.env.NYCODE_FORK_SNAPSHOT === "1") return;
		// H9 (ADR-0053): same inputs as the bash tool, from the session's resolved settings (trusted project included),
		// read once here like the tool's own snapshot at creation; a fork child reads nothing (its requests leave early)
		const settings = nycode.getSettings();
		bashPolicy = headlessBashPolicy({
			hasUI: false,
			shellKind: "bash",
			backgroundOnTimeout: resolveNycodeSettings(settings, process.env).tools.bash.backgroundOnTimeout,
			userTimeoutSet: settings.tools?.timeouts?.bash !== undefined,
		});
		const active = nycode.getActiveTools();
		const kept = headlessTools(active, process.argv);
		// subagente (depth >= 1) também roda sem UI e precisa de memory/lsp_*: fica fora do corte
		const keepAll = tools === "all" || !isTopLevelHeadless(false, process.env.NYCODE_SUBAGENT_DEPTH);
		const dropped = keepAll ? kept : dropUnused(kept);
		const next = keepAll || !trim ? dropped : trimTools(dropped);
		if (next.length !== active.length) nycode.setActiveTools(next);
	});
}
