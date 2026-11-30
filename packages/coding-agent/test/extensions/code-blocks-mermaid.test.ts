import { Markdown, stripTerminalSequences } from "@nycode/tui";
import { describe, expect, it } from "vitest";
import type { ExtensionAPI } from "../../src/core/extensions/types.ts";
import codeBlocksExtension, { recall } from "../../src/extensions/code-blocks/index.ts";
import { renderMermaidDiagram } from "../../src/extensions/code-blocks/mermaid.ts";
import { getMarkdownTheme, initTheme } from "../../src/modes/interactive/theme/theme.ts";

initTheme("dark");

describe("renderMermaidDiagram", () => {
	it("returns fallback open-fence while streaming", () => {
		const res = renderMermaidDiagram("flowchart TD\nA --> B", 80, { openFence: true });
		expect(res).toEqual({ kind: "fallback", reason: "open-fence" });
	});

	it("renders flowchart TD and LR within availableWidth", () => {
		const td = renderMermaidDiagram("flowchart TD\nA[Start] --> B{Check}\nB -->|yes| C[Done]", 80);
		expect(td.kind).toBe("rendered");
		if (td.kind === "rendered") {
			const text = td.lines.join("\n");
			expect(text).toContain("Start");
			expect(text).toContain("◇ Check ◇");
			expect(text).toContain("Done");
			expect(text).toContain("▼");
			expect(td.width).toBeLessThanOrEqual(80);
		}

		const lr = renderMermaidDiagram("graph LR\nA[Client] --> B[API] --> C[DB]", 80);
		expect(lr.kind).toBe("rendered");
		if (lr.kind === "rendered") {
			const text = lr.lines.join("\n");
			expect(text).toContain("Client");
			expect(text).toContain("▶");
			expect(text).toContain("DB");
		}
	});

	it("renders sequenceDiagram and stateDiagram", () => {
		const seq = renderMermaidDiagram("sequenceDiagram\nAlice->>Bob: Hello\nBob-->>Alice: Hi", 80);
		expect(seq.kind).toBe("rendered");
		if (seq.kind === "rendered") {
			const text = seq.lines.join("\n");
			expect(text).toContain("Alice");
			expect(text).toContain("Bob");
			expect(text).toContain("Hello");
			expect(text).toContain("Hi");
		}

		const state = renderMermaidDiagram(
			"stateDiagram-v2\n[*] --> Idle\nIdle --> Running : start\nRunning --> [*]",
			80,
		);
		expect(state.kind).toBe("rendered");
		if (state.kind === "rendered") {
			const text = state.lines.join("\n");
			expect(text).toContain("Idle");
			expect(text).toContain("Running");
			expect(text).toContain("start");
		}
	});

	it("falls back when diagram exceeds availableWidth or is unsupported", () => {
		const wide = renderMermaidDiagram(
			"graph LR\nA[VeryLongNodeNameOne] --> B[VeryLongNodeNameTwo] --> C[VeryLongNodeNameThree]",
			30,
		);
		expect(wide).toEqual({ kind: "fallback", reason: "too-wide" });

		const unsupported = renderMermaidDiagram('pie title Pets\n"Dogs" : 386', 80);
		expect(unsupported).toEqual({ kind: "fallback", reason: "warnings" });
	});
});

describe("code-blocks mermaid integration", () => {
	it("renders closed mermaid fences as diagrams while preserving original source for copy, and falls back on open/wide fences", () => {
		const handlers = new Map<string, (...args: unknown[]) => void>();
		codeBlocksExtension({
			on: (event: string, fn: (...args: unknown[]) => void) => handlers.set(event, fn),
			getSettings: () => ({ tuiMode: "fullscreen" }),
		} as unknown as ExtensionAPI);

		const source = "flowchart LR\nA[In] --> B[Out]";
		const closedMd = new Markdown(`\`\`\`mermaid\n${source}\n\`\`\``, 0, 0, getMarkdownTheme());
		const rendered = closedMd.render(60);
		const plain = rendered.map((l) => stripTerminalSequences(l)).join("\n");
		expect(plain).toContain("mermaid");
		expect(plain).toContain("┌");
		expect(plain).toContain("In");
		expect(plain).toContain("Out");

		// Original Mermaid source is preserved in remember/recall store (matching OSC 8 copy link or blockId)
		const copyMatch = rendered.join("\n").match(/nycode-copy:([a-z0-9]+)/);
		if (copyMatch) {
			expect(recall(copyMatch[1])).toBe(source);
		}

		// Narrow width falls back cleanly to source code text when diagram exceeds available width
		const wideSource = "flowchart LR\nA[InputService] --> B[OutputService]";
		const wideMd = new Markdown(`\`\`\`mermaid\n${wideSource}\n\`\`\``, 0, 0, getMarkdownTheme());
		const narrowPlain = wideMd
			.render(26)
			.map((l) => stripTerminalSequences(l))
			.join("\n");
		expect(narrowPlain).toContain("flowchart LR");

		// Open (streaming) fence falls back to raw source code
		const openMd = new Markdown(`\`\`\`mermaid\n${source}`, 0, 0, getMarkdownTheme());
		const openPlain = openMd
			.render(60)
			.map((l) => stripTerminalSequences(l))
			.join("\n");
		expect(openPlain).toContain("flowchart LR");
		expect(openPlain).not.toContain("┌");
	});
});
