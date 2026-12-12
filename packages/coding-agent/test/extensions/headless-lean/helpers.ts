// Shared fixtures of the headless-lean extension tests (index.test.ts, index-items-8-9.test.ts).
// The floor contract file is read from getAgentDir() (NYCODE_CODING_AGENT_DIR here).
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ext from "../../../src/extensions/headless-lean/index.ts";

export const CC = { type: "ephemeral" };
export const IDENTITY = "You are Claude Code, Anthropic's official CLI for Claude.";
export type Sys = {
	system: Array<{ type: string; text: string; cache_control?: unknown }>;
};
export function must<T>(value: T | undefined, what: string): T {
	if (value === undefined) throw new Error(`missing ${what}`);
	return value;
}

export type Handler = (event: unknown, ctx: unknown) => unknown;
export function load(
	active: string[],
	env: Record<string, string | undefined> = {},
	settings: Record<string, unknown> = {},
) {
	const saved = { ...process.env };
	for (const k of [
		"NYCODE_HEADLESS_LEAN",
		"NYCODE_HEADLESS_FLOOR",
		"NYCODE_HEADLESS_PARITY",
		"NYCODE_HEADLESS_TOOLS",
		"NYCODE_HEADLESS_TRIM",
		"NYCODE_SUBAGENT_DEPTH",
		"NYCODE_CODING_AGENT_DIR",
		"CLAUDE_CODE_DISABLE_TERMINAL_TITLE",
		"NYCODE_BASH_TIMEOUT_BG",
		"CLAUDE_CODE_DISABLE_BACKGROUND_TASKS",
		"NYCODE_FORK_SNAPSHOT",
		"BASH_DEFAULT_TIMEOUT_MS",
		"BASH_MAX_TIMEOUT_MS",
	])
		delete process.env[k];
	// hermetic: a default agent dir keeps the developer's own settings.json out of the run
	process.env.NYCODE_CODING_AGENT_DIR = mkdtempSync(join(tmpdir(), "hlean-agent-"));
	for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v;
	const handlers: Record<string, Handler> = {};
	const sets: string[][] = [];
	let settingsCalls = 0;
	const nycode = {
		on: (name: string, h: Handler) => {
			handlers[name] = h;
		},
		getSettings: () => {
			settingsCalls++;
			return settings;
		},
		getActiveTools: () => active,
		setActiveTools: (next: string[]) => {
			sets.push(next);
		},
	};
	ext(nycode as never);
	const restore = () => {
		for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
		Object.assign(process.env, saved);
	};
	return { handlers, sets, restore, settingsCalls: () => settingsCalls };
}

export const FLOOR = "# Working contract (Nycode, headless)\n\n- Act by default.";
export const BIG = "# Working contract (pi)\n\n## Precedence\n- long rules\n- more";
export const SKILLS =
	"<skills>\n\nThe following skills provide specialized instructions for specific tasks.\nUse the read tool to load a skill's file when the task matches its description.\nResolve relative paths against the skill's directory (parent of SKILL.md). Use absolute paths in tool calls.\n\n<available_skills>\n  <skill>\n    <name>a</name>\n  </skill>\n</available_skills>\n</skills>";
export const REAL = () =>
	`Intro\n\n<project_context>\nProject-specific instructions and guidelines:\n\n<project_instructions path="/x/claude-home/CLAUDE.md">\n${BIG}\n</project_instructions>\n\n<project_instructions path="/x/rules/safety.md">\n# Safety\n</project_instructions>\n</project_context>\n\n${SKILLS}\n\n<cwd>\n/w\n</cwd>\n\n<mcp_servers>\n- a\n</mcp_servers>`;
export const floorPayload = (text = REAL()) => ({
	system: [
		{ type: "text", text: IDENTITY, cache_control: { ...CC } },
		{ type: "text", text, cache_control: { ...CC } },
	],
});

export function withConfig(file: string | null, fn: (dir: string) => void) {
	const dir = mkdtempSync(join(tmpdir(), "hfloor-"));
	if (file !== null) writeFileSync(join(dir, "CLAUDE.headless.md"), file);
	try {
		fn(dir);
	} finally {
		rmSync(dir, { recursive: true });
	}
}
export const run = (
	env: Record<string, string | undefined>,
	ctx: unknown,
	payload: unknown = floorPayload(),
	settings: Record<string, unknown> = {},
) => {
	// item 11 (parity.test.ts) has its own tests; these cover the other items
	const { handlers, restore } = load([], { NYCODE_HEADLESS_PARITY: "0", ...env }, settings);
	try {
		// the bash policy is decided once per session, in session_start
		must(handlers.session_start, "session_start")({}, ctx);
		return must(handlers.before_provider_request, "before_provider_request")({ payload }, ctx) ?? payload; // sem retorno = payload como está
	} finally {
		restore();
	}
};
export const AN = { model: { api: "anthropic-messages" } };
