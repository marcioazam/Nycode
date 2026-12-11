import { getLayoutNode } from "./layout-node.ts";
import { allocateStackSizes, Stack, type StackChild, type StackOptions, visibleStackEntries } from "./stack.ts";

export class VStack extends Stack {
	protected readonly layoutType = "vstack" as const;

	constructor(children: StackChild[] = [], options: StackOptions = {}) {
		super(children, options);
	}

	override render(width: number): string[] {
		const viewport = { width: Math.max(1, width), height: Number.MAX_SAFE_INTEGER };
		const entries = visibleStackEntries(this.entries, viewport);
		const rendered = entries.map((entry) => entry.component.render(viewport.width));
		// With no viewport there is no space to divide, so a growing scroll view (basis 0) would get no line at all:
		// it takes its content height instead, which is what the ui.stop() repaint of the transcript needs.
		const sized = entries.map((entry) =>
			getLayoutNode(entry.component)?.type === "scroll" && entry.basis === 0 && (entry.grow ?? 0) > 0
				? { ...entry, basis: "auto" as const }
				: entry,
		);
		const sizes = allocateStackSizes(
			sized,
			rendered.map((lines) => lines.length),
			undefined,
			this.gap,
		);
		const lines: string[] = [];
		for (let index = 0; index < entries.length; index++) {
			if (index > 0) {
				for (let gap = 0; gap < this.gap; gap++) lines.push("");
			}
			const childLines = rendered[index]!.slice(0, sizes[index]);
			// A loop, not push(...childLines): spreading more than about 125k lines overflows the call stack.
			for (const line of childLines) lines.push(line);
			for (let padding = childLines.length; padding < sizes[index]!; padding++) lines.push("");
		}
		return lines;
	}
}

export type { StackChild, StackOptions } from "./stack.ts";
