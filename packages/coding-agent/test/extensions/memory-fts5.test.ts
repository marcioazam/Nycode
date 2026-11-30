import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionContext } from "../../src/core/extensions/types.ts";
import {
	evaluateCompactionRecovery,
	FTS_INDEX_FILE,
	isUnsafeIndexDir,
	readNoteSection,
	rebuildIndexFromMarkdown,
	searchMemoryIndex,
} from "../../src/extensions/memory/fts-index.ts";
import memoryExtension from "../../src/extensions/memory/index.ts";

let tmpRoot: string;
let savedAgentDir: string | undefined;

beforeAll(() => {
	tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "memory-fts5-"));
	savedAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
});

afterAll(() => {
	if (savedAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
	else process.env.NYCODE_CODING_AGENT_DIR = savedAgentDir;
	fs.rmSync(tmpRoot, { recursive: true, force: true });
});

describe("memory/fts-index — safety guards, WAL 0o600 rebuild, dual FTS5, path boost, and hit_count", () => {
	it("refuses filesystem root and $HOME", () => {
		expect(isUnsafeIndexDir("/")).toBe(true);
		expect(isUnsafeIndexDir(os.homedir())).toBe(true);
		expect(() => rebuildIndexFromMarkdown("/")).toThrow(/unsafe directory/i);
		expect(() => rebuildIndexFromMarkdown(os.homedir())).toThrow(/unsafe directory/i);
	});

	it("rebuilds 0o600 SQLite FTS5 mirror from markdown, supports porter + trigram, path boost, and tracks hit_count", () => {
		const dir = fs.mkdtempSync(path.join(tmpRoot, "store-"));
		fs.writeFileSync(path.join(dir, "MEMORY.md"), "# Memory index\n- [db](db.md): db\n");
		fs.writeFileSync(path.join(dir, "STANDING.md"), "# Standing Instructions\n\n- Never break tests\n");
		fs.writeFileSync(
			path.join(dir, "db-design.md"),
			[
				"---",
				"type: project",
				"---",
				"Overview of persistence.",
				"",
				"## SQLite Caching",
				"Uses statToken and WAL journal mode in packages/coding-agent/src/extensions/memory/fts-index.ts.",
				"",
				"## Migration Rules",
				"Migrations run monotonically without dropping columns.",
			].join("\n"),
		);
		fs.writeFileSync(
			path.join(dir, "ui-notes.md"),
			[
				"---",
				"type: project",
				"---",
				"## Caching",
				"Uses WAL-like snapshots for packages/tui/src/renderer.ts caching.",
			].join("\n"),
		);

		const count = rebuildIndexFromMarkdown(dir);
		expect(count).toBe(2); // MEMORY.md and STANDING.md excluded

		const dbPath = path.join(dir, FTS_INDEX_FILE);
		expect(fs.existsSync(dbPath)).toBe(true);
		expect(fs.statSync(dbPath).mode & 0o777).toBe(0o600);

		// Porter stemming match ("migrating" -> "Migrations").
		const porterHits = searchMemoryIndex(dir, "migrating columns");
		expect(porterHits.length).toBeGreaterThan(0);
		expect(porterHits[0].ref).toBe("db-design#migration-rules");
		expect(porterHits[0].hitCount).toBe(1);
		expect(porterHits[0].lastHitAt).toBeTruthy();

		// Trigram substring match ("atTok" inside "statToken").
		const trigramHits = searchMemoryIndex(dir, "atTok");
		expect(trigramHits.length).toBeGreaterThan(0);
		expect(trigramHits[0].ref).toBe("db-design#sqlite-caching");

		// Second search increments hitCount to 2 and persists across rebuild.
		const secondHits = searchMemoryIndex(dir, "atTok", { now: "2026-11-29T22:00:00.000Z" });
		expect(secondHits[0].hitCount).toBe(2);
		expect(secondHits[0].lastHitAt).toBe("2026-11-29T22:00:00.000Z");

		rebuildIndexFromMarkdown(dir);
		const thirdHits = searchMemoryIndex(dir, "atTok");
		expect(thirdHits[0].hitCount).toBe(3);

		// Path boost puts ui-notes#caching above db-design#sqlite-caching when boosting packages/tui/src/renderer.ts.
		const boosted = searchMemoryIndex(dir, "caching", { paths: ["packages/tui/src/renderer.ts"] });
		expect(boosted[0].ref).toBe("ui-notes#caching");

		// Section extraction helper.
		const raw = fs.readFileSync(path.join(dir, "db-design.md"), "utf-8");
		const sec = readNoteSection(raw, "sqlite-caching");
		expect(sec).toContain("statToken");
		expect(sec).not.toContain("Migrations run monotonically");
	});

	it("returns all explicit MemoryRecoveryOutcome states (unavailable, unknown, confirmed, failed)", () => {
		const emptyDir = fs.mkdtempSync(path.join(tmpRoot, "empty-"));
		expect(evaluateCompactionRecovery(emptyDir, "some summary")).toEqual({ kind: "unavailable" });
		expect(evaluateCompactionRecovery("/", "some summary")).toEqual({ kind: "unavailable" });

		const dir = fs.mkdtempSync(path.join(tmpRoot, "recover-"));
		fs.writeFileSync(path.join(dir, "auth.md"), "## OAuth Flow\nRefresh token rotation for provider auth.\n");

		expect(evaluateCompactionRecovery(dir, "")).toEqual({ kind: "unknown" });

		const confirmed = evaluateCompactionRecovery(dir, "Worked on OAuth token rotation for provider auth");
		expect(confirmed.kind).toBe("confirmed");
		if (confirmed.kind === "confirmed") {
			expect(confirmed.indexedNotes).toBe(1);
			expect(confirmed.topMatches).toContain("auth#oauth-flow");
		}

		// Corrupt .index.sqlite by replacing it with a directory so SQLite open fails -> explicit `failed` state.
		const brokenDir = fs.mkdtempSync(path.join(tmpRoot, "broken-"));
		fs.writeFileSync(path.join(brokenDir, "note.md"), "## Topic\nDetails about indexing.\n");
		fs.mkdirSync(path.join(brokenDir, FTS_INDEX_FILE));
		const failed = evaluateCompactionRecovery(brokenDir, "Details about indexing");
		expect(failed.kind).toBe("failed");
	});
});

describe("memory extension — FTS5 tool actions (search, section read), write scanner, and session_compact", () => {
	it("supports save (with scanner & <private> strip), search, section read, and session_compact recovery", async () => {
		const agentDir = fs.mkdtempSync(path.join(tmpRoot, "ext-agent-"));
		const projectDir = fs.mkdtempSync(path.join(tmpRoot, "ext-proj-"));
		process.env.NYCODE_CODING_AGENT_DIR = agentDir;

		const handlers = new Map<string, Array<(...args: unknown[]) => unknown>>();
		const tools = new Map<
			string,
			{
				execute: (
					id: string,
					params: Record<string, unknown>,
				) => Promise<{ content: Array<{ text: string }>; isError?: boolean }>;
			}
		>();
		const api = {
			on(event: string, fn: (...args: unknown[]) => unknown) {
				const list = handlers.get(event) ?? [];
				list.push(fn);
				handlers.set(event, list);
			},
			registerTool(tool: {
				name: string;
				execute: (
					id: string,
					params: Record<string, unknown>,
				) => Promise<{ content: Array<{ text: string }>; isError?: boolean }>;
			}) {
				tools.set(tool.name, tool);
			},
			registerCommand() {},
		} as unknown as ExtensionAPI;

		memoryExtension(api);

		const notify = vi.fn();
		const ctx = {
			cwd: projectDir,
			hasUI: true,
			ui: {
				notify,
				theme: { fg: (_c: string, t: string) => t, bold: (t: string) => t },
			},
		} as unknown as ExtensionContext;

		for (const fn of handlers.get("session_start") ?? []) await fn({}, ctx);

		const memoryTool = tools.get("memory")!;

		// Blocked secret write must not touch disk or MEMORY.md.
		const blocked = await memoryTool.execute("t1", {
			action: "save",
			name: "leaked",
			description: "Secret attempt",
			content: ["My token is ", "ghp_", "1234567890abcdef1234", "567890abcdef1234"].join(""),
		});
		expect(blocked.isError).toBe(true);
		expect(blocked.content[0].text).toContain("Blocked memory write");
		const listAfterBlock = await memoryTool.execute("t2", { action: "list" });
		expect(listAfterBlock.content[0].text).toContain("No memories saved");

		// Valid save strips <private> and indexes sections.
		const saved = await memoryTool.execute("t3", {
			action: "save",
			name: "architecture",
			description: "Core architecture decisions",
			content: [
				"---",
				"type: project",
				"---",
				"<private>temporary secret note</private>",
				"## Guard Engine",
				"Permission guard evaluates Bash tokens in packages/coding-agent/src/core/permissions/guard/decide.ts.",
				"",
				"## Memory Store",
				"FTS5 dual index with porter and trigram tokenizers.",
			].join("\n"),
		});
		expect(saved.isError).toBeUndefined();
		expect(saved.content[0].text).toContain("Saved memory architecture");

		// Search returns section ref.
		const searchRes = await memoryTool.execute("t4", {
			action: "search",
			query: "trigram tokenizers",
		});
		expect(searchRes.content[0].text).toContain("architecture#memory-store");

		// Section read via explicit section param and via name#section syntax.
		const secRead1 = await memoryTool.execute("t5", {
			action: "read",
			name: "architecture",
			section: "memory-store",
		});
		expect(secRead1.content[0].text).toContain("FTS5 dual index");
		expect(secRead1.content[0].text).not.toContain("Permission guard");
		expect(secRead1.content[0].text).not.toContain("temporary secret note");

		const secRead2 = await memoryTool.execute("t6", {
			action: "read",
			name: "architecture#guard-engine",
		});
		expect(secRead2.content[0].text).toContain("Permission guard evaluates Bash tokens");

		// session_compact emits confirmed recovery notice and queues hint for next before_agent_start.
		notify.mockClear();
		for (const fn of handlers.get("session_compact") ?? []) {
			await fn({ type: "session_compact", compactionEntry: { summary: "Updated FTS5 trigram tokenizers" } }, ctx);
		}
		expect(notify).toHaveBeenCalledWith(expect.stringContaining("Memory recovery confirmed"), "info");

		const beforeStart = handlers.get("before_agent_start")![0];
		const promptRes = beforeStart({ systemPrompt: "BASE" }) as { systemPrompt?: string } | undefined;
		expect(promptRes?.systemPrompt).toContain("Post-compaction memory recovery");
		expect(promptRes?.systemPrompt).toContain("architecture#memory-store");
	});
});
