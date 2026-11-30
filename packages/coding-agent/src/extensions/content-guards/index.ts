/**
 * Content Guards Extension
 *
 * 1. Post-tool scanner (`tool_result` on `read` and `web_fetch`): inspects returned text with
 *    `scanUntrustedContent()` and appends a bounded `<security_advisory>` (<= 4000 chars) only when
 *    findings exist (0 tokens added on clean files/pages).
 * 2. Catastrophic write-shrink guard (`tool_call` on `write`): protects existing curated documentation
 *    and plan files (>= 40 lines) against >60% line loss (confirm in TUI, fail-closed block in headless).
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { getAgentDir } from "../../config.ts";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import {
	formatSecurityAdvisory,
	MAX_SECURITY_ADVISORY_CHARS,
	scanUntrustedContent,
} from "../../core/permissions/content-safety.ts";

export const SHRINK_MIN_LINES = 40;
export const SHRINK_MIN_RATIO = 0.4; // newLines / existingLines < 0.40 => >60% shrink
export { MAX_SECURITY_ADVISORY_CHARS };

export type ShrinkGuardDecision =
	| { readonly kind: "allow" }
	| {
			readonly kind: "block_shrink";
			readonly existingLines: number;
			readonly newLines: number;
			readonly ratio: number;
	  };

const CURATED_BASENAMES = new Set(["AGENTS.MD", "CLAUDE.MD", "MEMORY.MD", "STANDING.MD", "ROADMAP.MD", "STATE.MD"]);

/** Counts logical lines in text (a trailing newline does not count as an extra empty line). */
export function countLines(text: string): number {
	if (text.length === 0) return 0;
	const trimmed = text.endsWith("\r\n") ? text.slice(0, -2) : text.endsWith("\n") ? text.slice(0, -1) : text;
	if (trimmed.length === 0) return 0;
	return trimmed.split(/\r?\n/).length;
}

function normalizePosix(p: string): string {
	return p.replaceAll("\\", "/");
}

function activePlansDir(): string {
	return path.resolve(process.env.NYCODE_PLANS_DIR || path.join(getAgentDir(), "plans"));
}

/** True when `filePath` is a curated doc, active plan file, or protected project instruction/state file. */
export function isCuratedFilePath(filePath: string, cwd: string): boolean {
	if (!filePath) return false;
	const resolved = path.resolve(cwd, filePath);
	const baseUpper = path.basename(resolved).toUpperCase();
	if (CURATED_BASENAMES.has(baseUpper)) return true;

	const rel = normalizePosix(path.relative(path.resolve(cwd), resolved));
	if (rel === "docs" || rel.startsWith("docs/")) return true;
	if (rel === "plans" || rel.startsWith("plans/")) return true;
	if (rel.includes("/docs/")) return true;

	const plansRoot = normalizePosix(activePlansDir()).replace(/\/+$/, "");
	const resolvedPosix = normalizePosix(resolved);
	if (resolvedPosix === plansRoot || resolvedPosix.startsWith(`${plansRoot}/`)) return true;

	return false;
}

/** Evaluates whether overwriting `filePath` with `newContent` causes a catastrophic >60% shrink. */
export function evaluateShrinkGuard(filePath: string, newContent: string, cwd: string): ShrinkGuardDecision {
	if (!isCuratedFilePath(filePath, cwd)) return { kind: "allow" };
	const resolved = path.resolve(cwd, filePath);
	let existingContent: string;
	try {
		const stat = fs.statSync(resolved);
		if (!stat.isFile()) return { kind: "allow" };
		existingContent = fs.readFileSync(resolved, "utf-8");
	} catch {
		return { kind: "allow" };
	}

	const existingLines = countLines(existingContent);
	if (existingLines < SHRINK_MIN_LINES) return { kind: "allow" };

	const newLines = countLines(newContent);
	const ratio = newLines / existingLines;
	if (ratio < SHRINK_MIN_RATIO) {
		return { kind: "block_shrink", existingLines, newLines, ratio };
	}
	return { kind: "allow" };
}

function formatShrinkReason(
	filePath: string,
	decision: Extract<ShrinkGuardDecision, { kind: "block_shrink" }>,
): string {
	const lostPct = Math.round((1 - decision.ratio) * 100);
	return (
		`Write shrink guard blocked overwriting curated file "${filePath}": ` +
		`line count drops from ${decision.existingLines} to ${decision.newLines} (-${lostPct}%). ` +
		"Use the edit tool for targeted changes, or confirm explicitly if a full rewrite is intended."
	);
}

export default function contentGuardsExtension(nycode: ExtensionAPI): void {
	nycode.on("tool_result", (event) => {
		if (event.isError) return;
		if (event.toolName !== "read" && event.toolName !== "web_fetch") return;
		const textChunks: string[] = [];
		for (const item of event.content) {
			if (item.type === "text" && item.text.length > 0) textChunks.push(item.text);
		}
		if (textChunks.length === 0) return;

		const findings = scanUntrustedContent(textChunks.join("\n"));
		if (findings.length === 0) return;

		const advisory = formatSecurityAdvisory(findings, event.toolName, MAX_SECURITY_ADVISORY_CHARS);
		return {
			content: [...event.content, { type: "text" as const, text: advisory }],
			...(event.structuredContent !== undefined ? { structuredContent: event.structuredContent } : {}),
		};
	});

	nycode.on("tool_call", async (event, ctx) => {
		if (event.toolName !== "write") return;
		const input = event.input as { path?: unknown; content?: unknown };
		if (typeof input.path !== "string" || typeof input.content !== "string") return;

		const decision = evaluateShrinkGuard(input.path, input.content, ctx.cwd);
		if (decision.kind === "allow") return;

		const reason = formatShrinkReason(input.path, decision);
		if (ctx.hasUI) {
			const confirmed = await ctx.ui.confirm("Allow large shrink on curated file?", reason);
			if (confirmed) return;
			return { block: true, reason };
		}
		// Headless: fail closed.
		return { block: true, reason };
	});
}
