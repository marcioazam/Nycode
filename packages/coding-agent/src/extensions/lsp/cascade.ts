import fs from "node:fs/promises";
import path from "node:path";
import type { Diagnostic } from "vscode-languageserver-protocol";
import { LSP_HOOK_WALL_BUDGET_MS, withWallBudget } from "./budget.ts";
import { formatPostEdit } from "./post-edit.ts";

export const MAX_CASCADE_FILES = 8;

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".next", ".turbo"]);
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".py", ".go", ".rs"]);
const IMPORT_SPECIFIER_RE =
	/(?:import\s+(?:[^'"]*?\s+from\s+)?|export\s+[^'"]*?\s+from\s+|require\s*\(\s*)["']([^"']+)["']/g;
const MAX_SCAN_FILES = 200;

function stripKnownExtension(filePath: string): string {
	const ext = path.extname(filePath);
	return ext ? filePath.slice(0, -ext.length) : filePath;
}

function specifierMatchesTarget(importerFile: string, specifier: string, targetFile: string): boolean {
	if (!specifier.startsWith(".")) return false;
	const importerDir = path.dirname(importerFile);
	const resolvedSpec = path.resolve(importerDir, specifier);
	if (resolvedSpec === targetFile) return true;
	const targetStem = stripKnownExtension(targetFile);
	const specStem = stripKnownExtension(resolvedSpec);
	if (specStem === targetStem) return true;
	if (path.join(resolvedSpec, "index") === targetStem) return true;
	return false;
}

function fileImportsTarget(importerFile: string, content: string, targetFile: string): boolean {
	for (const match of content.matchAll(IMPORT_SPECIFIER_RE)) {
		const spec = match[1];
		if (spec && specifierMatchesTarget(importerFile, spec, targetFile)) {
			return true;
		}
	}
	return false;
}

async function collectCandidateFiles(rootDir: string, maxScan: number): Promise<string[]> {
	const results: string[] = [];
	const queue: string[] = [rootDir];

	while (queue.length > 0 && results.length < maxScan) {
		const current = queue.shift()!;
		let entries: Array<{ name: string; isDirectory(): boolean; isFile(): boolean }>;
		try {
			entries = await fs.readdir(current, { withFileTypes: true });
		} catch {
			continue;
		}
		entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
		for (const entry of entries) {
			if (results.length >= maxScan) break;
			if (entry.isDirectory()) {
				if (!SKIP_DIRS.has(entry.name)) {
					queue.push(path.join(current, entry.name));
				}
			} else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
				results.push(path.join(current, entry.name));
			}
		}
	}

	return results;
}

/**
 * Find up to `maxFiles` local files (prioritizing already-open documents, then local workspace
 * files) that import `editedFile`.
 */
export async function findLocalImporters(
	editedFile: string,
	workspaceRoot: string,
	openFiles: readonly string[] = [],
	maxFiles: number = MAX_CASCADE_FILES,
): Promise<string[]> {
	const resolvedTarget = path.resolve(editedFile);
	const importers: string[] = [];
	const seen = new Set<string>([resolvedTarget]);
	const cap = Math.max(0, Math.min(maxFiles, MAX_CASCADE_FILES));
	if (cap === 0) return [];

	const inspectCandidate = async (candidate: string): Promise<void> => {
		if (importers.length >= cap) return;
		const resolved = path.resolve(candidate);
		if (seen.has(resolved)) return;
		seen.add(resolved);
		try {
			const content = await fs.readFile(resolved, "utf8");
			if (fileImportsTarget(resolved, content, resolvedTarget)) {
				importers.push(resolved);
			}
		} catch {
			// Skip unreadable files.
		}
	};

	for (const openFile of openFiles) {
		if (importers.length >= cap) break;
		await inspectCandidate(openFile);
	}

	if (importers.length < cap) {
		const workspaceCandidates = await collectCandidateFiles(workspaceRoot, MAX_SCAN_FILES);
		for (const candidate of workspaceCandidates) {
			if (importers.length >= cap) break;
			await inspectCandidate(candidate);
		}
	}

	return importers;
}

export interface CascadeDiagnosticChecker {
	readonly serverId: string;
	readonly root: string;
	checkFile(file: string, signal?: AbortSignal): Promise<Diagnostic[]>;
}

export interface CascadeResult {
	readonly checkedFiles: readonly string[];
	readonly timedOut: boolean;
	readonly summary: string;
}

/**
 * Check diagnostics on up to `MAX_CASCADE_FILES` local importers of `editedFiles` within
 * the `turn_end` wall-time budget.
 */
export async function runDependentDiagnosticsCascade(
	editedFiles: readonly string[],
	workspaceRoot: string,
	openFiles: readonly string[],
	checker: CascadeDiagnosticChecker,
	options?: {
		readonly maxFiles?: number;
		readonly budgetMs?: number;
		readonly signal?: AbortSignal;
	},
): Promise<CascadeResult> {
	const cap = Math.max(0, Math.min(options?.maxFiles ?? MAX_CASCADE_FILES, MAX_CASCADE_FILES));
	const budgetMs = options?.budgetMs ?? LSP_HOOK_WALL_BUDGET_MS.turn_end;
	if (editedFiles.length === 0 || cap === 0) {
		return { checkedFiles: [], timedOut: false, summary: "" };
	}

	const checkedFiles: string[] = [];
	const sections: string[] = [];

	const work = async (): Promise<void> => {
		const dependentSet = new Set<string>();
		for (const editedFile of editedFiles) {
			if (dependentSet.size >= cap) break;
			const remaining = cap - dependentSet.size;
			const importers = await findLocalImporters(editedFile, workspaceRoot, openFiles, remaining);
			for (const importer of importers) {
				if (dependentSet.size >= cap) break;
				dependentSet.add(importer);
			}
		}

		for (const depFile of dependentSet) {
			if (options?.signal?.aborted) break;
			const diagnostics = await checker.checkFile(depFile, options?.signal);
			checkedFiles.push(depFile);
			const formatted = formatPostEdit(checker.serverId, depFile, diagnostics, checker.root);
			if (formatted) sections.push(formatted);
		}
	};

	const result = await withWallBudget(work(), budgetMs, options?.signal);
	const timedOut = result.kind === "timed_out";
	const summary = sections.length > 0 ? `[LSP cascade]\n${sections.join("\n")}` : "";
	return { checkedFiles, timedOut, summary };
}
