// experimental.memorySearch wiring: a deferred memory_search tool (no prompt tokens until tool_search loads it) over
// the store's notes, answering `note#section` snippets that `memory read` with that name opens. Index in core/memory.
import { Type } from "typebox";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { MemoryIndex } from "../../core/memory/fts-index.ts";

/** Registers memory_search once; `storeDir` is read per call (the store changes with the session's project). */
export function registerMemorySearch(nycode: ExtensionAPI, storeDir: () => string): void {
	let index: { dir: string; index: MemoryIndex } | undefined;
	nycode.registerTool({
		name: "memory_search",
		label: "Memory search",
		description:
			"Search the saved memories by words. Returns note#section with a snippet; read one with the memory tool, action read, name note#section.",
		parameters: Type.Object({ query: Type.String({ description: "Words to look for (3+ letters each)" }) }),
		exposure: "deferred",
		async execute(_id, params) {
			const dir = storeDir();
			if (index?.dir !== dir) {
				index?.index.close();
				index = { dir, index: new MemoryIndex(dir) };
			}
			let text: string;
			try {
				const hits = index.index.search(params.query);
				text = hits.length
					? hits.map((h) => `${h.note}#${h.section || "(top)"} (${h.hits} hits): ${h.snippet}`).join("\n")
					: "No memory matches.";
			} catch (error) {
				text = `Memory search unavailable: ${error instanceof Error ? error.message : String(error)}`;
			}
			return { content: [{ type: "text" as const, text }], details: {} };
		},
	});
	nycode.on("session_shutdown", () => {
		index?.index.close();
		index = undefined;
	});
}
