// The transcript scroller's geometry: where the viewport is in the content (a gliding transcript counts as ending
// where its rows land, not where they are drawn), and the distances the scroll controller tunes in viewports.
// `scrollTop` counts from the top. A position past either end is the rubber band (iOS).

/** How far beyond the viewport rows are rendered, in viewports (at least `MIN_OVERSCAN` pixels). */
export const OVERSCAN = 1;
export const MIN_OVERSCAN = 400;
/**
 * Older history loads while the reader is within this many viewports of the loaded start, and keeps loading while
 * they stay there: a page usually arrives before a fast scroll reaches the top.
 */
export const PREFETCH = 3;
/** Within this many viewports of the list's start (beyond the overscan), the rows up to it are all rendered. */
export const EDGE = 2;

// `scrollTop` counts from the top. A position past either end is the rubber band (iOS).

/** Whether the browser keeps the reader's place when content above them changes (CSS scroll anchoring). */
export const NATIVE_ANCHORING = typeof CSS !== "undefined" && CSS.supports("overflow-anchor", "auto");

/** The transcripts gliding (`TranscriptScroll.#glide`), by scroller: their messages, drawn lower for a moment. */
export const gliding = new WeakMap<HTMLElement, HTMLElement>();

/**
 * Where the content ends. The browser counts a gliding transcript, drawn lower, as content below the end: scrolled
 * there, the transcript would jump down at the next layout as the glide ends (the browser clamps the scroll position).
 */
export function contentHeight(element: HTMLElement): number {
	const messages = gliding.get(element);
	if (!messages) return element.scrollHeight;
	const shift = new DOMMatrixReadOnly(getComputedStyle(messages).transform).m42;
	const bottom =
		messages.getBoundingClientRect().bottom -
		shift -
		element.getBoundingClientRect().top +
		element.scrollTop +
		Number.parseFloat(getComputedStyle(element).paddingBottom);
	return Math.max(element.clientHeight, Math.min(element.scrollHeight, Math.ceil(bottom)));
}

/** How far the viewport is from the bottom. */
export function fromEnd(element: HTMLElement): number {
	return contentHeight(element) - element.clientHeight - element.scrollTop;
}

/** How far the viewport is from the top. */
export function fromStart(element: HTMLElement): number {
	return element.scrollTop;
}

export function isBottom(element: HTMLElement): boolean {
	return fromEnd(element) < 2;
}

/**
 * Scrolls to the end unless already there. Every write counts, even one that changes nothing: WebKit stops a fling's
 * momentum on it, and a streaming answer resizes the transcript many times a second.
 */
export function toEnd(element: HTMLElement): void {
	if (fromEnd(element) >= 1) element.scrollTop = contentHeight(element) - element.clientHeight;
}
