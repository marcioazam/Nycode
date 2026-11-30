// A wall-time ceiling for LSP work inside a hook (experimental.lspV2): a cold server must not hold an edit's tool result
// for its whole startup. What arrives after the ceiling is queued once per file and delivered with the next result.

/** Milliseconds each hook may wait for LSP work. */
export const LSP_HOOK_WALL_BUDGET_MS = { tool_result_edit: 4000, turn_end: 2000, session_shutdown: 500 } as const;

/** The work's value when it finished inside `budgetMs`, else `late` (the work keeps running). */
export async function withWallBudget<T>(
	work: Promise<T>,
	budgetMs: number,
): Promise<{ kind: "done"; value: T } | { kind: "late" }> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<{ kind: "late" }>((resolve) => {
		timer = setTimeout(() => resolve({ kind: "late" }), budgetMs);
		timer.unref?.();
	});
	try {
		return await Promise.race([work.then((value) => ({ kind: "done" as const, value })), late]);
	} finally {
		clearTimeout(timer);
	}
}

/** Late results by key (the file): a newer result for the same file replaces the older; draining empties the queue. */
export class LateAdvisoryQueue {
	private readonly items = new Map<string, string>();

	add(key: string, text: string): void {
		if (text.trim()) this.items.set(key, text);
	}

	/** Every queued advisory as one text, or undefined when there is none. */
	drain(): string | undefined {
		if (this.items.size === 0) return undefined;
		const text = [...this.items.values()].join("\n\n");
		this.items.clear();
		return text;
	}
}
