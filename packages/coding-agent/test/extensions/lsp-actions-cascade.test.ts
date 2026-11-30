import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Diagnostic, WorkspaceEdit } from "vscode-languageserver-protocol";
import { filePathToUri } from "../../src/extensions/lsp/_shared/paths.ts";
import { executeLspAction, type LspActionClient, type LspActionTarget } from "../../src/extensions/lsp/actions.ts";
import {
	findLocalImporters,
	MAX_CASCADE_FILES,
	runDependentDiagnosticsCascade,
} from "../../src/extensions/lsp/cascade.ts";

let workspace: string;
let outsideDir: string;

beforeEach(() => {
	workspace = realpathSync(mkdtempSync(path.join(tmpdir(), "lsp-actions-ws-")));
	outsideDir = realpathSync(mkdtempSync(path.join(tmpdir(), "lsp-actions-out-")));
});

afterEach(() => {
	rmSync(workspace, { recursive: true, force: true });
	rmSync(outsideDir, { recursive: true, force: true });
});

function createMockClient(overrides: Partial<LspActionClient> = {}): LspActionClient {
	return {
		rename: async () => null,
		codeAction: async () => null,
		implementation: async () => null,
		typeDefinition: async () => null,
		prepareCallHierarchy: async () => null,
		incomingCalls: async () => null,
		outgoingCalls: async () => null,
		...overrides,
	};
}

describe("LSP extended actions", () => {
	it("supports lsp_rename dryRun preview, atomic apply, and rejects paths outside workspace", async () => {
		const fileA = path.join(workspace, "a.ts");
		const fileB = path.join(workspace, "b.ts");
		const externalFile = path.join(outsideDir, "escape.ts");
		writeFileSync(fileA, "export const oldName = 1;\n");
		writeFileSync(fileB, "import { oldName } from './a.ts';\nconsole.log(oldName);\n");
		writeFileSync(externalFile, "const oldName = 2;\n");

		const validEdit: WorkspaceEdit = {
			changes: {
				[filePathToUri(fileA)]: [
					{ range: { start: { line: 0, character: 13 }, end: { line: 0, character: 20 } }, newText: "newName" },
				],
				[filePathToUri(fileB)]: [
					{ range: { start: { line: 0, character: 9 }, end: { line: 0, character: 16 } }, newText: "newName" },
					{ range: { start: { line: 1, character: 12 }, end: { line: 1, character: 19 } }, newText: "newName" },
				],
			},
		};

		const target: LspActionTarget = {
			file: fileA,
			root: workspace,
			workspace,
			diagnostics: [],
			client: createMockClient({ rename: async () => validEdit }),
		};

		const dryRunOut = await executeLspAction(
			{ kind: "rename", path: "a.ts", line: 0, character: 13, newName: "newName", dryRun: true },
			target,
		);
		expect(dryRunOut).toContain("dry-run");
		expect(dryRunOut).toContain("a.ts");
		expect(dryRunOut).toContain("b.ts");
		// Files remain untouched on dryRun.
		expect(readFileSync(fileA, "utf8")).toContain("oldName");

		const appliedOut = await executeLspAction(
			{ kind: "rename", path: "a.ts", line: 0, character: 13, newName: "newName", dryRun: false },
			target,
		);
		expect(appliedOut).toContain("Renamed in 2 file(s)");
		expect(readFileSync(fileA, "utf8")).toBe("export const newName = 1;\n");
		expect(readFileSync(fileB, "utf8")).toBe("import { newName } from './a.ts';\nconsole.log(newName);\n");

		// Boundary rejection: edit touching a path outside workspace must fail closed before writing anything.
		const escapingTarget: LspActionTarget = {
			...target,
			client: createMockClient({
				rename: async () => ({
					changes: {
						[filePathToUri(fileA)]: [
							{
								range: { start: { line: 0, character: 13 }, end: { line: 0, character: 20 } },
								newText: "pwned",
							},
						],
						[filePathToUri(externalFile)]: [
							{ range: { start: { line: 0, character: 6 }, end: { line: 0, character: 13 } }, newText: "pwned" },
						],
					},
				}),
			}),
		};
		const rejectedOut = await executeLspAction(
			{ kind: "rename", path: "a.ts", line: 0, character: 13, newName: "pwned" },
			escapingTarget,
		);
		expect(rejectedOut).toContain("Rejected rename");
		expect(readFileSync(fileA, "utf8")).toBe("export const newName = 1;\n");
		expect(readFileSync(externalFile, "utf8")).toBe("const oldName = 2;\n");
	});

	it("lists and applies lsp_code_action by index", async () => {
		const fileA = path.join(workspace, "fix.ts");
		writeFileSync(fileA, "const x = 1\n");

		const target: LspActionTarget = {
			file: fileA,
			root: workspace,
			workspace,
			diagnostics: [],
			client: createMockClient({
				codeAction: async () => [
					{
						title: "Add semicolon",
						kind: "quickfix",
						edit: {
							changes: {
								[filePathToUri(fileA)]: [
									{
										range: { start: { line: 0, character: 11 }, end: { line: 0, character: 11 } },
										newText: ";",
									},
								],
							},
						},
					},
				],
			}),
		};

		const listOut = await executeLspAction({ kind: "code_action", path: "fix.ts", line: 0, character: 0 }, target);
		expect(listOut).toContain("[0] Add semicolon [quickfix] (editable)");

		const applyOut = await executeLspAction(
			{ kind: "code_action", path: "fix.ts", line: 0, character: 0, applyIndex: 0 },
			target,
		);
		expect(applyOut).toContain('Applied code action [0] "Add semicolon"');
		expect(readFileSync(fileA, "utf8")).toBe("const x = 1;\n");
	});

	it("formats implementation, type_definition, and call_hierarchy compactly as relpath:line:col", async () => {
		const srcDir = path.join(workspace, "src");
		mkdirSync(srcDir, { recursive: true });
		const implFile = path.join(srcDir, "impl.ts");
		const typeFile = path.join(srcDir, "types.ts");
		const callerFile = path.join(srcDir, "caller.ts");

		const target: LspActionTarget = {
			file: implFile,
			root: workspace,
			workspace,
			diagnostics: [],
			client: createMockClient({
				implementation: async () => [
					{
						uri: filePathToUri(implFile),
						range: { start: { line: 9, character: 2 }, end: { line: 9, character: 10 } },
					},
				],
				typeDefinition: async () => ({
					uri: filePathToUri(typeFile),
					range: { start: { line: 4, character: 0 }, end: { line: 4, character: 8 } },
				}),
				prepareCallHierarchy: async () => [
					{
						name: "doWork",
						kind: 12,
						uri: filePathToUri(implFile),
						range: { start: { line: 9, character: 0 }, end: { line: 12, character: 1 } },
						selectionRange: { start: { line: 9, character: 9 }, end: { line: 9, character: 15 } },
					},
				],
				incomingCalls: async () => [
					{
						from: {
							name: "runHandler",
							kind: 12,
							uri: filePathToUri(callerFile),
							range: { start: { line: 2, character: 0 }, end: { line: 5, character: 1 } },
							selectionRange: { start: { line: 2, character: 9 }, end: { line: 2, character: 19 } },
						},
						fromRanges: [{ start: { line: 3, character: 4 }, end: { line: 3, character: 10 } }],
					},
				],
				outgoingCalls: async () => [
					{
						to: {
							name: "helperFn",
							kind: 12,
							uri: filePathToUri(typeFile),
							range: { start: { line: 1, character: 0 }, end: { line: 1, character: 10 } },
							selectionRange: { start: { line: 1, character: 2 }, end: { line: 1, character: 10 } },
						},
						fromRanges: [],
					},
				],
			}),
		};

		expect(
			await executeLspAction({ kind: "implementation", path: "src/impl.ts", line: 0, character: 0 }, target),
		).toBe("src/impl.ts:10:3");
		expect(
			await executeLspAction({ kind: "type_definition", path: "src/impl.ts", line: 0, character: 0 }, target),
		).toBe("src/types.ts:5:1");
		const incoming = await executeLspAction(
			{ kind: "call_hierarchy", path: "src/impl.ts", line: 9, character: 9, direction: "incoming" },
			target,
		);
		expect(incoming).toContain("src/caller.ts:4:5 runHandler");

		const outgoing = await executeLspAction(
			{ kind: "call_hierarchy", path: "src/impl.ts", line: 9, character: 9, direction: "outgoing" },
			target,
		);
		expect(outgoing).toContain("src/types.ts:2:3 helperFn");
	});
});

describe("dependent diagnostics cascade", () => {
	it("caps dependent file checks at MAX_CASCADE_FILES (8) and reports dependent errors within budget", async () => {
		expect(MAX_CASCADE_FILES).toBe(8);
		const targetFile = path.join(workspace, "types.ts");
		writeFileSync(targetFile, "export interface User { id: string; }\n");

		for (let i = 0; i < 12; i++) {
			const name = `dep-${String(i).padStart(2, "0")}.ts`;
			writeFileSync(
				path.join(workspace, name),
				`import type { User } from "./types.ts";\nexport const u${i}: User = { id: "${i}" };\n`,
			);
		}

		const importers = await findLocalImporters(targetFile, workspace);
		expect(importers).toHaveLength(MAX_CASCADE_FILES);

		const result = await runDependentDiagnosticsCascade([targetFile], workspace, [], {
			serverId: "ts",
			root: workspace,
			checkFile: async (depFile): Promise<Diagnostic[]> =>
				depFile.endsWith("dep-01.ts")
					? [
							{
								range: { start: { line: 1, character: 0 }, end: { line: 1, character: 10 } },
								severity: 1,
								message: "Property 'role' is missing in type",
								source: "ts",
							},
						]
					: [],
		});

		expect(result.timedOut).toBe(false);
		expect(result.checkedFiles).toHaveLength(MAX_CASCADE_FILES);
		expect(result.summary).toContain("[LSP cascade]");
		expect(result.summary).toContain("dep-01.ts:2:1 - error: ts: Property 'role' is missing in type");
	});
});
