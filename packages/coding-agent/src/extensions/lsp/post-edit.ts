// Lean automatic post-edit text (errors only) plus honest non-clean verdict notices.
// Why: in 111 sessions about 77% of the post-edit text was noise (repeated config warnings, "no diagnostics",
// warnings and hints). The explicit `lsp_diagnostics` query stays complete, and non-clean states
// (cold, partial, stale, degraded, unchecked) are never misrepresented as clean.
import path from "node:path";
import { Box, Spacer, Text } from "@nycode/tui";
import type { Diagnostic } from "vscode-languageserver-protocol";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { formatLspDiagnostics } from "./_shared/output.ts";
import type { DiagnosticVerdict } from "./budget.ts";

const MAX_ERRORS = 10;

// Errors-only variant of `formatDiagnostic` in _shared/output.ts.
function formatError(file: string, d: Diagnostic, root?: string): string {
	const rel = root ? path.relative(root, file) || path.basename(file) : file;
	const source = d.source ? `${d.source}: ` : "";
	const code = d.code === undefined ? "" : ` [${String(d.code)}]`;
	return `${rel}:${d.range.start.line + 1}:${d.range.start.character + 1} - error: ${source}${d.message}${code}`;
}

export function formatVerdictNotice(verdict: DiagnosticVerdict): string {
	switch (verdict.kind) {
		case "clean":
			return "";
		case "issues":
			return "";
		case "cold":
			return verdict.reason === "warming_up"
				? `[LSP verdict=cold (${verdict.serverId}): server warming up; diagnostics pending]`
				: `[LSP verdict=cold (${verdict.serverId}): diagnostics not published yet]`;
		case "partial":
			return `[LSP verdict=partial (${verdict.serverId}): timed out after ${verdict.budgetMs}ms${verdict.lateQueued ? "; late advisory queued" : ""}]`;
		case "stale":
			return `[LSP verdict=stale (${verdict.serverId}): diagnostics for v${verdict.diagnosticVersion} behind document v${verdict.documentVersion}]`;
		case "degraded":
			return `[LSP verdict=degraded (${verdict.serverId}): ${verdict.errorMessage}]`;
		case "unchecked":
			return verdict.reason === "untrusted_project"
				? "[LSP verdict=unchecked: project LSP config is untrusted]"
				: "[LSP verdict=unchecked: no matching language server]";
	}
}

function formatPostEditErrorsOnly(serverId: string, file: string, diagnostics: Diagnostic[], root?: string): string {
	const errors = diagnostics.filter((d) => d.severity === undefined || d.severity === 1);
	if (errors.length === 0) return "";
	const lines = errors.slice(0, MAX_ERRORS).map((d) => formatError(file, d, root));
	if (errors.length > MAX_ERRORS) lines.push(`… ${errors.length - MAX_ERRORS} more errors`);
	return `⚠️ ${serverId}:\n${lines.join("\n")}`;
}

export function formatPostEditWithVerdict(
	serverId: string,
	file: string,
	diagnostics: Diagnostic[],
	verdict: DiagnosticVerdict,
	root?: string,
): string {
	switch (verdict.kind) {
		case "clean": {
			const errorBlock = formatPostEditErrorsOnly(serverId, file, diagnostics, root);
			return errorBlock;
		}
		case "issues":
			return formatPostEditErrorsOnly(serverId, file, diagnostics, root);
		case "cold":
		case "partial":
		case "stale":
		case "degraded":
		case "unchecked": {
			const notice = formatVerdictNotice(verdict);
			const errorBlock = formatPostEditErrorsOnly(serverId, file, diagnostics, root);
			return errorBlock ? `${notice}\n${errorBlock}` : notice;
		}
	}
}

export function formatPostEdit(
	serverId: string,
	file: string,
	diagnostics: Diagnostic[],
	root?: string,
	verdict?: DiagnosticVerdict,
): string {
	if (verdict !== undefined) {
		return formatPostEditWithVerdict(serverId, file, diagnostics, verdict, root);
	}
	return formatPostEditErrorsOnly(serverId, file, diagnostics, root);
}

export function formatDiagnosticsVerdictSection(
	file: string,
	verdict: DiagnosticVerdict,
	diagnostics: Diagnostic[] = [],
	root?: string,
): string {
	switch (verdict.kind) {
		case "clean":
			return `[LSP verdict=clean (${verdict.serverId}, v${verdict.documentVersion})]: 0 diagnostics for ${file}`;
		case "issues": {
			const header = `[LSP verdict=issues (${verdict.serverId}): ${verdict.errorCount} error(s), ${verdict.warningCount} warning(s)${verdict.truncated ? ", truncated" : ""}]`;
			return `${header}\n${formatLspDiagnostics(verdict.serverId, file, diagnostics, root)}`;
		}
		case "cold":
		case "partial":
		case "stale":
		case "degraded":
		case "unchecked": {
			const notice = formatVerdictNotice(verdict);
			if (diagnostics.length > 0 && verdict.kind === "stale") {
				return `${notice}\n${formatLspDiagnostics(verdict.serverId, file, diagnostics, root)}`;
			}
			return notice;
		}
	}
}

export function oncePerSession(seen: Set<string>, msg: string): boolean {
	if (seen.has(msg)) return false;
	seen.add(msg);
	return true;
}

function customMessageText(content: unknown, details: unknown): string {
	const summary = (details as { summary?: unknown } | undefined)?.summary;
	if (typeof summary === "string") return summary;
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.filter((item): item is { type: string; text: string } => item?.type === "text" && typeof item.text === "string")
		.map((item) => item.text)
		.join("\n");
}

export function registerDiagnosticsRenderer(nycode: ExtensionAPI): void {
	nycode.registerMessageRenderer("lsp-diagnostics", (message, _options, theme) => {
		const text = customMessageText(message.content, message.details);
		const box = new Box(1, 1, (value) => theme.bg("toolSuccessBg", value));
		box.addChild(new Text(theme.fg("toolTitle", theme.bold("lsp_diagnostics")), 0, 0));
		if (text.trim()) {
			box.addChild(new Spacer(1));
			box.addChild(new Text(theme.fg("toolOutput", text), 0, 0));
		}
		return box;
	});
}
