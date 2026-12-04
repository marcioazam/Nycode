/**
 * CLI argument parsing and help display
 */

import type { ThinkingLevel } from "@nycode/agent-core";
import chalk from "chalk";
import { readFileSync } from "fs";
import { APP_NAME, CONFIG_DIR_NAME, ENV_AGENT_DIR, ENV_SESSION_DIR } from "../config.ts";
import type { ExtensionFlag } from "../core/extensions/types.ts";
import type { AppMode } from "../core/project-trust.ts";
import { getToolListError, type TuiMode } from "../core/settings-manager.ts";

export type Mode = "text" | "json" | "rpc" | "acp";

export interface Args {
	provider?: string;
	model?: string;
	fallbackModel?: string;
	apiKey?: string;
	systemPrompt?: string;
	appendSystemPrompt?: string[];
	excludeDynamicSystemPromptSections?: boolean;
	thinking?: ThinkingLevel;
	continue?: boolean;
	resume?: boolean;
	help?: boolean;
	version?: boolean;
	mode?: Mode;
	name?: string;
	noSession?: boolean;
	session?: string;
	sessionId?: string;
	fork?: string;
	sessionDir?: string;
	models?: string[];
	tools?: string[];
	excludeTools?: string[];
	noTools?: boolean;
	noBuiltinTools?: boolean;
	extensions?: string[];
	noExtensions?: boolean;
	noMcp?: boolean;
	print?: boolean;
	/** --output-schema <file>: JSON Schema the final answer must follow (print and json modes). */
	outputSchema?: string;
	/** --output-last-message/-o <file>: write the final answer's text to this file (print and json modes). */
	outputLastMessage?: string;
	export?: string;
	noSkills?: boolean;
	skills?: string[];
	promptTemplates?: string[];
	noPromptTemplates?: boolean;
	themes?: string[];
	useTheme?: string;
	noThemes?: boolean;
	noContextFiles?: boolean;
	listModels?: string | true;
	offline?: boolean;
	tuiMode?: TuiMode;
	verbose?: boolean;
	projectTrustOverride?: boolean;
	/** --bypass/--dangerously-skip-permissions (true) or --safe/--no-bypass (false); undefined leaves the variable and settings in charge. */
	bypassPermissions?: boolean;
	/** Maximum cumulative session spend in USD before stopping further turns. */
	maxBudgetUsd?: number;
	/** Maximum number of assistant turns per prompt run. */
	maxTurns?: number;
	/** Minimal deterministic mode skipping user/project auto-discovery and stored auth.json. */
	bare?: boolean;
	/** Troubleshooting mode disabling project trust and bypass permissions. */
	safeMode?: boolean;
	/** Hardened mode locking bypass permissions off and disabling execution/network tools unless explicitly allowed. */
	restricted?: boolean;
	/** Explicit control over interactive permission prompts (--permission-prompts [none|auto] / --no-permission-prompts). */
	permissionPrompts?: boolean;
	/** Explicit permission mode (--permission-mode <default|acceptEdits|plan|dontAsk|bypassPermissions|auto>). */
	permissionMode?: "default" | "acceptEdits" | "plan" | "dontAsk" | "bypassPermissions" | "auto";
	/** Path to a UTF-8 file containing prompt text (--prompt-file <path>). */
	promptFile?: string;
	/** Path to a fork snapshot manifest JSON (--fork-from-snapshot <path>). */
	forkFromSnapshot?: string;
	/** Restrict instruction files to managed settings/CLAUDE.md only (--managed-only). */
	managedOnly?: boolean;
	/** Inline JSON Schema or @path for validated headless structured output (--json-schema <schema>). */
	jsonSchemaRaw?: string;
	/** Explicit headless output format (--output-format <text|json|stream-json>). */
	outputFormat?: "text" | "json" | "stream-json";
	/** Forward subagent text/thinking deltas in stream-json output (--forward-subagent-text). */
	forwardSubagentText?: boolean;
	/** Emit hook lifecycle events in stream-json output (--include-hook-events). */
	includeHookEvents?: boolean;
	/** Send prompts verbatim without @file, /command, /skill, or template expansion (--verbatim-prompts). */
	verbatimPrompts?: boolean;
	/** Run inside an isolated git worktree (-w / --worktree [name]). */
	worktree?: string | true;
	/** Open a --worktree session inside a new tmux window (--tmux). */
	tmux?: boolean;
	/** Start the session detached in the background (--bg / --background). */
	background?: boolean;
	/** Resume or start a session linked to a PR (--from-pr [url|number|branch]). */
	fromPr?: string | true;
	messages: string[];
	fileArgs: string[];
	/** Unknown flags (potentially extension flags) - map of flag name to value */
	unknownFlags: Map<string, boolean | string>;
	/**
	 * The restriction and resource flags (tools, extensions, skills, prompt templates, themes, system prompts,
	 * context files, project trust, scoped models) with their values, as typed and in order. nycode repeats them in the
	 * command a terminal resumes it with (OSC 7577).
	 */
	resumeFlags: string[];
	diagnostics: Array<{ type: "warning" | "error"; message: string }>;
}

const VALID_THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
const SAFE_WORKTREE_NAME = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

export function isSafeWorktreeNameArg(value: string): boolean {
	return SAFE_WORKTREE_NAME.test(value);
}

export function isValidThinkingLevel(level: string): level is ThinkingLevel {
	return VALID_THINKING_LEVELS.includes(level as ThinkingLevel);
}

export function normalizeSessionName(value: string): string | undefined {
	const name = value.trim();
	return name.length > 0 ? name : undefined;
}

export type OutputSchemaLoad = { kind: "schema"; schema: Record<string, unknown> } | { kind: "error"; message: string };

/** Read and parse an `--output-schema` file for `appMode`; only print and json modes accept a schema object. */
export function loadOutputSchema(path: string, appMode: AppMode): OutputSchemaLoad {
	if (appMode !== "print" && appMode !== "json") {
		return { kind: "error", message: "--output-schema requires --print or --mode json" };
	}
	let text: string;
	try {
		text = readFileSync(path, "utf-8");
	} catch (error) {
		return { kind: "error", message: `--output-schema: cannot read ${path}: ${(error as Error).message}` };
	}
	let schema: unknown;
	try {
		schema = JSON.parse(text);
	} catch (error) {
		return { kind: "error", message: `--output-schema: ${path} is not valid JSON: ${(error as Error).message}` };
	}
	// Trust boundary: user-supplied file content.
	if (typeof schema !== "object" || schema === null || Array.isArray(schema)) {
		return { kind: "error", message: `--output-schema: ${path} must contain a JSON Schema object` };
	}
	return { kind: "schema", schema: schema as Record<string, unknown> };
}
export type RegisteredExtensionFlagMap = ReadonlyMap<string, Pick<ExtensionFlag, "type">>;

/** Built-in extension flags declared as boolean so they never consume a following positional prompt. */
const BUILTIN_BOOLEAN_EXTENSION_FLAGS = new Set(["plan", "strict-mcp-config"]);

function parseBooleanFlagLiteral(raw: string): boolean | undefined {
	const normalized = raw.trim().toLowerCase();
	if (normalized === "true" || normalized === "1") return true;
	if (normalized === "false" || normalized === "0") return false;
	return undefined;
}

// Without these a resumed session would have other tools, resources or instructions than the one that ran, possibly
// more access. The other flags either live in the session (model, thinking level, name), pick the session, are
// cosmetic, or are secrets (--api-key) a terminal must not store.
const RESUME_FLAGS = new Set([
	"--tools",
	"-t",
	"--exclude-tools",
	"-xt",
	"--no-tools",
	"-nt",
	"--no-builtin-tools",
	"-nbt",
	"--extension",
	"-e",
	"--no-extensions",
	"-ne",
	"--no-mcp",
	"--skill",
	"--no-skills",
	"-ns",
	"--prompt-template",
	"--no-prompt-templates",
	"-np",
	"--theme",
	"--no-themes",
	"--no-context-files",
	"-nc",
	"--system-prompt",
	"--append-system-prompt",
	"--approve",
	"-a",
	"--no-approve",
	"-na",
	"--models",
]);

export function parseArgs(args: string[], extensionFlags?: RegisteredExtensionFlagMap): Args {
	const result: Args = {
		messages: [],
		fileArgs: [],
		unknownFlags: new Map(),
		resumeFlags: [],
		diagnostics: [],
	};

	// Pre-scan for --verbatim-prompts (stopping at --) so @file tokens appearing before the flag
	// are also preserved in result.messages instead of being parsed into result.fileArgs.
	let verbatimPrompts = false;
	for (const candidate of args) {
		if (candidate === "--") break;
		if (candidate === "--verbatim-prompts") {
			verbatimPrompts = true;
			break;
		}
	}

	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		const flagStart = i;

		if (arg === "--") {
			for (const positionalArg of args.slice(i + 1)) {
				if (!verbatimPrompts && positionalArg.startsWith("@")) {
					result.fileArgs.push(positionalArg.slice(1));
				} else {
					result.messages.push(positionalArg);
				}
			}
			break;
		} else if (arg === "--help" || arg === "-h") {
			result.help = true;
		} else if (arg === "--version" || arg === "-v") {
			result.version = true;
		} else if (arg === "--mode" || arg.startsWith("--mode=")) {
			const hasEquals = arg.startsWith("--mode=");
			const mode = hasEquals ? arg.slice("--mode=".length) : args[i + 1];
			if (!hasEquals && (mode === undefined || mode.startsWith("-"))) {
				result.diagnostics.push({ type: "error", message: "--mode requires text, json, rpc, or acp" });
				continue;
			}
			if (!hasEquals) i++;
			if (mode !== "text" && mode !== "json" && mode !== "rpc" && mode !== "acp") {
				result.diagnostics.push({
					type: "error",
					message: `Invalid mode "${mode}". Valid values: text, json, rpc, acp`,
				});
				continue;
			}
			result.mode = mode;
		} else if (arg === "--continue" || arg === "-c") {
			result.continue = true;
		} else if (arg === "--resume" || arg === "-r") {
			result.resume = true;
		} else if (arg === "--provider" && i + 1 < args.length) {
			result.provider = args[++i];
		} else if (arg === "--model" && i + 1 < args.length) {
			result.model = args[++i];
		} else if (arg === "--fallback-model") {
			const pattern = args[i + 1];
			if (pattern === undefined || pattern.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--fallback-model requires a model pattern" });
				continue;
			}
			result.fallbackModel = args[++i];
		} else if (arg === "--api-key" && i + 1 < args.length) {
			result.apiKey = args[++i];
		} else if (arg === "--system-prompt" && i + 1 < args.length) {
			result.systemPrompt = args[++i];
		} else if (arg === "--append-system-prompt" && i + 1 < args.length) {
			result.appendSystemPrompt = result.appendSystemPrompt ?? [];
			result.appendSystemPrompt.push(args[++i]);
		} else if (arg === "--exclude-dynamic-system-prompt-sections") {
			result.excludeDynamicSystemPromptSections = true;
		} else if (arg === "--name" || arg === "-n") {
			if (i + 1 < args.length) {
				result.name = args[++i];
			} else {
				result.diagnostics.push({ type: "error", message: "--name requires a value" });
			}
		} else if (arg === "--no-session") {
			result.noSession = true;
		} else if (arg === "--session" && i + 1 < args.length) {
			result.session = args[++i];
		} else if (arg === "--session-id" && i + 1 < args.length) {
			result.sessionId = args[++i];
		} else if (arg === "--fork" && i + 1 < args.length) {
			result.fork = args[++i];
		} else if (arg === "--session-dir" && i + 1 < args.length) {
			result.sessionDir = args[++i];
		} else if (arg === "--models" && i + 1 < args.length) {
			result.models = args[++i]
				.split(",")
				.map((s) => s.trim())
				.filter((pattern) => pattern.length > 0);
		} else if (arg === "--no-tools" || arg === "-nt") {
			result.noTools = true;
		} else if (arg === "--no-builtin-tools" || arg === "-nbt") {
			result.noBuiltinTools = true;
		} else if ((arg === "--tools" || arg === "-t") && i + 1 < args.length) {
			const tools = args[++i]
				.split(",")
				.map((s) => s.trim())
				.filter((name) => name.length > 0);
			const error = getToolListError(tools);
			if (error) {
				result.diagnostics.push({ type: "error", message: `${arg}: ${error}` });
			} else {
				result.tools = tools;
			}
		} else if ((arg === "--exclude-tools" || arg === "-xt") && i + 1 < args.length) {
			result.excludeTools = args[++i]
				.split(",")
				.map((s) => s.trim())
				.filter((name) => name.length > 0);
		} else if (arg === "--thinking" && i + 1 < args.length) {
			const level = args[++i];
			if (isValidThinkingLevel(level)) {
				result.thinking = level;
			} else {
				result.diagnostics.push({
					type: "warning",
					message: `Invalid thinking level "${level}". Valid values: ${VALID_THINKING_LEVELS.join(", ")}`,
				});
			}
		} else if (arg === "--print" || arg === "-p") {
			result.print = true;
			const next = args[i + 1];
			if (
				next !== undefined &&
				(verbatimPrompts || !next.startsWith("@")) &&
				(!next.startsWith("-") || next.startsWith("---"))
			) {
				result.messages.push(next);
				i++;
			}
		} else if (arg === "--output-schema" || arg.startsWith("--output-schema=")) {
			const hasEquals = arg.startsWith("--output-schema=");
			const path = hasEquals ? arg.slice("--output-schema=".length) : args[i + 1];
			if (!path || (!hasEquals && path.startsWith("-"))) {
				result.diagnostics.push({ type: "error", message: "--output-schema requires a JSON Schema file path" });
			} else {
				result.outputSchema = path;
				if (!hasEquals) i++;
			}
		} else if (arg === "--output-last-message" || arg === "-o") {
			const path = args[i + 1];
			if (path === undefined || path.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: `${arg} requires a file path` });
			} else {
				result.outputLastMessage = path;
				i++;
			}
		} else if (arg === "--export" && i + 1 < args.length) {
			result.export = args[++i];
		} else if (arg.startsWith("--export=")) {
			const exportPath = arg.slice("--export=".length);
			if (exportPath.length === 0) {
				result.diagnostics.push({ type: "error", message: "--export requires a file path" });
			} else {
				result.export = exportPath;
			}
		} else if ((arg === "--extension" || arg === "-e") && i + 1 < args.length) {
			result.extensions = result.extensions ?? [];
			result.extensions.push(args[++i]);
		} else if (arg === "--no-extensions" || arg === "-ne") {
			result.noExtensions = true;
		} else if (arg === "--no-mcp") {
			result.noMcp = true;
		} else if (arg === "--skill" && i + 1 < args.length) {
			result.skills = result.skills ?? [];
			result.skills.push(args[++i]);
		} else if (arg === "--prompt-template" && i + 1 < args.length) {
			result.promptTemplates = result.promptTemplates ?? [];
			result.promptTemplates.push(args[++i]);
		} else if (arg === "--theme" && i + 1 < args.length) {
			result.themes = result.themes ?? [];
			result.themes.push(args[++i]);
		} else if (arg === "--use-theme") {
			const themeName = args[i + 1];
			if (themeName === undefined || themeName.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--use-theme requires a theme name" });
			} else {
				result.useTheme = themeName;
				i++;
			}
		} else if (arg === "--no-skills" || arg === "-ns") {
			result.noSkills = true;
		} else if (arg === "--no-prompt-templates" || arg === "-np") {
			result.noPromptTemplates = true;
		} else if (arg === "--no-themes") {
			result.noThemes = true;
		} else if (arg === "--no-context-files" || arg === "-nc") {
			result.noContextFiles = true;
		} else if (arg === "--list-models") {
			// Check if next arg is a search pattern (not a flag or file arg)
			if (i + 1 < args.length && !args[i + 1].startsWith("-") && !args[i + 1].startsWith("@")) {
				result.listModels = args[++i];
			} else {
				result.listModels = true;
			}
		} else if (arg.startsWith("--list-models=")) {
			const pattern = arg.slice("--list-models=".length);
			result.listModels = pattern.length > 0 ? pattern : true;
		} else if (arg === "--tui-mode") {
			const mode = args[i + 1];
			if (mode === "regular" || mode === "fullscreen") {
				result.tuiMode = mode;
				i++;
			} else if (mode === undefined || mode.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--tui-mode requires regular or fullscreen" });
			} else {
				i++;
				result.diagnostics.push({
					type: "error",
					message: `Invalid TUI mode "${mode}". Valid values: regular, fullscreen`,
				});
			}
		} else if (arg === "--verbose") {
			result.verbose = true;
		} else if (arg === "--approve" || arg === "-a") {
			result.projectTrustOverride = true;
		} else if (arg === "--no-approve" || arg === "-na") {
			result.projectTrustOverride = false;
		} else if (arg === "--bypass" || arg === "--dangerously-skip-permissions") {
			// nycode: K3 permission-bypass flags (--bypass, --dangerously-skip-permissions, --safe, --no-bypass)
			result.bypassPermissions = true;
		} else if (arg === "--safe" || arg === "--no-bypass") {
			result.bypassPermissions = false;
		} else if (arg === "--max-budget-usd") {
			const raw = args[i + 1];
			if (raw === undefined || raw.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--max-budget-usd requires a positive number" });
				continue;
			}
			i++;
			const parsedNum = Number(raw);
			if (!Number.isFinite(parsedNum) || parsedNum <= 0) {
				result.diagnostics.push({
					type: "error",
					message: `Invalid --max-budget-usd "${raw}". Expected a finite number > 0`,
				});
				continue;
			}
			result.maxBudgetUsd = parsedNum;
		} else if (arg === "--max-turns") {
			const raw = args[i + 1];
			if (raw === undefined || raw.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--max-turns requires an integer >= 1" });
				continue;
			}
			i++;
			const parsedInt = Number(raw);
			if (!Number.isInteger(parsedInt) || parsedInt < 1) {
				result.diagnostics.push({
					type: "error",
					message: `Invalid --max-turns "${raw}". Expected an integer >= 1`,
				});
				continue;
			}
			result.maxTurns = parsedInt;
		} else if (arg === "--bare") {
			result.bare = true;
		} else if (arg === "--safe-mode") {
			result.safeMode = true;
		} else if (arg === "--restricted") {
			result.restricted = true;
		} else if (arg === "--no-permission-prompts") {
			result.permissionPrompts = false;
		} else if (arg === "--permission-prompts") {
			const next = args[i + 1];
			if (next === undefined || next.startsWith("-") || next.startsWith("@")) {
				result.permissionPrompts = true;
			} else if (next === "none") {
				result.permissionPrompts = false;
				i++;
			} else if (next === "auto" || next === "host") {
				result.permissionPrompts = true;
				i++;
			} else {
				i++;
				result.diagnostics.push({
					type: "error",
					message: `Invalid --permission-prompts "${next}". Valid values: none, auto, host`,
				});
			}
		} else if (arg === "--permission-mode") {
			const next = args[i + 1];
			if (
				next === "default" ||
				next === "acceptEdits" ||
				next === "plan" ||
				next === "dontAsk" ||
				next === "bypassPermissions" ||
				next === "auto"
			) {
				result.permissionMode = next;
				i++;
			} else if (next === undefined || next.startsWith("-") || next.startsWith("@")) {
				result.diagnostics.push({
					type: "error",
					message:
						"--permission-mode requires one of: default, acceptEdits, plan, dontAsk, bypassPermissions, auto",
				});
			} else {
				i++;
				result.diagnostics.push({
					type: "error",
					message: `Invalid --permission-mode "${next}". Valid values: default, acceptEdits, plan, dontAsk, bypassPermissions, auto`,
				});
			}
		} else if (arg === "--offline") {
			result.offline = true;
		} else if (arg === "--prompt-file") {
			const filePath = args[i + 1];
			if (filePath === undefined || filePath.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--prompt-file requires a file path" });
				continue;
			}
			result.promptFile = args[++i];
		} else if (arg === "--fork-from-snapshot") {
			const snapshotPath = args[i + 1];
			if (snapshotPath === undefined || snapshotPath.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--fork-from-snapshot requires a manifest path" });
				continue;
			}
			result.forkFromSnapshot = args[++i];
		} else if (arg === "--managed-only") {
			result.managedOnly = true;
		} else if (arg === "--json-schema" || arg.startsWith("--json-schema=")) {
			const hasEquals = arg.startsWith("--json-schema=");
			const raw = hasEquals ? arg.slice("--json-schema=".length) : args[i + 1];
			if (!raw || (!hasEquals && raw.startsWith("-"))) {
				result.diagnostics.push({ type: "error", message: "--json-schema requires a JSON schema or @file path" });
				continue;
			}
			result.jsonSchemaRaw = raw;
			if (!hasEquals) i++;
		} else if (arg === "--output-format") {
			const fmt = args[i + 1];
			if (fmt === undefined || fmt.startsWith("-")) {
				result.diagnostics.push({ type: "error", message: "--output-format requires text, json, or stream-json" });
				continue;
			}
			i++;
			if (fmt !== "text" && fmt !== "json" && fmt !== "stream-json") {
				result.diagnostics.push({
					type: "error",
					message: `Invalid --output-format "${fmt}". Valid values: text, json, stream-json`,
				});
				continue;
			}
			result.outputFormat = fmt;
		} else if (arg === "--forward-subagent-text") {
			result.forwardSubagentText = true;
		} else if (arg === "--include-hook-events") {
			result.includeHookEvents = true;
		} else if (arg === "--verbatim-prompts") {
			result.verbatimPrompts = true;
		} else if (arg.startsWith("--worktree=")) {
			const val = arg.slice("--worktree=".length).trim();
			result.worktree = val.length > 0 ? val : true;
		} else if (arg === "-w" || arg === "--worktree") {
			const next = args[i + 1];
			if (next !== undefined && isSafeWorktreeNameArg(next)) {
				result.worktree = args[++i];
			} else {
				result.worktree = true;
			}
		} else if (arg === "--tmux") {
			result.tmux = true;
		} else if (arg === "--bg" || arg === "--background") {
			result.background = true;
		} else if (arg.startsWith("--from-pr=")) {
			const val = arg.slice("--from-pr=".length).trim();
			result.fromPr = val.length > 0 ? val : true;
		} else if (arg === "--from-pr") {
			const next = args[i + 1];
			if (next !== undefined && !next.startsWith("-") && !next.startsWith("@") && !/\s/.test(next)) {
				result.fromPr = args[++i];
			} else {
				result.fromPr = true;
			}
		} else if (arg.startsWith("@")) {
			if (verbatimPrompts) {
				result.messages.push(arg);
			} else {
				result.fileArgs.push(arg.slice(1)); // Remove @ prefix
			}
		} else if (arg.startsWith("--")) {
			const eqIndex = arg.indexOf("=");
			if (eqIndex !== -1) {
				const flagName = arg.slice(2, eqIndex);
				const rawVal = arg.slice(eqIndex + 1);
				const registered = extensionFlags?.get(flagName);
				if (registered?.type === "boolean") {
					const parsedBool = parseBooleanFlagLiteral(rawVal);
					if (parsedBool === undefined) {
						result.diagnostics.push({
							type: "error",
							message: `Extension flag "--${flagName}" expects true or false, got "${rawVal}"`,
						});
					} else {
						result.unknownFlags.set(flagName, parsedBool);
					}
				} else {
					result.unknownFlags.set(flagName, rawVal);
				}
			} else {
				const flagName = arg.slice(2);
				const registered = extensionFlags?.get(flagName);
				const next = args[i + 1];
				if (registered ? registered.type === "boolean" : BUILTIN_BOOLEAN_EXTENSION_FLAGS.has(flagName)) {
					result.unknownFlags.set(flagName, true);
				} else if (registered?.type === "string") {
					if (next !== undefined && !next.startsWith("-")) {
						result.unknownFlags.set(flagName, next);
						i++;
					} else {
						result.unknownFlags.set(flagName, true);
					}
				} else if (next !== undefined && !next.startsWith("-") && !next.startsWith("@")) {
					result.unknownFlags.set(flagName, next);
					i++;
				} else {
					result.unknownFlags.set(flagName, true);
				}
			}
		} else if (arg.startsWith("-") && !arg.startsWith("--")) {
			result.diagnostics.push({ type: "error", message: `Unknown option: ${arg}` });
		} else if (!arg.startsWith("-")) {
			result.messages.push(arg);
		}

		// As typed, with the value the branch above consumed: a terminal compares the resume command with nycode's
		// command line, so `-t read` must stay `-t read` and `./ext.ts` must stay relative (Rex does).
		if (RESUME_FLAGS.has(arg)) {
			result.resumeFlags.push(...args.slice(flagStart, i + 1));
		}
	}

	if (result.outputFormat !== undefined && result.mode === undefined) {
		if (result.outputFormat === "stream-json" || result.outputFormat === "json") {
			result.mode = "json";
		} else if (result.print) {
			result.mode = "text";
		}
	}

	if (
		(result.safeMode || result.restricted) &&
		(result.bypassPermissions === true || result.permissionMode === "bypassPermissions")
	) {
		const modeFlag = result.restricted ? "--restricted" : "--safe-mode";
		result.diagnostics.push({
			type: "error",
			message: `${modeFlag} cannot be combined with --bypass, --dangerously-skip-permissions, or --permission-mode bypassPermissions`,
		});
	}

	return result;
}

/**
 * Second-pass reconciliation after extensions load and register their CLI flag schemas.
 * Restores trailing positional arguments that Pass 1 greedily attached to boolean extension
 * flags (e.g. `nycode --plan "Fix the bug"` -> `plan = true`, `messages = ["Fix the bug"]`).
 */
export function reconcileExtensionFlags(
	rawArgs: string[],
	parsed: Args,
	extensions: ReadonlyArray<{ flags: ReadonlyMap<string, { type: "boolean" | "string" }> }>,
): Args {
	if (parsed.unknownFlags.size === 0) return parsed;
	const registered = new Map<string, { type: "boolean" | "string" }>();
	for (const ext of extensions) {
		for (const [name, flag] of ext.flags) {
			if (!registered.has(name)) {
				registered.set(name, { type: flag.type });
			}
		}
	}
	if (registered.size === 0) return parsed;
	const reparsed = parseArgs(rawArgs, registered);
	parsed.messages = reparsed.messages;
	parsed.fileArgs = reparsed.fileArgs;
	parsed.unknownFlags = reparsed.unknownFlags;
	parsed.diagnostics = reparsed.diagnostics;
	return parsed;
}

export function printHelp(extensionFlags?: ExtensionFlag[]): void {
	const extensionFlagsText =
		extensionFlags && extensionFlags.length > 0
			? `\n${chalk.bold("Extension CLI Flags:")}\n${extensionFlags
					.map((flag) => {
						const value = flag.type === "string" ? " <value>" : "";
						const description = flag.description ?? `Registered by ${flag.extensionPath}`;
						return `  --${flag.name}${value}`.padEnd(30) + description;
					})
					.join("\n")}\n`
			: "";
	console.log(`${chalk.bold(APP_NAME)} - AI coding assistant with read, bash, edit, write tools

${chalk.bold("Usage:")}
  ${APP_NAME} [options] [--] [@files...] [messages...]

${chalk.bold("Commands:")}
  ${APP_NAME} install <source> [-l]     Install extension source and add to settings
  ${APP_NAME} remove <source> [-l]      Remove extension source from settings
  ${APP_NAME} uninstall <source> [-l]   Alias for remove
  ${APP_NAME} update [source|self|nycode]   Update Nycode, extensions, or model catalogs
  ${APP_NAME} list                      List installed extensions from settings
  ${APP_NAME} config [-l]               Open TUI to enable/disable package resources (Tab switches scope)
  ${APP_NAME} auth <command>            Log in or out, print credentials, or check provider readiness
  ${APP_NAME} mcp <command>             Manage MCP servers
  ${APP_NAME} plugin <command>          Manage plugins (install/uninstall/update/validate/list/details/prune/configure)
  ${APP_NAME} auto-mode <command>       Inspect or audit opt-in auto mode (defaults/config/critique/reset)
  ${APP_NAME} agents [--running|--json] List detached background sessions started with --bg
  ${APP_NAME} attach <id|name>          Attach terminal to a running background session
  ${APP_NAME} logs <id|name> [-f] [-n]  Show or follow background session logs
  ${APP_NAME} stop|kill <id|name>       Stop or force-kill a background session (preserves transcript)
  ${APP_NAME} rm <id|name> [--force]    Remove a background session and its worktree
  ${APP_NAME} respawn [<id>|--all]      Restart background session(s) on the current binary
  ${APP_NAME} doctor [--json]           Run passive read-only installation and configuration checks
  ${APP_NAME} purge [path] [options]    Remove local sessions and orphan checkpoints (--older-than, --all, --dry-run, --yes)
  ${APP_NAME} <command> --help          Show help for install/remove/uninstall/update/list/config/auth/mcp/doctor/purge

${chalk.bold("Options:")}
  --provider <name>              Provider to search for --model (requires --model)
  --model <pattern>              Model pattern or ID (supports "provider/id" and optional ":<thinking>")
  --fallback-model <pattern>     Fallback model pattern for overload and refusal recovery
  --api-key <key>                API key (defaults to env vars)
  --system-prompt <text>         System prompt (default: coding assistant prompt)
  --append-system-prompt <text>  Append text or file contents to the system prompt (can be used multiple times)
  --exclude-dynamic-system-prompt-sections
                                 Move dynamic prompt sections out of the system prompt onto the first user turn
  --mode <mode>                  Output mode: text (default), json, rpc, or acp (Agent Client Protocol on stdio)
  --output-format <format>       Headless output format: text, json (single JSON result), or stream-json (JSONL stream)
  --json-schema <schema|@file>   Require structured headless output matching the JSON Schema (exit 2 on retry exhaustion)
  --forward-subagent-text        Emit subagent_message_delta events in stream-json output
  --include-hook-events          Emit hook_started and hook_response events in stream-json output
  --verbatim-prompts             Send prompts verbatim without @file, /command, /skill, or template expansion
  --prompt-file <path>           Read initial prompt text from a UTF-8 file
  --fork-from-snapshot <path>    Start from a cache-preserving fork snapshot manifest
  --managed-only                 Load only managed instruction files (ignore project/user CLAUDE.md and AGENTS.md)
  --print, -p                    Non-interactive mode: process prompt and exit
  --output-schema <file>         JSON Schema file the final answer must follow (print and json modes)
  --output-last-message, -o <file>  Write the final answer to a file (print and json modes; refuses symlinks)
  --continue, -c                 Continue the most recent session for the current directory
  --resume, -r                   Pick a session to resume
  --session <path|id>            Open a session by file path or full/partial ID
  --session-id <id>              Use the current directory's existing session with the ID, creating it otherwise
  --fork <path|id>               Fork a session by file path or full/partial ID into the current directory
  --session-dir <dir>            Directory for session storage and lookup (overrides ${ENV_SESSION_DIR} and the sessionDir setting)
  --agent-dir <dir>              Config directory for settings, auth, and resources (overrides ${ENV_AGENT_DIR})
  --no-session                   Don't save session (ephemeral)
  --name, -n <name>              Set session display name
  --models <patterns>            Comma-separated model patterns for Ctrl+P cycling
                                 Supports globs (anthropic/*, *sonnet*) and fuzzy matching
  --no-tools, -nt                Disable all tools by default (built-in and extension)
  --no-builtin-tools, -nbt       Disable built-in tools by default but keep extension/custom tools enabled
  --tools, -t <tools>            Comma-separated allowlist of tool names or patterns (*) to enable
                                 Keeps MCP tools unless an entry starts with mcp__
                                 Only +name/-name entries add to or remove from the defaults
  --exclude-tools, -xt <tools>   Comma-separated denylist of tool names or patterns (*) to disable
                                 Applies to all tools, MCP tools included
  --thinking <level>             Set thinking level: off, minimal, low, medium, high, xhigh, max
  --extension, -e <path>         Load an extension file or builtin:<name> (can be used multiple times)
  --no-extensions, -ne           Disable extension discovery and built-in extensions (explicit -e paths still work)
  --no-mcp                       Disable built-in MCP support: no servers connect and no MCP tools
  --skill <path>                 Load a skill file or directory (can be used multiple times)
  --no-skills, -ns               Disable skills discovery and loading
  --prompt-template <path>       Load a prompt template file or directory (can be used multiple times)
  --no-prompt-templates, -np     Disable prompt template discovery and loading
  --theme <path>                 Load a theme file or directory (can be used multiple times)
  --use-theme <name[/name]>      Set the initial interactive theme for this run
  --no-themes                    Disable theme discovery and loading
  --no-context-files, -nc        Disable AGENTS.md and CLAUDE.md discovery and loading
  --export <file> [output]       Export session file to HTML and exit
  --list-models [search]         List available models (with optional fuzzy search)
  --verbose                      Force verbose startup (overrides quietStartup setting)
  --tui-mode <mode>              TUI mode: fullscreen (default) or regular
  --approve, -a                  Trust project-local files for this run
  --no-approve, -na              Ignore project-local files for this run
  --bypass, --dangerously-skip-permissions
                                 Auto-approve permission prompts for this run (deny rules still apply)
  --safe, --no-bypass            Keep permission prompts for this run (overrides NYCODE_BYPASS_PERMISSIONS and settings)
  --max-budget-usd <amount>      Abort further turns once cumulative session spend reaches <amount> USD
  --max-turns <count>            Maximum number of assistant turns per prompt run
  --bare                         Minimal mode: skip user/project auto-discovery, auto-memory, non-managed hooks, and auth.json
  --safe-mode                    Troubleshooting mode: disable project trust and bypass permissions
  --restricted                   Hardened mode: lock bypass off, disable project trust and execution/network tools
  --permission-prompts [none|auto]
                                 Control interactive permission prompts ("none" auto-denies ask verdicts)
  --no-permission-prompts        Auto-deny any tool call that would require an interactive permission prompt
  --permission-mode <mode>       Permission mode: default, acceptEdits, plan, dontAsk, bypassPermissions, auto
  --worktree, -w [name]          Create and run in an isolated git worktree
  --tmux                         Open a --worktree session inside a new tmux window
  --bg, --background             Start detached in the background (manage via agents/attach/logs/stop/rm/respawn)
  --from-pr [url|number|branch]  Resume or start a session linked to a pull request (defaults to current branch PR)
  --offline                      Disable startup network operations (same as NYCODE_OFFLINE=1)
  --                             End option parsing; treat remaining arguments as messages/files
  --help, -h                     Show this help
  --version, -v                  Show version number

Extensions can register additional flags (e.g., --plan from plan-mode extension).${extensionFlagsText}

${chalk.bold("Examples:")}
  # Print a provider API key for an external client
  ${APP_NAME} auth print-api-key --provider openai

  # Print an OAuth bearer token for an external client (refreshes if expired)
  ${APP_NAME} auth print-bearer-token --provider openai-codex

  # Interactive mode
  ${APP_NAME}

  # Interactive mode with initial prompt
  ${APP_NAME} "List all .ts files in src/"

  # Include files in initial message
  ${APP_NAME} @prompt.md @image.png "What color is the sky?"

  # Non-interactive mode (process and exit)
  ${APP_NAME} -p "List all .ts files in src/"

  # Prompt beginning with a dash
  ${APP_NAME} -p -- "- Summarize these points"

  # Multiple messages (interactive)
  ${APP_NAME} "Read package.json" "What dependencies do we have?"

  # Continue previous session
  ${APP_NAME} --continue "What did we discuss?"

  # Start a named session
  ${APP_NAME} --name "Refactor auth module"

  # Use different model
  ${APP_NAME} --provider openai --model gpt-4o-mini "Help me refactor this code"

  # Use model with provider prefix (no --provider needed)
  ${APP_NAME} --model openai/gpt-4o "Help me refactor this code"

  # Use model with thinking level shorthand
  ${APP_NAME} --model sonnet:high "Solve this complex problem"

  # Limit model cycling to specific models
  ${APP_NAME} --models claude-sonnet,claude-haiku,gpt-4o

  # Limit to a specific provider with glob pattern
  ${APP_NAME} --models "github-copilot/*"

  # Cycle models with fixed thinking levels
  ${APP_NAME} --models sonnet:high,haiku:low

  # Start with a specific thinking level
  ${APP_NAME} --thinking high "Solve this complex problem"

  # Read-only mode (no file modifications possible)
  ${APP_NAME} --tools read,grep,find,ls -p "Review the code in src/"

  # Add codemode to the default tools
  ${APP_NAME} --tools +codemode

  # Codemode with only the tools of one MCP server
  ${APP_NAME} --tools read,bash,codemode,'mcp__radius__*'

  # Disable one tool while keeping the rest available
  ${APP_NAME} --exclude-tools ask_question

  # Export a session file to HTML
  ${APP_NAME} --export ~/${CONFIG_DIR_NAME}/agent/sessions/--path--/session.jsonl
  ${APP_NAME} --export session.jsonl output.html

${chalk.bold("Environment Variables:")}
  ANTHROPIC_AUTH_TOKEN             - Anthropic bearer auth token
  ANTHROPIC_API_KEY                - Anthropic Claude API key
  ANTHROPIC_OAUTH_TOKEN            - Anthropic OAuth token (alternative to API key)
  ANT_LING_API_KEY                 - Ant Ling API key
  OPENAI_API_KEY                   - OpenAI GPT API key
  AZURE_OPENAI_API_KEY             - Azure OpenAI API key
  AZURE_OPENAI_BASE_URL            - Azure OpenAI/Cognitive Services base URL (e.g. https://{resource}.openai.azure.com)
  AZURE_OPENAI_RESOURCE_NAME       - Azure OpenAI resource name (alternative to base URL)
  AZURE_OPENAI_API_VERSION         - Azure OpenAI API version (default: v1)
  AZURE_OPENAI_DEPLOYMENT_NAME_MAP - Azure OpenAI model=deployment map (comma-separated)
  DEEPSEEK_API_KEY                 - DeepSeek API key
  NVIDIA_API_KEY                   - NVIDIA NIM API key
  GEMINI_API_KEY                   - Google Gemini API key
  GROQ_API_KEY                     - Groq API key
  CEREBRAS_API_KEY                 - Cerebras API key
  XAI_API_KEY                      - xAI Grok API key
  FIREWORKS_API_KEY                - Fireworks API key
  TOGETHER_API_KEY                 - Together AI API key
  BASETEN_API_KEY                  - Baseten API key
  OPENROUTER_API_KEY               - OpenRouter API key
  AI_GATEWAY_API_KEY               - Vercel AI Gateway API key
  ZAI_API_KEY                      - ZAI Coding Plan API key (Global)
  ZAI_CODING_CN_API_KEY            - ZAI Coding Plan API key (China)
  MISTRAL_API_KEY                  - Mistral API key
  MINIMAX_API_KEY                  - MiniMax API key
  MOONSHOT_API_KEY                 - Moonshot AI API key
  OPENCODE_API_KEY                 - OpenCode Zen/OpenCode Go API key
  KIMI_API_KEY                     - Kimi For Coding API key
  META_API_KEY                     - Meta Model API key
  CLOUDFLARE_API_KEY               - Cloudflare API token (Workers AI and AI Gateway)
  CLOUDFLARE_ACCOUNT_ID            - Cloudflare account id (required for both)
  CLOUDFLARE_GATEWAY_ID            - Cloudflare AI Gateway slug (required for AI Gateway)
  QWEN_TOKEN_PLAN_TEAM_API_KEY     - Qwen Token Plan Team API key (international region)
  QWEN_TOKEN_PLAN_TEAM_CN_API_KEY  - Qwen Token Plan Team API key (China region)
  QWEN_TOKEN_PLAN_INDIVIDUAL_API_KEY - Qwen Token Plan Individual API key (international region)
  QWEN_TOKEN_PLAN_INDIVIDUAL_CN_API_KEY - Qwen Token Plan Individual API key (China region)
  XIAOMI_API_KEY                   - Xiaomi MiMo API key (api.xiaomimimo.com billing)
  XIAOMI_TOKEN_PLAN_CN_API_KEY     - Xiaomi MiMo Token Plan API key (China region)
  XIAOMI_TOKEN_PLAN_AMS_API_KEY    - Xiaomi MiMo Token Plan API key (Amsterdam region)
  XIAOMI_TOKEN_PLAN_SGP_API_KEY    - Xiaomi MiMo Token Plan API key (Singapore region)
  AWS_PROFILE                      - AWS profile for Amazon Bedrock
  AWS_ACCESS_KEY_ID                - AWS access key for Amazon Bedrock
  AWS_SECRET_ACCESS_KEY            - AWS secret key for Amazon Bedrock
  AWS_BEARER_TOKEN_BEDROCK         - Bedrock API key (bearer token)
  AWS_REGION                       - AWS region for Amazon Bedrock (e.g., us-east-1)
  ${ENV_AGENT_DIR.padEnd(32)} - Config directory (default: ~/${CONFIG_DIR_NAME}/agent, overridden by --agent-dir)
  ${ENV_SESSION_DIR.padEnd(32)} - Session storage directory (overridden by --session-dir)
  NYCODE_PACKAGE_DIR                   - Override package directory (for Nix/Guix store paths)
  NYCODE_OFFLINE                       - Disable startup network operations when set to 1/true/yes
  NYCODE_SELF_UPDATE_COMMAND           - Command nycode update runs to update Nycode itself ({packageName}, {version}, {installSpec})
  NYCODE_MODEL_CATALOG_URL             - Model catalog server base URL (no default: only the bundled model data is used)
  NYCODE_SHARE_VIEWER_URL              - Viewer base URL for /share (no default: without it /share prints only the gist link)

${chalk.bold("Built-in Tool Names:")}
  read       - Read file contents
  bash       - Execute bash commands
  powershell - Execute PowerShell commands on Windows
  edit       - Edit files with find/replace
  write      - Write files (creates/overwrites)
  grep       - Search file contents (read-only, off by default)
  find       - Find files by glob pattern (read-only, off by default)
  ls         - List directory contents (read-only, off by default)
`);
}
