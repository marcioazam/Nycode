/**
 * Memory Extension
 *
 * Claude Code style persistent memory, per project. Memories live as markdown
 * files under <agent dir>/memory/<project-slug>/ with a MEMORY.md index whose
 * content is injected into the system prompt each session; `autoMemoryStorage: "claude"`
 * uses Claude Code's own store for the project instead (claude-store.ts). The agent manages
 * memories through the memory tool (save / read / delete / list / search), while user-pinned
 * directives live separately in STANDING.md (/memory pin|unpin|standing).
 */

import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Type } from "typebox";
import { getAgentDir } from "../../config.ts";
import { StringEnum } from "../../core/extensions/nycode-ai-extension-view.ts";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { scanMemoryWrite } from "../../core/permissions/content-safety.ts";
import { withFileMutationQueue } from "../../core/tools/file-mutation-queue.ts";
import { addPromptSection } from "../_shared/commands/prompt-options.ts";
import { isProjectApprovedSilently } from "../_shared/project/project-approval.ts";
import { repoRoot } from "../_shared/project/project-root.ts";
import { readManagedSettings } from "../_shared/settings/managed-settings.ts";
import { claudeSettingsChain, readSettingsChain } from "../_shared/settings/settings-chain.ts";
import { atomicWriteFile } from "../_shared/util/atomic-write.ts";
import { statToken } from "../_shared/util/stat-token.ts";
import { errorMessage } from "../_shared/util/values.ts";
import { capForContext, sliceBytes } from "../_shared/web/output-guard.ts";
import { claudeFrontmatter, claudeMemoryDir, type MemoryStorage, memoryStorageSetting } from "./claude-store.ts";
import { handleMemoryCommand, setAutoMemoryEnabledSetting } from "./commands.ts";

export { setAutoMemoryEnabledSetting };

import {
	evaluateCompactionRecovery,
	type MemoryRecoveryOutcome,
	readNoteSection,
	removeNoteFromIndex,
	searchMemoryIndex,
	upsertNoteInIndex,
} from "./fts-index.ts";
import { memoryNotice } from "./notice.ts";
import { createStandingReader } from "./standing.ts";

export const INDEX_FILE = "MEMORY.md";

/** Claude loads the first 200 lines or 25KB of the memory index at startup. */
export const INDEX_MAX_LINES = 200;

/** The index's lines: the text after a final newline is not a line of its own, and the
 * index is always written with one. */
function indexLines(text: string): string[] {
	const lines = text.split("\n");
	if (lines.at(-1) === "") lines.pop();
	return lines;
}
export const INDEX_MAX_BYTES = 25_000;

/** Windows drive letters are case-insensitive, so C:\x and c:\x are one project. */
function normalizeCwd(cwd: string): string {
	return cwd.replace(/^([A-Za-z]):(?=[/\\])/, (_match, letter: string) => letter.toUpperCase());
}

/** Readable dashed path plus a short digest of the real path. The digest is what makes
 * the slug injective: every separator becomes a dash, so /a/b, /a-b and \a\b share a
 * dashed form and would otherwise share one store. */
export function projectSlug(cwd: string): string {
	const normalized = normalizeCwd(cwd);
	const readable = normalized.replace(/[/\\]/g, "-").replace(/^-+/, "-");
	const digest = createHash("sha256").update(normalized).digest("hex").slice(0, 8);
	return `${readable}-${digest}`;
}

/** The pre-digest slug, kept only to migrate an existing store to the new name. */
function legacySlug(cwd: string): string {
	return cwd
		.replace(/^([A-Za-z]):(?=[/\\])/, "$1")
		.replace(/[/\\]/g, "-")
		.replace(/^-+/, "-");
}

/** The project a memory store belongs to: the repository root, so subdirectory
 * sessions share one store, matching Claude. Falls back to cwd when there is no project marker. */
function memoryProject(cwd: string): string {
	return repoRoot(cwd) ?? cwd;
}

export function memoryDir(cwd: string): string {
	return path.join(getAgentDir(), "memory", projectSlug(memoryProject(cwd)));
}

/** The store location, honoring an `autoMemoryDirectory` override. Claude requires
 * it to be absolute or start with `~/`; a relative value is ignored, falling back
 * to the default per-project directory. */
export function resolveMemoryDir(cwd: string, override?: string, storage: MemoryStorage = "nycode"): string {
	const trimmed = override?.trim();
	if (trimmed?.startsWith("~/")) return path.join(os.homedir(), trimmed.slice(2));
	if (trimmed && path.isAbsolute(trimmed)) return trimmed;
	return storage === "claude" ? claudeMemoryDir(memoryProject(cwd)) : memoryDir(cwd);
}

/** Whether auto memory runs: on by default, off when `CLAUDE_CODE_DISABLE_AUTO_MEMORY`
 * is `1`/`true` or a settings scope sets `autoMemoryEnabled: false`. */
export function autoMemoryEnabled(setting: unknown, env: NodeJS.ProcessEnv): boolean {
	const disable = (env.CLAUDE_CODE_DISABLE_AUTO_MEMORY ?? "").trim().toLowerCase();
	if (disable === "1" || disable === "true") return false;
	if (disable === "0" || disable === "false") return true;
	return setting !== false;
}

/** Set or replace the ISO 8601 `modified:` field inside a memory's YAML frontmatter.
 * Files without frontmatter are returned untouched. */
export function stampModified(content: string, iso: string): string {
	const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
	if (!match) return content;
	const inner = match[1];
	const rest = content.slice(match[0].length);
	const withoutModified = inner
		.split("\n")
		.filter((line) => !/^\s*modified\s*:/.test(line))
		.join("\n");
	const body = withoutModified.length > 0 ? `${withoutModified}\n` : "";
	return `---\n${body}modified: ${iso}\n---${rest}`;
}

/** Length of the line break `text` starts with: CRLF, LF, or none. */
function leadingLineBreak(text: string): number {
	if (text.startsWith("\r\n")) return 2;
	return text.startsWith("\n") ? 1 : 0;
}

/** Drop every `<!-- ... -->` (and the line break after it) in one pass. */
function removeComments(text: string): string {
	let out = text;
	let cursor = 0;
	while (cursor < out.length) {
		const open = out.indexOf("<!--", cursor);
		const close = open === -1 ? -1 : out.indexOf("-->", open + 4);
		if (close === -1) return out;
		const tail = out.slice(close + 3);
		out = out.slice(0, open) + tail.slice(leadingLineBreak(tail));
		cursor = Math.max(0, open - 3);
	}
	return out;
}

/** The index content that actually loads: YAML frontmatter and block-level HTML comments are stripped. */
export function stripNonLoaded(text: string): string {
	return removeComments(text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, ""));
}

/** Move a store written under an older slug to the current one, once. */
export function migrateLegacyStore(cwd: string): void {
	const current = memoryDir(cwd);
	if (fs.existsSync(current)) return;
	const base = path.join(getAgentDir(), "memory");
	const candidates = [path.join(base, projectSlug(cwd)), path.join(base, legacySlug(cwd))];
	for (const legacy of candidates) {
		if (legacy === current || !fs.existsSync(legacy)) continue;
		try {
			fs.renameSync(legacy, current);
		} catch (error) {
			console.warn(
				`nycode-memory: could not move ${legacy} to ${current}: ${errorMessage(error)}; this session starts without those memories`,
			);
		}
		return;
	}
}

/** Whether adding this memory would push the index past what a session can load. */
export function indexWouldOverflow(index: string, name: string, description: string): boolean {
	const isUpdate = index.split("\n").some((entry) => entry.startsWith(entryPrefix(name)));
	if (isUpdate) return false;
	const next = stripNonLoaded(upsertIndexLine(index, name, description));
	return indexLines(next).length > INDEX_MAX_LINES || Buffer.byteLength(next, "utf-8") > INDEX_MAX_BYTES;
}

/** Where the index stands against the read limits, measured on the loaded content. */
function indexReadState(index: string): "ok" | "near" | "over" {
	const loaded = stripNonLoaded(index);
	const lines = indexLines(loaded).length;
	const bytes = Buffer.byteLength(loaded, "utf-8");
	if (lines > INDEX_MAX_LINES || bytes > INDEX_MAX_BYTES) return "over";
	if (lines > INDEX_MAX_LINES * 0.9 || bytes > INDEX_MAX_BYTES * 0.9) return "near";
	return "ok";
}

type MemoryToolResult = {
	content: Array<{ type: "text"; text: string }>;
	details: Record<string, never>;
	isError?: boolean;
};

/** Write a memory and its index line, validating content safety before touching disk. */
async function saveMemory(
	dir: string,
	indexPath: string,
	storage: MemoryStorage,
	name: string | undefined,
	description: string | undefined,
	content: string | undefined,
	now: string = new Date().toISOString(),
): Promise<MemoryToolResult> {
	if (!name || !description || !content) {
		return { content: [{ type: "text", text: "save requires name, description, and content." }], details: {} };
	}

	const descVerdict = scanMemoryWrite(description);
	if (descVerdict.kind === "block") {
		return {
			content: [{ type: "text", text: `${descVerdict.reason} Nothing was written.` }],
			details: {},
			isError: true,
		};
	}
	const contentVerdict = scanMemoryWrite(content);
	if (contentVerdict.kind === "block") {
		return {
			content: [{ type: "text", text: `${contentVerdict.reason} Nothing was written.` }],
			details: {},
			isError: true,
		};
	}

	const safeDescription = descVerdict.sanitized;
	const safeContent = contentVerdict.sanitized;
	if (!safeDescription || !safeContent) {
		return {
			content: [
				{ type: "text", text: "Memory description and content cannot be empty after redacting <private> blocks." },
			],
			details: {},
			isError: true,
		};
	}

	return withFileMutationQueue(
		indexPath,
		async (): Promise<MemoryToolResult> => /* NOSONAR typescript:S7503 - withFileMutationQueue takes a Promise-returning function */ {
			const index = readIndex(dir);
			fs.mkdirSync(dir, { recursive: true });
			const file = storage === "claude" ? claudeFrontmatter(safeContent, name, safeDescription) : safeContent;
			const stamped = stampModified(file, now);
			fs.writeFileSync(path.join(dir, `${name}.md`), stamped);
			const nextIndex = upsertIndexLine(index, name, safeDescription);
			writeIndex(indexPath, nextIndex);
			try {
				upsertNoteInIndex(dir, name, stamped, now);
			} catch {
				// FTS5 mirror is derived and rebuildable from markdown files.
			}
			const state = indexReadState(nextIndex);
			if (state === "over") {
				return {
					content: [
						{
							type: "text",
							text: `Saved memory ${name}, but the memory index is over its read limit (${INDEX_MAX_LINES} lines / ${INDEX_MAX_BYTES} bytes): rewrite MEMORY.md now. Keep one line per entry, move detail into topic files, and merge or drop stale entries; everything past the limit is dropped on the next load.`,
						},
					],
					details: {},
				};
			}
			if (state === "near") {
				return {
					content: [
						{
							type: "text",
							text: `Saved memory ${name}. The memory index is near its read limit; shorten it: keep one line per entry, move detail into topic files, and merge or drop stale entries.`,
						},
					],
					details: {},
				};
			}
			return { content: [{ type: "text", text: `Saved memory ${name}.` }], details: {} };
		},
	);
}

/** Splits an optional `slug#section` reference into its slug and section parts. */
function splitNameAndSection(
	rawName: string,
	explicitSection?: string,
): { readonly slug: string; readonly section?: string } {
	const hashIdx = rawName.indexOf("#");
	if (hashIdx >= 0) {
		const slug = slugifyName(rawName.slice(0, hashIdx));
		const inlineSection = rawName.slice(hashIdx + 1).trim();
		return { slug, section: explicitSection?.trim() || inlineSection || undefined };
	}
	return { slug: slugifyName(rawName), section: explicitSection?.trim() || undefined };
}

/** The read action: a memory's full body or a single section (`section` or `name#section`), capped for context. */
function readMemory(dir: string, rawName: string, explicitSection?: string): MemoryToolResult {
	const { slug, section } = splitNameAndSection(rawName, explicitSection);
	try {
		const body = fs.readFileSync(path.join(dir, `${slug}.md`), "utf-8");
		if (section) {
			const extracted = readNoteSection(body, section);
			if (extracted === undefined) {
				return {
					content: [{ type: "text", text: `No section "${section}" in memory ${slug}.` }],
					details: {},
				};
			}
			return { content: [{ type: "text", text: capForContext(extracted) }], details: {} };
		}
		return { content: [{ type: "text", text: capForContext(body) }], details: {} };
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
			return {
				content: [{ type: "text", text: `Memory ${slug} could not be read: ${errorMessage(error)}` }],
				details: {},
			};
		}
		return { content: [{ type: "text", text: `No memory named ${slug}.` }], details: {} };
	}
}

/** The search action: FTS5 search across memory notes with optional `paths` boost and `hit_count` tracking. */
function searchMemory(dir: string, query: string | undefined, paths?: readonly string[]): MemoryToolResult {
	const trimmed = query?.trim() ?? "";
	if (!trimmed) {
		return { content: [{ type: "text", text: "search requires query." }], details: {} };
	}
	try {
		const hits = searchMemoryIndex(dir, trimmed, { paths });
		if (hits.length === 0) {
			return { content: [{ type: "text", text: `No memories matched "${trimmed}".` }], details: {} };
		}
		const lines = hits.map((hit) => `- ${hit.ref} (${hit.heading}, hits: ${hit.hitCount}): ${hit.snippet}`);
		return {
			content: [
				{
					type: "text",
					text: `Matches for "${trimmed}" (use read with name or name#section):\n${lines.join("\n")}`,
				},
			],
			details: {},
		};
	} catch (error) {
		return {
			content: [{ type: "text", text: `Memory search failed: ${errorMessage(error)}` }],
			details: {},
			isError: true,
		};
	}
}

/** The delete action: remove a memory's index line and then its file, queued on the index. */
async function deleteMemory(dir: string, indexPath: string, name: string): Promise<MemoryToolResult> {
	try {
		return await withFileMutationQueue(
			indexPath,
			async (): Promise<MemoryToolResult> => /* NOSONAR typescript:S7503 - withFileMutationQueue takes a Promise-returning function */ {
				const index = readIndex(dir);
				const remaining = removeIndexLine(index, name);
				if (remaining) writeIndex(indexPath, remaining);
				else fs.rmSync(indexPath, { force: true });
				try {
					fs.rmSync(path.join(dir, `${name}.md`), { force: true });
				} catch (error) {
					return {
						content: [
							{
								type: "text",
								text: `Deleted memory ${name} from the index, but its file could not be removed: ${errorMessage(error)}.`,
							},
						],
						details: {},
					};
				}
				try {
					removeNoteFromIndex(dir, name);
				} catch {
					// FTS5 mirror is derived and rebuildable.
				}
				return { content: [{ type: "text", text: `Deleted memory ${name}.` }], details: {} };
			},
		);
	} catch (error) {
		return {
			content: [{ type: "text", text: `Memory delete failed: ${errorMessage(error)}. Nothing was deleted.` }],
			details: {},
		};
	}
}

/** The index as injected into the prompt, bounded like Claude's startup load. */
export function capIndexForPrompt(index: string): string {
	const loaded = stripNonLoaded(index);
	const all = indexLines(loaded);
	const withinLines = all.slice(0, INDEX_MAX_LINES);
	let dropped = all.length - withinLines.length;
	let text = withinLines.join("\n");
	while (Buffer.byteLength(text, "utf-8") > INDEX_MAX_BYTES && withinLines.length > 1) {
		withinLines.pop();
		dropped++;
		text = withinLines.join("\n");
	}
	if (Buffer.byteLength(text, "utf-8") > INDEX_MAX_BYTES) {
		const notice =
			dropped > 0
				? `\n(truncated; ${dropped} more memories not shown; use the memory tool with action "list")`
				: '\n(index truncated to byte limit; use the memory tool with action "list")';
		const budget = Math.max(0, INDEX_MAX_BYTES - Buffer.byteLength(notice, "utf-8"));
		return `${sliceBytes(text, budget)}${notice}`;
	}
	if (dropped <= 0) return loaded;
	return `${text}\n(${dropped} more memories not shown; use the memory tool with action "list" or "search")`;
}

/** A memory's file name. `memory` and `standing` are reserved to prevent collisions with `MEMORY.md` and `STANDING.md`. */
export function slugifyName(name: string): string {
	const slug = [
		...name
			.toLowerCase()
			.replaceAll(/[^\p{L}\p{N}]+/gu, "-")
			.replaceAll(/^-|-$/g, ""),
	]
		.slice(0, 64)
		.join("");
	if (slug === "") return "untitled";
	if (slug === "memory") return "memory-note";
	if (slug === "standing") return "standing-note";
	return slug;
}

const entryPrefix = (name: string): string => `- [${name}](${name}.md):`;

/** Add or replace this memory's line in the index, keyed by its markdown link target. */
export function upsertIndexLine(index: string, name: string, description: string): string {
	const line = `${entryPrefix(name)} ${description.replace(/\s+/g, " ").trim()}`;
	const lines = index.split("\n").filter((l) => l.trim().length > 0 && !l.startsWith(entryPrefix(name)));
	if (lines.length === 0 || !lines[0].startsWith("#")) lines.unshift("# Memory index");
	lines.push(line);
	return `${lines.join("\n")}\n`;
}

export function removeIndexLine(index: string, name: string): string {
	const lines = index.split("\n").filter((l) => l.trim().length > 0 && !l.startsWith(entryPrefix(name)));
	return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}

const MemoryParams = Type.Object({
	action: StringEnum(["save", "read", "delete", "list", "search"] as const, { description: "What to do" }),
	name: Type.Optional(
		Type.String({ description: "Short kebab-case memory name (save/read/delete; supports name#section on read)" }),
	),
	section: Type.Optional(Type.String({ description: "Optional heading or anchor to read a single section (read)" })),
	description: Type.Optional(Type.String({ description: "One-line summary shown in the always-loaded index (save)" })),
	content: Type.Optional(Type.String({ description: "Full memory content in markdown (save)" })),
	query: Type.Optional(Type.String({ description: "Search query across all saved notes (search)" })),
	paths: Type.Optional(
		Type.Array(Type.String(), { description: "Optional file paths to boost in search ranking (search)" }),
	),
});

function readIndex(dir: string): string {
	try {
		return fs.readFileSync(path.join(dir, INDEX_FILE), "utf-8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
		throw error;
	}
}

function readIndexQuietly(dir: string): string {
	try {
		return readIndex(dir);
	} catch {
		return "";
	}
}

function writeIndex(indexPath: string, content: string): void {
	atomicWriteFile(indexPath, content);
}

export function memorySettingsFiles(cwd: string, home: string, approved: boolean): string[] {
	return claudeSettingsChain(cwd, home, approved);
}

export function readMemorySettings(
	files: string[],
	managed: Record<string, unknown> = readManagedSettings(),
): { autoMemoryEnabled?: unknown; autoMemoryDirectory?: unknown; autoMemoryStorage?: unknown } {
	const merged: { autoMemoryEnabled?: unknown; autoMemoryDirectory?: unknown; autoMemoryStorage?: unknown } = {};
	for (const settings of readSettingsChain(files)) {
		if ("autoMemoryEnabled" in settings) merged.autoMemoryEnabled = settings.autoMemoryEnabled;
		if ("autoMemoryDirectory" in settings) merged.autoMemoryDirectory = settings.autoMemoryDirectory;
		if ("autoMemoryStorage" in settings) merged.autoMemoryStorage = settings.autoMemoryStorage;
	}
	if ("autoMemoryEnabled" in managed) merged.autoMemoryEnabled = managed.autoMemoryEnabled;
	if ("autoMemoryDirectory" in managed) merged.autoMemoryDirectory = managed.autoMemoryDirectory;
	if ("autoMemoryStorage" in managed) merged.autoMemoryStorage = managed.autoMemoryStorage;
	return merged;
}

function formatRecoveryHint(outcome: MemoryRecoveryOutcome): string | undefined {
	switch (outcome.kind) {
		case "confirmed":
			if (outcome.topMatches.length === 0) return undefined;
			return `Post-compaction memory recovery (${outcome.indexedNotes} notes indexed): relevant refs ${outcome.topMatches.join(", ")}. Use memory(read) or memory(search) if needed.`;
		case "failed":
			return `Post-compaction memory index recovery failed (${outcome.reason}); fall back to memory(list) or memory(read).`;
		case "unknown":
		case "unavailable":
			return undefined;
	}
}

export default function memoryExtension(nycode: ExtensionAPI): void {
	let dir = memoryDir(process.cwd());
	let enabled = true;
	let storage: MemoryStorage = "nycode";
	let indexCache: { token: string; index: string } | null = null;
	let pendingRecoveryHint: string | undefined;

	const standingReader = createStandingReader(() => dir);

	const indexStatToken = (): string => {
		try {
			return statToken(path.join(dir, INDEX_FILE));
		} catch {
			return "missing";
		}
	};

	const readIndexCached = (): string => {
		const token = indexStatToken();
		if (indexCache?.token !== token) indexCache = { token, index: readIndexQuietly(dir) };
		return indexCache.index;
	};

	const inSubagent = (): boolean => Boolean(process.env.NYCODE_SUBAGENT);

	nycode.on("session_start", (_event, ctx) => {
		if (inSubagent()) return;
		migrateLegacyStore(ctx.cwd);
		const approved = isProjectApprovedSilently(ctx);
		const settings = readMemorySettings(memorySettingsFiles(ctx.cwd, os.homedir(), approved));
		enabled = autoMemoryEnabled(settings.autoMemoryEnabled, process.env);
		const override = typeof settings.autoMemoryDirectory === "string" ? settings.autoMemoryDirectory : undefined;
		storage = memoryStorageSetting(settings.autoMemoryStorage);
		dir = enabled ? resolveMemoryDir(ctx.cwd, override, storage) : memoryDir(ctx.cwd);
		indexCache = null;
		pendingRecoveryHint = undefined;
		standingReader.invalidate();
		if (!enabled) return;
		const notice = memoryNotice(dir, readIndexQuietly(dir), ctx.ui.theme);
		// U+2063 (invisible) asks the harness core patch for a neutral-background box; without it the mark takes no column.
		if (notice) ctx.ui.notify(`\u2063${notice}`, "info");
	});

	nycode.on("session_compact", (event, ctx) => {
		if (inSubagent() || !enabled) return;
		const outcome = evaluateCompactionRecovery(dir, event.compactionEntry?.summary);
		pendingRecoveryHint = formatRecoveryHint(outcome);
		if (outcome.kind === "confirmed" && outcome.topMatches.length > 0) {
			ctx.ui.notify(
				`Memory recovery confirmed (${outcome.indexedNotes} notes): ${outcome.topMatches.join(", ")}`,
				"info",
			);
		} else if (outcome.kind === "failed") {
			ctx.ui.notify(`Memory recovery failed: ${outcome.reason}`, "warning");
		}
	});

	nycode.on("before_agent_start", (event) => {
		if (inSubagent() || !enabled) return;
		const standingText = standingReader.readPromptText();
		const index = readIndexCached();
		const recovery = pendingRecoveryHint;
		pendingRecoveryHint = undefined;

		const memoryParts: string[] = [];
		if (index.trim()) {
			memoryParts.push(
				`Persistent memories from earlier sessions (index):\n\n${capIndexForPrompt(index)}\nUse the memory tool with action "read" (or "search") to load relevant content.`,
			);
		}
		if (recovery) memoryParts.push(recovery);
		const memoryText = memoryParts.join("\n\n");

		if (!standingText && !memoryText) return;

		let fallbackPrompt = event.systemPrompt;
		let usedFallback = false;

		if (standingText) {
			if (!addPromptSection(event, "standing_instructions", standingText)) {
				fallbackPrompt = `${fallbackPrompt}\n\n<standing_instructions>\n${standingText}\n</standing_instructions>`;
				usedFallback = true;
			}
		}

		if (memoryText) {
			if (!addPromptSection(event, "memory", memoryText)) {
				fallbackPrompt = `${fallbackPrompt}\n\n## Memory\n\n${memoryText}`;
				usedFallback = true;
			}
		}

		if (usedFallback) return { systemPrompt: fallbackPrompt };
	});

	const memoryToolUnavailable = () => {
		if (inSubagent()) {
			return {
				content: [
					{
						type: "text" as const,
						text: "The memory tool is unavailable in a subagent; auto memory belongs to the main conversation. Use your agent memory directory instead if one was provided.",
					},
				],
				details: {},
			};
		}
		if (!enabled) {
			return {
				content: [
					{
						type: "text" as const,
						text: "Auto memory is disabled (autoMemoryEnabled is false or CLAUDE_CODE_DISABLE_AUTO_MEMORY is set). No memory was read or written.",
					},
				],
				details: {},
			};
		}
		return undefined;
	};

	async function saveAction(
		indexPath: string,
		name: string | undefined,
		description: string | undefined,
		content: string | undefined,
	) {
		try {
			return await saveMemory(dir, indexPath, storage, name, description, content);
		} catch (error) {
			return {
				content: [
					{
						type: "text" as const,
						text: `Memory save failed: ${errorMessage(error)}. The index was left untouched.`,
					},
				],
				details: {},
			};
		} finally {
			indexCache = null;
		}
	}

	async function deleteAction(indexPath: string, name: string | undefined) {
		if (!name) return { content: [{ type: "text" as const, text: "delete requires name." }], details: {} };
		try {
			return await deleteMemory(dir, indexPath, name);
		} finally {
			indexCache = null;
		}
	}

	nycode.registerTool({
		name: "memory",
		label: "Memory",
		description:
			"Persistent memory across sessions. Update canonical topic notes instead of duplicating. Give each saved memory `type` frontmatter: user, feedback, project, or reference. Actions: save (name + description + content), read (name or name#section, optional section), search (query, optional paths boost), delete (name), list.",
		parameters: MemoryParams,
		async execute(_id, params) {
			const unavailable = memoryToolUnavailable();
			if (unavailable) return unavailable;
			const indexPath = path.join(dir, INDEX_FILE);

			if (params.action === "save") {
				const name = params.name ? slugifyName(params.name) : undefined;
				return saveAction(indexPath, name, params.description, params.content);
			}

			if (params.action === "read") {
				if (!params.name) return { content: [{ type: "text" as const, text: "read requires name." }], details: {} };
				return readMemory(dir, params.name, params.section);
			}

			if (params.action === "search") {
				return searchMemory(dir, params.query, params.paths);
			}

			if (params.action === "delete") {
				const name = params.name ? slugifyName(params.name) : undefined;
				return deleteAction(indexPath, name);
			}

			const index = readIndexQuietly(dir);
			return {
				content: [{ type: "text" as const, text: index.trim() || "No memories saved for this project yet." }],
				details: {},
			};
		},
	});

	nycode.registerCommand("memory", {
		description:
			"Show memory locations, edit, toggle auto memory, or manage standing instructions (/memory [edit|on|off|pin|unpin|standing])",
		handler: async (args, ctx) => {
			await handleMemoryCommand(args, ctx, {
				indexFile: INDEX_FILE,
				memorySettingsFiles,
				readMemorySettings,
				autoMemoryEnabled,
				resolveMemoryDir,
				onStandingChanged: () => standingReader.invalidate(),
			});
		},
	});
}
