import fs from "node:fs/promises";
import path from "node:path";
import { Type } from "typebox";
import type {
	CallHierarchyIncomingCall,
	CallHierarchyItem,
	CallHierarchyOutgoingCall,
	CodeAction,
	Command,
	Diagnostic,
	Location,
	LocationLink,
	Range,
	TextDocumentEdit,
	TextEdit,
	WorkspaceEdit,
} from "vscode-languageserver-protocol";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { withOrderedFileMutationQueues } from "../../core/tools/file-mutation-queue.ts";
import { normalizeRelativePath, uriToFilePath } from "./_shared/paths.ts";

export type LspActionRequest =
	| { kind: "rename"; path: string; line: number; character: number; newName: string; dryRun?: boolean }
	| { kind: "code_action"; path: string; line: number; character: number; applyIndex?: number }
	| { kind: "implementation"; path: string; line: number; character: number }
	| { kind: "type_definition"; path: string; line: number; character: number }
	| { kind: "call_hierarchy"; path: string; line: number; character: number; direction: "incoming" | "outgoing" };

export interface LspActionClient {
	rename(file: string, line: number, character: number, newName: string): Promise<WorkspaceEdit | null>;
	codeAction(file: string, range: Range, diagnostics: Diagnostic[]): Promise<Array<CodeAction | Command> | null>;
	implementation(
		file: string,
		line: number,
		character: number,
	): Promise<Location | Location[] | LocationLink[] | null>;
	typeDefinition(
		file: string,
		line: number,
		character: number,
	): Promise<Location | Location[] | LocationLink[] | null>;
	prepareCallHierarchy(file: string, line: number, character: number): Promise<CallHierarchyItem[] | null>;
	incomingCalls(item: CallHierarchyItem): Promise<CallHierarchyIncomingCall[] | null>;
	outgoingCalls(item: CallHierarchyItem): Promise<CallHierarchyOutgoingCall[] | null>;
}

export interface LspActionTarget {
	readonly file: string;
	readonly root: string;
	readonly workspace: string;
	readonly client: LspActionClient;
	readonly diagnostics: Diagnostic[];
}

export type WorkspaceBoundaryCheck =
	| { readonly kind: "ok" }
	| { readonly kind: "outside_workspace"; readonly invalidPaths: readonly string[] };

export type WorkspaceEditApplyResult =
	| {
			readonly kind: "applied";
			readonly dryRun: boolean;
			readonly files: readonly { readonly path: string; readonly editCount: number; readonly preview?: string }[];
	  }
	| { readonly kind: "empty" }
	| { readonly kind: "rejected_boundary"; readonly invalidPaths: readonly string[] };

function formatRelLocation(file: string, lineZeroBased: number, charZeroBased: number, root: string): string {
	const rel = normalizeRelativePath(path.relative(root, file));
	const display = rel && !rel.startsWith("..") && !path.isAbsolute(rel) ? rel : file;
	return `${display}:${lineZeroBased + 1}:${charZeroBased + 1}`;
}

function isTextDocumentEdit(item: unknown): item is TextDocumentEdit {
	if (!item || typeof item !== "object") return false;
	const candidate = item as { textDocument?: { uri?: unknown }; edits?: unknown };
	return typeof candidate.textDocument?.uri === "string" && Array.isArray(candidate.edits);
}

/** Extract per-file TextEdits from a WorkspaceEdit (`changes` and/or `documentChanges`). */
export function extractWorkspaceEditChanges(edit: WorkspaceEdit): Map<string, TextEdit[]> {
	const byFile = new Map<string, TextEdit[]>();
	const addEdits = (uri: string, edits: readonly TextEdit[]) => {
		if (edits.length === 0) return;
		const filePath = uriToFilePath(uri);
		const list = byFile.get(filePath) ?? [];
		list.push(...edits);
		byFile.set(filePath, list);
	};

	if (edit.changes) {
		for (const [uri, edits] of Object.entries(edit.changes)) {
			addEdits(uri, edits);
		}
	}
	if (Array.isArray(edit.documentChanges)) {
		for (const change of edit.documentChanges) {
			if (isTextDocumentEdit(change)) {
				const textEdits = change.edits.filter(
					(entry): entry is TextEdit =>
						typeof entry === "object" &&
						entry !== null &&
						"range" in entry &&
						"newText" in entry &&
						typeof (entry as TextEdit).newText === "string",
				);
				addEdits(change.textDocument.uri, textEdits);
			}
		}
	}
	return byFile;
}

async function canonicalOrResolved(targetPath: string): Promise<string> {
	const resolved = path.resolve(targetPath);
	try {
		return await fs.realpath(resolved);
	} catch {
		return resolved;
	}
}

/** Ensure every target file path lies strictly inside the workspace root (resolving symlinks). */
export async function validateWorkspaceBoundary(
	filePaths: readonly string[],
	workspaceRoot: string,
): Promise<WorkspaceBoundaryCheck> {
	const canonicalRoot = await canonicalOrResolved(workspaceRoot);
	const invalidPaths: string[] = [];

	for (const filePath of filePaths) {
		const canonicalFile = await canonicalOrResolved(filePath);
		const rel = path.relative(canonicalRoot, canonicalFile);
		if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) {
			invalidPaths.push(filePath);
		}
	}

	if (invalidPaths.length > 0) {
		return { kind: "outside_workspace", invalidPaths };
	}
	return { kind: "ok" };
}

function positionToOffset(content: string, line: number, character: number): number {
	const lineStarts: number[] = [0];
	for (let i = 0; i < content.length; i++) {
		if (content.charCodeAt(i) === 10) {
			lineStarts.push(i + 1);
		}
	}
	const clampedLine = Math.max(0, Math.min(line, lineStarts.length - 1));
	const lineStart = lineStarts[clampedLine]!;
	const nextLineStart = clampedLine + 1 < lineStarts.length ? lineStarts[clampedLine + 1]! : content.length;
	let lineEnd = nextLineStart;
	if (lineEnd > lineStart && content.charCodeAt(lineEnd - 1) === 10) lineEnd--;
	if (lineEnd > lineStart && content.charCodeAt(lineEnd - 1) === 13) lineEnd--;
	const clampedChar = Math.max(0, Math.min(character, lineEnd - lineStart));
	return lineStart + clampedChar;
}

/** Apply LSP TextEdits to a string (end-to-start order so offsets stay valid). */
export function applyTextEditsToContent(content: string, edits: readonly TextEdit[]): string {
	const resolved = edits
		.map((edit, index) => ({
			index,
			start: positionToOffset(content, edit.range.start.line, edit.range.start.character),
			end: positionToOffset(content, edit.range.end.line, edit.range.end.character),
			newText: edit.newText,
		}))
		.sort((a, b) => b.start - a.start || b.end - a.end || b.index - a.index);

	let result = content;
	for (const edit of resolved) {
		result = result.slice(0, edit.start) + edit.newText + result.slice(edit.end);
	}
	return result;
}

/**
 * Validate workspace boundaries and either preview (`dryRun: true`) or atomically apply
 * a WorkspaceEdit under `withOrderedFileMutationQueues`.
 */
export async function applyWorkspaceEdit(
	edit: WorkspaceEdit,
	workspaceRoot: string,
	dryRun = false,
): Promise<WorkspaceEditApplyResult> {
	const byFile = extractWorkspaceEditChanges(edit);
	if (byFile.size === 0) return { kind: "empty" };

	const filePaths = [...byFile.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
	const boundary = await validateWorkspaceBoundary(filePaths, workspaceRoot);
	if (boundary.kind === "outside_workspace") {
		return { kind: "rejected_boundary", invalidPaths: boundary.invalidPaths };
	}

	const applyAll = async () => {
		const prepared: Array<{ filePath: string; edits: TextEdit[]; updated: string; preview: string }> = [];
		for (const filePath of filePaths) {
			const edits = byFile.get(filePath)!;
			const original = await fs.readFile(filePath, "utf8");
			const updated = applyTextEditsToContent(original, edits);
			const rel = normalizeRelativePath(path.relative(workspaceRoot, filePath));
			const preview = edits
				.map(
					(e) =>
						`  ${rel}:${e.range.start.line + 1}:${e.range.start.character + 1} -> ${JSON.stringify(e.newText)}`,
				)
				.join("\n");
			prepared.push({ filePath, edits, updated, preview });
		}
		if (!dryRun) {
			for (const entry of prepared) {
				await fs.writeFile(entry.filePath, entry.updated, "utf8");
			}
		}
		return prepared;
	};

	const applied = dryRun ? await applyAll() : await withOrderedFileMutationQueues(filePaths, applyAll);
	return {
		kind: "applied",
		dryRun,
		files: applied.map((entry) => ({
			path: normalizeRelativePath(path.relative(workspaceRoot, entry.filePath)),
			editCount: entry.edits.length,
			preview: dryRun ? entry.preview : undefined,
		})),
	};
}

function isLocationLink(value: Location | LocationLink): value is LocationLink {
	return "targetUri" in value && typeof value.targetUri === "string";
}

export function formatLocationsCompact(
	result: Location | Location[] | LocationLink[] | null | undefined,
	root: string,
): string {
	if (!result) return "No locations found";
	const items = Array.isArray(result) ? result : [result];
	if (items.length === 0) return "No locations found";

	const lines = items.map((item) => {
		if (isLocationLink(item)) {
			const file = uriToFilePath(item.targetUri);
			const pos = item.targetSelectionRange?.start ?? item.targetRange.start;
			return formatRelLocation(file, pos.line, pos.character, root);
		}
		const file = uriToFilePath(item.uri);
		return formatRelLocation(file, item.range.start.line, item.range.start.character, root);
	});
	return lines.join("\n");
}

function isCodeActionObject(item: CodeAction | Command): item is CodeAction {
	return "edit" in item || "kind" in item || "diagnostics" in item || "isPreferred" in item;
}

export async function executeLspAction(request: LspActionRequest, target: LspActionTarget): Promise<string> {
	switch (request.kind) {
		case "rename": {
			const edit = await target.client.rename(target.file, request.line, request.character, request.newName);
			if (!edit) return "No rename edits returned by LSP server";
			const outcome = await applyWorkspaceEdit(edit, target.workspace, request.dryRun === true);
			if (outcome.kind === "empty") {
				return "No rename edits returned by LSP server";
			}
			if (outcome.kind === "rejected_boundary") {
				return `Rejected rename: edits target path(s) outside workspace: ${outcome.invalidPaths.join(", ")}`;
			}
			const header = outcome.dryRun
				? `Rename dry-run (${outcome.files.length} file(s)):`
				: `Renamed in ${outcome.files.length} file(s):`;
			const lines = outcome.files.map((f) =>
				outcome.dryRun && f.preview
					? `${f.path} (${f.editCount} edit(s)):\n${f.preview}`
					: `${f.path} (${f.editCount} edit(s))`,
			);
			return `${header}\n${lines.join("\n")}`;
		}
		case "code_action": {
			const pos = { line: request.line, character: request.character };
			const actions = await target.client.codeAction(target.file, { start: pos, end: pos }, target.diagnostics);
			if (!actions || actions.length === 0) return "No code actions available";

			if (request.applyIndex !== undefined) {
				const idx = Math.floor(request.applyIndex);
				const chosen = actions[idx];
				if (!chosen) {
					return `Invalid applyIndex ${request.applyIndex}; available actions: 0..${actions.length - 1}`;
				}
				if (!isCodeActionObject(chosen) || !chosen.edit) {
					return `Code action [${idx}] "${chosen.title}" has no direct WorkspaceEdit to apply`;
				}
				const outcome = await applyWorkspaceEdit(chosen.edit, target.workspace, false);
				switch (outcome.kind) {
					case "empty":
						return `Code action [${idx}] "${chosen.title}" produced no file edits`;
					case "rejected_boundary":
						return `Rejected code action [${idx}]: edits target path(s) outside workspace: ${outcome.invalidPaths.join(", ")}`;
					case "applied":
						return `Applied code action [${idx}] "${chosen.title}" to ${outcome.files.map((f) => `${f.path} (${f.editCount})`).join(", ")}`;
				}
			}

			return actions
				.map((action, index) => {
					const kindTag = isCodeActionObject(action) && action.kind ? ` [${action.kind}]` : "";
					const editTag = isCodeActionObject(action) && action.edit ? " (editable)" : " (command-only)";
					return `[${index}] ${action.title}${kindTag}${editTag}`;
				})
				.join("\n");
		}
		case "implementation": {
			const locs = await target.client.implementation(target.file, request.line, request.character);
			return formatLocationsCompact(locs, target.root);
		}
		case "type_definition": {
			const locs = await target.client.typeDefinition(target.file, request.line, request.character);
			return formatLocationsCompact(locs, target.root);
		}
		case "call_hierarchy": {
			const prepared = await target.client.prepareCallHierarchy(target.file, request.line, request.character);
			if (!prepared || prepared.length === 0) return "No call hierarchy item at position";
			const rootItem = prepared[0]!;
			const rootLoc = formatRelLocation(
				uriToFilePath(rootItem.uri),
				rootItem.selectionRange.start.line,
				rootItem.selectionRange.start.character,
				target.root,
			);
			if (request.direction === "incoming") {
				const calls = (await target.client.incomingCalls(rootItem)) ?? [];
				if (calls.length === 0) return `Incoming calls for ${rootItem.name} (${rootLoc}): none`;
				const lines = calls.map((call) => {
					const pos = call.fromRanges[0]?.start ?? call.from.selectionRange.start;
					const loc = formatRelLocation(uriToFilePath(call.from.uri), pos.line, pos.character, target.root);
					return `${loc} ${call.from.name}`;
				});
				return `Incoming calls for ${rootItem.name} (${rootLoc}):\n${lines.join("\n")}`;
			}
			const calls = (await target.client.outgoingCalls(rootItem)) ?? [];
			if (calls.length === 0) return `Outgoing calls for ${rootItem.name} (${rootLoc}): none`;
			const lines = calls.map((call) => {
				const pos = call.to.selectionRange.start;
				const loc = formatRelLocation(uriToFilePath(call.to.uri), pos.line, pos.character, target.root);
				return `${loc} ${call.to.name}`;
			});
			return `Outgoing calls for ${rootItem.name} (${rootLoc}):\n${lines.join("\n")}`;
		}
	}
}

const POSITION_FIELDS = {
	path: Type.String({ description: "File path" }),
	line: Type.Number({ description: "Zero-based line number" }),
	character: Type.Number({ description: "Zero-based UTF-16 character offset" }),
};

function toolText(text: string) {
	return { content: [{ type: "text" as const, text }], details: {} };
}

function formatUnknownResult(value: unknown): string {
	if (value === null || value === undefined) return "No result";
	if (typeof value === "string") return value;
	return JSON.stringify(value, null, 2);
}

export interface CoreLspToolClient extends LspActionClient {
	hover(file: string, line: number, character: number): Promise<unknown>;
	definition(file: string, line: number, character: number): Promise<unknown>;
	references(file: string, line: number, character: number, includeDeclaration: boolean): Promise<unknown>;
	symbols(file: string): Promise<unknown>;
}

export interface CoreLspToolTarget extends LspActionTarget {
	readonly client: CoreLspToolClient;
}

export function registerAllLspTools(
	nycode: ExtensionAPI,
	diagnosticsForPath: (ctx: ExtensionContext, inputPath: string) => Promise<string>,
	resolveTarget: (ctx: ExtensionContext, inputPath: string) => Promise<CoreLspToolTarget | undefined>,
): void {
	nycode.registerTool({
		name: "lsp_diagnostics",
		label: "LSP Diagnostics",
		description: "Return latest LSP diagnostics and explicit verdict collected for a file.",
		promptSnippet: "Inspect latest LSP diagnostics and verdict for a file",
		promptGuidelines: ["Use lsp_diagnostics to inspect latest LSP diagnostics after editing code."],
		parameters: Type.Object({ path: Type.String({ description: "File path" }) }),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			return toolText(await diagnosticsForPath(ctx, params.path));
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
		parameters: Type.Object(POSITION_FIELDS),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(formatUnknownResult(await target.client.hover(target.file, params.line, params.character)));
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
		parameters: Type.Object(POSITION_FIELDS),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(
				formatUnknownResult(await target.client.definition(target.file, params.line, params.character)),
			);
		},
	});

	nycode.registerTool({
		name: "lsp_references",
		label: "LSP References",
		description: "Request references from the matching LSP server.",
		promptSnippet: "Find references for a symbol at a file position",
		promptGuidelines: ["Use lsp_references to locate symbol usages through the language server when available."],
		parameters: Type.Object({
			...POSITION_FIELDS,
			includeDeclaration: Type.Optional(
				Type.Boolean({ default: false, description: "Include the declaration in references" }),
			),
		}),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(
				formatUnknownResult(
					await target.client.references(
						target.file,
						params.line,
						params.character,
						params.includeDeclaration ?? false,
					),
				),
			);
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
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(formatUnknownResult(await target.client.symbols(target.file)));
		},
	});

	registerLspActionTools(nycode, resolveTarget);
}

export function registerLspActionTools(
	nycode: ExtensionAPI,
	resolveTarget: (ctx: ExtensionContext, inputPath: string) => Promise<LspActionTarget | undefined>,
): void {
	nycode.registerTool({
		name: "lsp_rename",
		label: "LSP Rename",
		description:
			"Rename a symbol across the workspace via LSP (supports dryRun preview and workspace boundary checks).",
		promptSnippet: "Rename a symbol via LSP with optional dry-run preview",
		parameters: Type.Object({
			...POSITION_FIELDS,
			newName: Type.String({ description: "New symbol name" }),
			dryRun: Type.Optional(Type.Boolean({ description: "Preview edits without modifying files (default: false)" })),
		}),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(
				await executeLspAction(
					{
						kind: "rename",
						path: params.path,
						line: params.line,
						character: params.character,
						newName: params.newName,
						dryRun: params.dryRun,
					},
					target,
				),
			);
		},
	});

	nycode.registerTool({
		name: "lsp_code_action",
		label: "LSP Code Action",
		description: "List or apply LSP code actions (quick fixes, refactors) at a file position.",
		promptSnippet: "List or apply LSP code actions at a file position",
		parameters: Type.Object({
			...POSITION_FIELDS,
			applyIndex: Type.Optional(Type.Number({ description: "Zero-based index of the code action to apply" })),
		}),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(
				await executeLspAction(
					{
						kind: "code_action",
						path: params.path,
						line: params.line,
						character: params.character,
						applyIndex: params.applyIndex,
					},
					target,
				),
			);
		},
	});

	nycode.registerTool({
		name: "lsp_implementation",
		label: "LSP Implementation",
		description: "Find implementations of an interface or abstract symbol via LSP.",
		promptSnippet: "Find symbol implementations via LSP",
		parameters: Type.Object(POSITION_FIELDS),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(
				await executeLspAction(
					{ kind: "implementation", path: params.path, line: params.line, character: params.character },
					target,
				),
			);
		},
	});

	nycode.registerTool({
		name: "lsp_type_definition",
		label: "LSP Type Definition",
		description: "Find type definition locations for a symbol via LSP.",
		promptSnippet: "Find symbol type definitions via LSP",
		parameters: Type.Object(POSITION_FIELDS),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(
				await executeLspAction(
					{ kind: "type_definition", path: params.path, line: params.line, character: params.character },
					target,
				),
			);
		},
	});

	nycode.registerTool({
		name: "lsp_call_hierarchy",
		label: "LSP Call Hierarchy",
		description: "Inspect incoming or outgoing calls for a symbol via LSP call hierarchy.",
		promptSnippet: "Inspect incoming or outgoing calls via LSP",
		parameters: Type.Object({
			...POSITION_FIELDS,
			direction: Type.Union([Type.Literal("incoming"), Type.Literal("outgoing")], {
				description: "Call hierarchy direction: incoming or outgoing",
			}),
		}),
		async execute(_toolCallId, params, signal, _onUpdate, ctx) {
			if (signal?.aborted) return toolText("Cancelled");
			const target = await resolveTarget(ctx, params.path);
			if (!target) return toolText(`No matching LSP server for ${params.path}`);
			return toolText(
				await executeLspAction(
					{
						kind: "call_hierarchy",
						path: params.path,
						line: params.line,
						character: params.character,
						direction: params.direction,
					},
					target,
				),
			);
		},
	});
}
