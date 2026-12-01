// The navigation and refactoring tools of experimental.lspV2: lsp_implementation, lsp_type_definition,
// lsp_call_hierarchy, lsp_rename and lsp_code_action. The logic is in core/lsp/actions.ts; this file registers them.
import { type TObject, Type } from "typebox";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { applyPlan, describePlan, formatCalls, formatLocations, planWorkspaceEdit } from "../../core/lsp/actions.ts";
import { filePathToUri } from "./_shared/paths.ts";

/** What the tools need from the LSP manager: an open document and its server's client. */
export interface LspToolTarget {
	ensureDocumentForTool(
		ctx: ExtensionContext,
		inputPath: string,
	): Promise<
		| {
				file: string;
				text: string;
				match: { root: string };
				client: { request<R>(method: string, params: object, label: string): Promise<R> };
		  }
		| undefined
	>;
}

interface PositionInput {
	path: string;
	line: number;
	character: number;
}

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }], details: undefined });

/** Registers the five tools on `nycode`; `characterOf` resolves the optional `symbol` parameter to a column. */
export function registerLspActions(
	nycode: ExtensionAPI,
	manager: LspToolTarget,
	position: TObject,
	characterOf: (target: { text: string }, params: { line: number; character: number }) => number,
): void {
	/** Runs `fn` with the document's text position, or says no server matches. */
	const at = async <T>(
		ctx: ExtensionContext,
		params: PositionInput,
		fn: (t: NonNullable<Awaited<ReturnType<LspToolTarget["ensureDocumentForTool"]>>>, doc: object) => Promise<T>,
	): Promise<T | ReturnType<typeof text>> => {
		const target = await manager.ensureDocumentForTool(ctx, params.path);
		if (!target) return text(`No matching LSP server for ${params.path}`);
		const doc = {
			textDocument: { uri: filePathToUri(target.file) },
			position: { line: params.line, character: characterOf(target, params) },
		};
		return fn(target, doc);
	};

	for (const [name, method, label] of [
		[
			"lsp_implementation",
			"textDocument/implementation",
			"Find the implementations of an interface or abstract member",
		],
		["lsp_type_definition", "textDocument/typeDefinition", "Find where the type of a symbol is defined"],
	] as const) {
		nycode.registerTool({
			name,
			label: name,
			description: `${label} through the matching LSP server; returns relpath:line:col.`,
			promptSnippet: label,
			parameters: position,
			async execute(_id, params, _signal, _onUpdate, ctx) {
				return at(ctx, params as unknown as PositionInput, async (t, doc) =>
					text(formatLocations(await t.client.request(method, doc, name), t.match.root)),
				);
			},
		});
	}

	nycode.registerTool({
		name: "lsp_call_hierarchy",
		label: "lsp_call_hierarchy",
		description: "Callers (incoming) or callees (outgoing) of the function at a position, as name relpath:line:col.",
		promptSnippet: "List the callers or callees of a function through LSP",
		parameters: Type.Object({
			...position.properties,
			direction: Type.Union([Type.Literal("incoming"), Type.Literal("outgoing")], {
				description: "incoming or outgoing",
			}),
		}),
		async execute(_id, params, _signal, _onUpdate, ctx) {
			const p = params as PositionInput & { direction: "incoming" | "outgoing" };
			return at(ctx, p, async (t, doc) => {
				const items = await t.client.request<unknown[] | null>(
					"textDocument/prepareCallHierarchy",
					doc,
					"call hierarchy",
				);
				const item = items?.[0];
				if (!item) return text("No function at that position");
				const method = p.direction === "incoming" ? "callHierarchy/incomingCalls" : "callHierarchy/outgoingCalls";
				return text(formatCalls(await t.client.request(method, { item }, p.direction), t.match.root, p.direction));
			});
		},
	});

	nycode.registerTool({
		name: "lsp_rename",
		label: "lsp_rename",
		description:
			"Rename the symbol at a position across the workspace through LSP. dryRun lists the edits; otherwise they are applied. Edits outside the workspace or to protected files are refused.",
		promptSnippet: "Rename a symbol across the workspace through LSP",
		parameters: Type.Object({
			...position.properties,
			newName: Type.String({ description: "The new name" }),
			dryRun: Type.Optional(Type.Boolean({ description: "List the edits without applying them" })),
		}),
		async execute(_id, params, _signal, _onUpdate, ctx) {
			const p = params as PositionInput & { newName: string; dryRun?: boolean };
			return at(ctx, p, async (t, doc) => {
				const plan = planWorkspaceEdit(
					await t.client.request("textDocument/rename", { ...doc, newName: p.newName }, "rename"),
					t.match.root,
				);
				if (plan.kind === "refused") return text(`Rename refused: ${plan.reason}`);
				return text(p.dryRun ? await describePlan(plan, t.match.root) : await applyPlan(plan, t.match.root));
			});
		},
	});

	nycode.registerTool({
		name: "lsp_code_action",
		label: "lsp_code_action",
		description:
			"List the LSP code actions (quick fixes, refactors) at a position, or apply one by its index. Actions that only run a server command are listed but not run.",
		promptSnippet: "List or apply LSP quick fixes and refactors",
		parameters: Type.Object({
			...position.properties,
			apply: Type.Optional(Type.Number({ description: "Index of the action to apply, from a previous listing" })),
		}),
		async execute(_id, params, _signal, _onUpdate, ctx) {
			const p = params as PositionInput & { apply?: number };
			return at(ctx, p, async (t, doc) => {
				const { textDocument, position: pos } = doc as { textDocument: object; position: object };
				const actions =
					(await t.client.request<Array<Record<string, unknown>> | null>(
						"textDocument/codeAction",
						{ textDocument, range: { start: pos, end: pos }, context: { diagnostics: [] } },
						"code action",
					)) ?? [];
				if (p.apply === undefined)
					return text(
						actions.length === 0
							? "No code actions at that position"
							: actions
									.map((a, i) => `${i}. ${String(a.title)}${a.kind ? ` [${String(a.kind)}]` : ""}`)
									.join("\n"),
					);
				const action = actions[p.apply];
				if (!action) return text(`No code action ${p.apply} (there are ${actions.length})`);
				if (!action.edit) return text(`"${String(action.title)}" runs a server command, which nycode does not run`);
				const plan = planWorkspaceEdit(action.edit, t.match.root);
				return text(
					plan.kind === "refused" ? `Code action refused: ${plan.reason}` : await applyPlan(plan, t.match.root),
				);
			});
		},
	});
}
