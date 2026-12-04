/**
 * Shared monotonic turn-level tool-scope controller for Claude commands and skills (`allowed-tools` / `disallowed-tools`).
 *
 * Intersects active tools monotonically (never widens), enforces per-tool argument scopes on `tool_call`,
 * restores removed tools as a delta on `agent_settled` or leaving plan mode, and resets cleanly on `session_start`.
 */

import * as os from "node:os";
import * as path from "node:path";
import type { ExtensionAPI } from "../../../core/extensions/types.ts";
import { isPlanModeState, PLAN_MODE_CHANNEL } from "../events/plan-mode-state.ts";
import { checkoutRoot } from "../project/project-root.ts";
import { matchesBashRules } from "../rules/bash-rules.ts";
import { matchesPathRules } from "../rules/path-rules.ts";
import { agentNamesIn, matchesAgentRules, matchesDomainRules, matchesSkillRules } from "../rules/scope-rules.ts";
import { fileToolTarget } from "../rules/tool-target.ts";
import { type ParsedCommand, type PathRuleTool, substituteVars } from "./command-file.ts";

export interface ToolScopeController {
	/** Apply `allowed-tools` and `disallowed-tools` from a parsed command or skill file. */
	apply(parsed: ParsedCommand, vars: Record<string, string | undefined>): void;
	/** Drop active argument scopes and restore removed tools as a delta on the current active set. */
	lift(): void;
	/** Clear pending state without mutating active tools (called on `session_start`). */
	reset(): void;
}

function substitutePathRule(rule: string, vars: Record<string, string | undefined>): string {
	const substituted = substituteVars(rule, vars);
	return rule.trimStart().startsWith("${CLAUDE_") && path.isAbsolute(substituted) ? `/${substituted}` : substituted;
}

function scopeVerdict(
	rules: string[] | undefined,
	tool: string,
	subjectLabel: string,
	subject: string,
	label: string,
	matches: (rules: string[]) => boolean,
): { block: true; reason: string } | undefined {
	if (!rules) return undefined;
	if (matches(rules)) return undefined;
	return {
		block: true,
		reason: `allowed-tools: ${tool} is scoped for this ${label}.\nAllowed: ${rules.join(", ")}\n${subjectLabel}: ${subject}`,
	};
}

function scopedPathRules(
	pathRules: Partial<Record<PathRuleTool, string[]>>,
	granted: string[],
	vars: Record<string, string | undefined>,
): Partial<Record<PathRuleTool, string[]>> {
	const result: Partial<Record<PathRuleTool, string[]>> = {};
	for (const [tool, rules] of Object.entries(pathRules)) {
		if (granted.includes(tool)) result[tool as PathRuleTool] = rules.map((rule) => substitutePathRule(rule, vars));
	}
	return result;
}

export interface ToolScopeOptions {
	/** Register an `agent_settled` handler to call `lift()` automatically. Default: true. */
	autoLiftOnSettled?: boolean;
}

/** Attach a turn-scoped tool-restriction controller to `nycode`. */
export function createToolScopeController(
	nycode: ExtensionAPI,
	label: "command" | "skill",
	options: ToolScopeOptions = {},
): ToolScopeController {
	let pendingRestore: string[] | undefined;
	let tookAway = new Set<string>();
	let pendingBashRules: string[] | undefined;
	let pendingDomainRules: string[] | undefined;
	let pendingAgentRules: string[] | undefined;
	let pendingSkillRules: string[] | undefined;
	let pendingPathRules: Partial<Record<PathRuleTool, string[]>> | undefined;

	function captureRestorePoint(): string[] {
		const original = pendingRestore ?? nycode.getActiveTools();
		pendingRestore = original;
		return original;
	}

	function noteTakenAway(): void {
		if (!pendingRestore) return;
		const active = new Set(nycode.getActiveTools());
		tookAway = new Set(pendingRestore.filter((tool) => !active.has(tool)));
	}

	function lift(): void {
		pendingBashRules = undefined;
		pendingDomainRules = undefined;
		pendingAgentRules = undefined;
		pendingSkillRules = undefined;
		pendingPathRules = undefined;
		const original = pendingRestore;
		if (!original) return;
		const active = nycode.getActiveTools();
		const keep = new Set([...active, ...tookAway]);
		nycode.setActiveTools([
			...original.filter((tool) => keep.has(tool)),
			...active.filter((tool) => !original.includes(tool)),
		]);
		pendingRestore = undefined;
		tookAway = new Set();
	}

	function reset(): void {
		pendingRestore = undefined;
		tookAway = new Set();
		pendingBashRules = undefined;
		pendingDomainRules = undefined;
		pendingAgentRules = undefined;
		pendingSkillRules = undefined;
		pendingPathRules = undefined;
	}

	function apply(parsed: ParsedCommand, vars: Record<string, string | undefined>): void {
		const allowed = parsed.allowedTools;
		if (allowed) {
			const original = captureRestorePoint();
			const granted = allowed.filter((tool) => original.includes(tool));
			nycode.setActiveTools(granted);
			noteTakenAway();
			pendingBashRules = granted.includes("bash")
				? parsed.bashRules?.map((rule) => substituteVars(rule, vars))
				: undefined;
			pendingDomainRules = granted.includes("web_fetch") ? parsed.domainRules : undefined;
			pendingAgentRules = granted.includes("subagent") ? parsed.agentRules : undefined;
			pendingSkillRules = granted.includes("slash_command") ? parsed.skillRules : undefined;
			pendingPathRules = parsed.pathRules ? scopedPathRules(parsed.pathRules, granted, vars) : undefined;
		}
		const disallowed = parsed.disallowedTools;
		if (disallowed && disallowed.length > 0) {
			captureRestorePoint();
			nycode.setActiveTools(nycode.getActiveTools().filter((tool) => !disallowed.includes(tool)));
			noteTakenAway();
		}
	}

	if (options.autoLiftOnSettled !== false) {
		nycode.on("agent_settled", () => {
			lift();
		});
	}

	nycode.events?.on(PLAN_MODE_CHANNEL, (data) => {
		if (isPlanModeState(data) && !data.active) lift();
	});

	nycode.on("tool_call", (event, ctx) => {
		const input = event.input as Record<string, unknown>;
		const text = (value: unknown): string => (typeof value === "string" ? value : "");
		if (event.toolName === "bash")
			return scopeVerdict(pendingBashRules, "bash", "Command", text(input.command), label, (rules) =>
				matchesBashRules(text(input.command), rules),
			);
		if (event.toolName === "web_fetch")
			return scopeVerdict(pendingDomainRules, "web_fetch", "Url", text(input.url), label, (rules) =>
				matchesDomainRules(text(input.url), rules),
			);
		if (event.toolName === "subagent") {
			const names = agentNamesIn(input);
			return scopeVerdict(pendingAgentRules, "subagent", "Agents", names.join(", "), label, (rules) =>
				matchesAgentRules(names, rules),
			);
		}
		if (event.toolName === "slash_command")
			return scopeVerdict(pendingSkillRules, "slash_command", "Command", text(input.command), label, (rules) =>
				matchesSkillRules(text(input.command), rules),
			);
		const rules = pendingPathRules?.[event.toolName as PathRuleTool];
		if (!rules) return undefined;
		const filePath = fileToolTarget(event) ?? "";
		const anchors = { cwd: ctx.cwd, projectRoot: checkoutRoot(ctx.cwd), home: os.homedir() };
		if (filePath && matchesPathRules(filePath, rules, anchors)) return undefined;
		return {
			block: true,
			reason: `allowed-tools: ${event.toolName} is scoped for this ${label}.\nAllowed: ${rules.join(", ")}\nPath: ${filePath}`,
		};
	});

	return { apply, lift, reset };
}
