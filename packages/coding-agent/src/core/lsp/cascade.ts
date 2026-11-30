// The open files that import an edited file (experimental.lspV2): their diagnostics change when its exports change, so
// they are reported with it, at most MAX_CASCADE_FILES of them, from what the server already published (no new request).
import path from "node:path";

export const MAX_CASCADE_FILES = 8;

/** Open documents (other than `edited`) whose text imports it by its path without extension. */
export function dependentsOf(edited: string, open: readonly { file: string; text: string }[]): string[] {
	const stem = path.basename(edited).replace(/\.[^.]+$/, "");
	const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const importRe = new RegExp(`(?:from|import|require\\()\\s*["'][^"']*\\b${escaped}(?:\\.[a-z]+)?["']`);
	const out: string[] = [];
	for (const doc of open) {
		if (doc.file === edited || !importRe.test(doc.text)) continue;
		// the import must resolve to the edited file, not to another file of the same name
		const spec = new RegExp(`["']([^"']*\\b${escaped}(?:\\.[a-z]+)?)["']`).exec(doc.text)?.[1];
		if (spec?.startsWith(".")) {
			const target = path.resolve(path.dirname(doc.file), spec).replace(/\.[^./]+$/, "");
			if (target !== edited.replace(/\.[^./]+$/, "")) continue;
		}
		out.push(doc.file);
		if (out.length === MAX_CASCADE_FILES) break;
	}
	return out;
}
