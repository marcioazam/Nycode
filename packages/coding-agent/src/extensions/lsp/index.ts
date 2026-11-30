import fs from "node:fs/promises";
import path from "node:path";
import { Box, Spacer, Text } from "@nycode/tui";
import { Type } from "typebox";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { LateAdvisoryQueue, LSP_HOOK_WALL_BUDGET_MS, withWallBudget } from "../../core/lsp/budget.ts";
import { dependentsOf } from "../../core/lsp/cascade.ts";
import { type DiagnosticVerdict, verdictLine } from "../../core/lsp/verdict.ts";
import { experimentalEnabled } from "../../core/settings-nycode.ts";
import { loadLspConfig } from "./_shared/config/config.ts";
import { isPathIncluded, matchesAnyGlob } from "./_shared/glob.ts";
import { formatLspDiagnostics, formatWarnings, hasIssueOutput, joinSections } from "./_shared/output.ts";
import { findProjectRoot, normalizeRelativePath, resolveCommand, toAbsolutePath } from "./_shared/paths.ts";
import type { LspServerConfig } from "./_shared/types.ts";
import { LspClient } from "./client.ts";
import { DiagnosticsLedger, DiagnosticsStore } from "./diagnostics.ts";
// Post-edit text carries errors only (see post-edit.ts).
import { formatPostEdit, oncePerSession } from "./post-edit.ts";
import { registerLspActions } from "./tools.ts";

const DEFAULT_DIAGNOSTICS_WAIT_MS = 1_500;
const DEFAULT_MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

interface MatchedServer {
	server: LspServerConfig;
	root: string;
	relFile: string;
}

function getEventPath(input: Record<string, unknown>): string | undefined {
	return typeof input.path === "string" && input.path.trim() ? input.path : undefined;
}

async function readTextFile(file: string): Promise<string> {
	return fs.readFile(file, "utf8");
}

async function fileSizeAllowed(file: string, limit: number): Promise<boolean> {
	const stat = await fs.stat(file);
	return stat.size <= limit;
}

function languageIdForFile(server: LspServerConfig, file: string): string {
	const extension = path.extname(file);
	return server.languageIdByExtension?.[extension] ?? (extension.replace(/^\./, "") || "plaintext");
}

function couldMatchBeforeRoot(file: string, cwd: string, include?: string[], exclude?: string[]): boolean {
	const candidates = [...new Set([normalizeRelativePath(path.relative(cwd, file)), path.basename(file)])];
	const included =
		!include || include.length === 0 || candidates.some((candidate) => matchesAnyGlob(include, candidate));
	if (!included) return false;
	return !candidates.some((candidate) => matchesAnyGlob(exclude, candidate));
}

function clientKey(serverId: string, root: string): string {
	return `${serverId}\u0000${root}`;
}

function formatUnknownResult(value: unknown): string {
	if (value === null || value === undefined) return "No result";
	if (typeof value === "string") return value;
	return JSON.stringify(value, null, 2);
}

function textToolResult(text: string) {
	return { content: [{ type: "text" as const, text }], details: {} };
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

function registerDiagnosticsRenderer(nycode: ExtensionAPI): void {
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

class LspManager {
	private readonly diagnostics = new DiagnosticsStore();
	private readonly ledger = process.env.NYCODE_LSP_LEDGER === "1" ? new DiagnosticsLedger() : undefined;
	private readonly clients = new Map<string, LspClient>();
	private readonly backoff = new Map<string, { retryAt: number; attempts: number; reason: string }>();
	// Warnings and failures already shown in this session (see post-edit.ts).
	private readonly reported = new Set<string>();
	/** experimental.lspV2: honest verdicts and dependents in the post-edit text. */
	v2 = false;

	async matchingServers(
		ctx: ExtensionContext,
		file: string,
	): Promise<{ matches: MatchedServer[]; warnings: string[]; workspace: string }> {
		const loaded = await loadLspConfig(ctx);
		const warnings = [...loaded.warnings];
		const projectLayer = loaded.layers.find((layer) => layer.scope === "project");
		const workspace = projectLayer ? path.dirname(projectLayer.dir) : ctx.cwd;
		const matches: MatchedServer[] = [];

		for (const server of loaded.items) {
			if (server.enabled === false) continue;
			if (!couldMatchBeforeRoot(file, ctx.cwd, server.include, server.exclude)) continue;

			const root = findProjectRoot(file, server.rootMarkers, ctx.cwd);
			if (!root) {
				warnings.push(`${server.id}: root markers not found (${(server.rootMarkers ?? []).join(", ") || "none"})`);
				continue;
			}
			const relFile = normalizeRelativePath(path.relative(root, file));
			if (relFile.startsWith("..") || path.isAbsolute(relFile)) continue;
			if (!isPathIncluded(relFile, server.include, server.exclude)) continue;
			matches.push({ server, root, relFile });
		}

		return { matches, warnings, workspace };
	}

	private async getClient(
		server: LspServerConfig,
		root: string,
		file: string,
		workspace: string,
		signal?: AbortSignal,
	): Promise<LspClient> {
		const key = clientKey(server.id, root);
		const backoff = this.backoff.get(key);
		if (backoff && Date.now() < backoff.retryAt) {
			throw new Error(
				`${server.id}: unavailable (${backoff.reason}); retry after ${new Date(backoff.retryAt).toISOString()}`,
			);
		}

		let client = this.clients.get(key);
		if (!client || client.isUnavailable) {
			const command = resolveCommand(server.id, server, { workspace, root, file });
			client = new LspClient(server, root, command, this.diagnostics);
			this.clients.set(key, client);
		}

		try {
			await client.ensureStarted(signal);
			this.backoff.delete(key);
			return client;
		} catch (error) {
			if (this.clients.get(key) === client) this.clients.delete(key);
			const previous = this.backoff.get(key);
			const attempts = (previous?.attempts ?? 0) + 1;
			const delayMs = Math.min(60_000, 1_000 * 2 ** Math.min(attempts, 6));
			this.backoff.set(key, { attempts, retryAt: Date.now() + delayMs, reason: (error as Error).message });
			throw error;
		}
	}

	async updateDiagnosticsForFile(ctx: ExtensionContext, file: string): Promise<string> {
		const { matches, warnings: allWarnings, workspace } = await this.matchingServers(ctx, file);
		// No "root markers not found" warning; every other warning once per session.
		const warnings = allWarnings.filter(
			(w) => !w.includes("root markers not found") && oncePerSession(this.reported, w),
		);
		if (matches.length === 0) return formatWarnings("LSP diagnostics", warnings);

		const lines: string[] = [];
		for (const match of matches) {
			try {
				const maxFileSizeBytes = match.server.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE_BYTES;
				if (!(await fileSizeAllowed(file, maxFileSizeBytes))) {
					// The oversized-file warning is left out of the post-edit text.
					continue;
				}

				const text = await readTextFile(file);
				const client = await this.getClient(match.server, match.root, file, workspace, ctx.signal);
				const languageId = languageIdForFile(match.server, file);
				const editedAt = Date.now();
				const doc = await client.openOrChange(file, languageId, text, ctx.signal);
				await client.didSave(file);
				// diagnosticsWaitMs is now a ceiling: the wait ends 100 ms after the server publishes (finding 11).
				const maxWait = match.server.diagnosticsWaitMs ?? DEFAULT_DIAGNOSTICS_WAIT_MS;
				await this.diagnostics.waitForPublish(
					match.server.id,
					match.root,
					file,
					editedAt,
					doc.version,
					maxWait,
					ctx.signal,
				);
				if (this.v2 && !this.diagnostics.publishedSince(match.server.id, match.root, file, editedAt))
					lines.push(verdictLine({ kind: "cold", server: match.server.id }, file) as string);
				if (this.v2) lines.push(...this.dependentErrors(client, match, file));
				const entry = this.diagnostics.get(match.server.id, match.root, file);
				const all = entry?.diagnostics ?? [];
				// Errors only; empty when there is nothing to say. NYCODE_LSP_LEDGER=1 drops errors already shown.
				const shown = this.ledger ? this.ledger.filterNew(file, all) : all;
				const text2 = formatPostEdit(match.server.id, file, shown, match.root);
				if (text2) lines.push(text2);
			} catch (error) {
				// A server failure is reported once per session.
				const message = (error as Error).message;
				if (oncePerSession(this.reported, `${match.server.id}: ${message}`))
					lines.push(`⚠️ ${match.server.id}: ${message}`);
			}
		}

		return [formatWarnings("LSP diagnostics", warnings), joinSections("LSP diagnostics", lines)]
			.filter(Boolean)
			.join("\n\n");
	}

	/** Errors the server published for open files that import `file` (at most MAX_CASCADE_FILES). */
	private dependentErrors(client: LspClient, match: MatchedServer, file: string): string[] {
		return dependentsOf(file, client.openDocuments())
			.map((dep) => {
				const errors = (this.diagnostics.get(match.server.id, match.root, dep)?.diagnostics ?? []).filter(
					(d) => d.severity === 1,
				);
				return formatPostEdit(match.server.id, dep, errors, match.root);
			})
			.filter(Boolean)
			.map((text) => `dependent of ${path.basename(file)}:\n${text}`);
	}

	/** The verdict for a file without recorded diagnostics: no server, not opened, or a server still silent. */
	async silentVerdict(ctx: ExtensionContext, file: string): Promise<DiagnosticVerdict> {
		const { matches } = await this.matchingServers(ctx, file);
		const match = matches[0];
		if (!match) return { kind: "no_server" };
		const client = this.clients.get(clientKey(match.server.id, match.root));
		const opened = client?.openDocuments().some((doc) => doc.file === file) === true;
		return opened ? { kind: "cold", server: match.server.id } : { kind: "not_opened", server: match.server.id };
	}

	async ensureDocumentForTool(
		ctx: ExtensionContext,
		inputPath: string,
	): Promise<{ file: string; match: MatchedServer; client: LspClient; workspace: string; text: string } | undefined> {
		const file = toAbsolutePath(inputPath, ctx.cwd);
		const { matches, workspace } = await this.matchingServers(ctx, file);
		const match = matches[0];
		if (!match) return undefined;
		const text = await readTextFile(file);
		const client = await this.getClient(match.server, match.root, file, workspace, ctx.signal);
		await client.openOrChange(file, languageIdForFile(match.server, file), text, ctx.signal);
		return { file, match, client, workspace, text };
	}

	async diagnosticsForPath(ctx: ExtensionContext, inputPath: string): Promise<string> {
		const file = toAbsolutePath(inputPath, ctx.cwd);
		const entries = this.diagnostics.getAllForFile(file);
		if (entries.length === 0 && this.v2)
			return `LSP diagnostics:\n\n${verdictLine(await this.silentVerdict(ctx, file), file)}`;
		if (entries.length === 0) return `LSP diagnostics:\n\n✅ no diagnostics recorded for ${file}`;
		return joinSections(
			"LSP diagnostics",
			entries.map((entry) => formatLspDiagnostics(entry.serverId, entry.file, entry.diagnostics, entry.root)),
		);
	}

	async shutdownAll(): Promise<void> {
		const clients = [...this.clients.values()];
		this.clients.clear();
		await Promise.allSettled(clients.map((client) => client.shutdown()));
	}
}

/** Position parameters; `symbol` (NYCODE_LSP_SYMBOL=1, audit finding 11) lets the model name the symbol instead of counting columns. */
function positionParams(withSymbol: boolean) {
	return Type.Object({
		path: Type.String({ description: "File path" }),
		line: Type.Number({ description: "Zero-based line number" }),
		character: Type.Number({ description: "Zero-based UTF-16 character offset" }),
		...(withSymbol
			? { symbol: Type.Optional(Type.String({ description: "Symbol text on that line; overrides character" })) }
			: {}),
	});
}

/** The character of `symbol` on `line` when given and found, else the given character. */
export function resolveCharacter(text: string, line: number, character: number, symbol?: string): number {
	if (!symbol) return character;
	const index = text.split("\n")[line]?.indexOf(symbol) ?? -1;
	return index >= 0 ? index : character;
}

export default function lspExtension(nycode: ExtensionAPI) {
	const manager = new LspManager();
	registerDiagnosticsRenderer(nycode);
	const POSITION_PARAMS = positionParams(process.env.NYCODE_LSP_SYMBOL === "1");
	const REFERENCES_PARAMS = Type.Object({
		...POSITION_PARAMS.properties,
		includeDeclaration: Type.Optional(
			Type.Boolean({ default: false, description: "Include the declaration in references" }),
		),
	});
	const characterOf = (target: { text: string }, params: { line: number; character: number }) =>
		resolveCharacter(target.text, params.line, params.character, (params as { symbol?: string }).symbol);

	const late = new LateAdvisoryQueue();
	nycode.on("tool_result", async (event, ctx) => {
		// lspV2: diagnostics that came after the wall budget ride along with the next tool result.
		const queued = manager.v2 ? late.drain() : undefined;
		const base = queued ? [...event.content, { type: "text" as const, text: queued }] : event.content;
		const withQueued = queued ? { content: base } : undefined;
		if (event.toolName !== "write" && event.toolName !== "edit") return withQueued;
		if (event.isError) return withQueued;

		const inputPath = getEventPath(event.input);
		if (!inputPath) return withQueued;

		const file = toAbsolutePath(inputPath, ctx.cwd);
		let summary: string;
		if (manager.v2) {
			const work = manager.updateDiagnosticsForFile(ctx, file);
			const budget = LSP_HOOK_WALL_BUDGET_MS.tool_result_edit;
			const outcome = await withWallBudget(work, budget);
			if (outcome.kind === "late") {
				void work.then((text) => late.add(file, `LSP diagnostics (late) for ${file}:\n${text}`)).catch(() => {});
				summary = verdictLine({ kind: "degraded", budgetMs: budget }, file) as string;
			} else summary = outcome.value;
		} else summary = await manager.updateDiagnosticsForFile(ctx, file);
		if (!summary.trim()) return withQueued;

		// The upstream package (0.1.7) also sent an empty "steer" message when there were problems. The diagnostics already
		// travel in the tool result; the empty steer arrived after the final answer and caused empty turns plus
		// HTTP 400 ("does not support assistant message prefill"). Removed.
		void hasIssueOutput;

		return { content: [...base, { type: "text", text: summary }] };
	});

	let actionsRegistered = false;
	nycode.on("session_start", () => {
		manager.v2 = experimentalEnabled(nycode.getSettings(), process.env, "lspV2");
		if (manager.v2 && !actionsRegistered) {
			actionsRegistered = true;
			registerLspActions(nycode, manager, POSITION_PARAMS, characterOf);
		}
	});

	nycode.on("session_shutdown", async () => {
		await manager.shutdownAll();
	});

	nycode.registerTool({
		name: "lsp_diagnostics",
		label: "LSP Diagnostics",
		description: "Return latest LSP diagnostics collected for a file.",
		promptSnippet: "Inspect latest LSP diagnostics for a file",
		promptGuidelines: ["Use lsp_diagnostics to inspect latest LSP diagnostics after editing code."],
		parameters: Type.Object({ path: Type.String({ description: "File path" }) }),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return textToolResult("Cancelled");
			return textToolResult(await manager.diagnosticsForPath(ctx, params.path));
		},
	});

	nycode.registerTool({
		name: "lsp_hover",
		label: "LSP Hover",
		description: "Request hover information from the matching LSP server.",
		promptSnippet: "Request hover information at a file position",
		promptGuidelines: [
			"Use lsp_hover when symbol type or documentation from the language server would help answer accurately.",
		],
		parameters: POSITION_PARAMS,
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return textToolResult("Cancelled");
			const target = await manager.ensureDocumentForTool(ctx, params.path);
			if (!target) return textToolResult(`No matching LSP server for ${params.path}`);
			const result = await target.client.hover(target.file, params.line, characterOf(target, params));
			return textToolResult(formatUnknownResult(result));
		},
	});

	nycode.registerTool({
		name: "lsp_definition",
		label: "LSP Definition",
		description: "Request definition locations from the matching LSP server.",
		promptSnippet: "Find definition locations for a symbol at a file position",
		promptGuidelines: [
			"Use lsp_definition to navigate to definitions through the language server instead of text search when available.",
		],
		parameters: POSITION_PARAMS,
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return textToolResult("Cancelled");
			const target = await manager.ensureDocumentForTool(ctx, params.path);
			if (!target) return textToolResult(`No matching LSP server for ${params.path}`);
			const result = await target.client.definition(target.file, params.line, characterOf(target, params));
			return textToolResult(formatUnknownResult(result));
		},
	});

	nycode.registerTool({
		name: "lsp_references",
		label: "LSP References",
		description: "Request references from the matching LSP server.",
		promptSnippet: "Find references for a symbol at a file position",
		promptGuidelines: ["Use lsp_references to locate symbol usages through the language server when available."],
		parameters: REFERENCES_PARAMS,
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return textToolResult("Cancelled");
			const target = await manager.ensureDocumentForTool(ctx, params.path);
			if (!target) return textToolResult(`No matching LSP server for ${params.path}`);
			const result = await target.client.references(
				target.file,
				params.line,
				characterOf(target, params),
				params.includeDeclaration ?? false,
			);
			return textToolResult(formatUnknownResult(result));
		},
	});

	nycode.registerTool({
		name: "lsp_symbols",
		label: "LSP Symbols",
		description: "Request document symbols from the matching LSP server.",
		promptSnippet: "List document symbols for a file using LSP",
		promptGuidelines: ["Use lsp_symbols to inspect file structure using the language server when available."],
		parameters: Type.Object({ path: Type.String({ description: "File path" }) }),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return textToolResult("Cancelled");
			const target = await manager.ensureDocumentForTool(ctx, params.path);
			if (!target) return textToolResult(`No matching LSP server for ${params.path}`);
			const result = await target.client.symbols(target.file);
			return textToolResult(formatUnknownResult(result));
		},
	});
}
