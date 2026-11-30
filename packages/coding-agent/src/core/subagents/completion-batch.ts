// Background completions that land close together reach the parent as one message (experimental.subagentV2): four
// lanes finishing within a second wake the parent once, not four times. A completion waits up to `windowMs` for
// siblings; each new one restarts the wait, bounded by `maxWaitMs` from the first.

export const GROUP_WINDOW_MS = 1500;
export const GROUP_MAX_WAIT_MS = 10_000;

export interface CompletionBatch {
	push(text: string): void;
	/** Delivers what is pending now (session end). */
	flush(): void;
}

/** A batch that hands `deliver` the joined texts once the window closes. */
export function createCompletionBatch(
	deliver: (text: string) => void,
	windowMs = GROUP_WINDOW_MS,
	maxWaitMs = GROUP_MAX_WAIT_MS,
): CompletionBatch {
	let pending: string[] = [];
	let timer: ReturnType<typeof setTimeout> | undefined;
	let firstAt = 0;
	const flush = () => {
		clearTimeout(timer);
		timer = undefined;
		if (pending.length === 0) return;
		const texts = pending;
		pending = [];
		deliver(
			texts.length === 1
				? (texts[0] as string)
				: `${texts.length} background runs finished:\n\n${texts.join("\n\n")}`,
		);
	};
	return {
		push(text) {
			if (pending.length === 0) firstAt = Date.now();
			pending.push(text);
			clearTimeout(timer);
			const wait = Math.max(0, Math.min(windowMs, firstAt + maxWaitMs - Date.now()));
			timer = setTimeout(flush, wait);
		},
		flush,
	};
}
