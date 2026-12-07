import type { Layout } from "./layout.ts";

/** The scroll area is at rest this long (ms) after its last scroll event. */
export const IDLE = 150;
/** Scrolling this long (ms) after a turn of the wheel or a key is the reader's: the browser may animate it. */
export const WHEEL_INTENT = 250;
export const KEY_INTENT = 500;
export const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
/** Within this distance (px) of the end, the list is at its end. */
export const END_SLACK = 2;
/** `onStartReached` is asked again this long (ms) after an ask that brought nothing. */
export const ASK_AGAIN = 2000;
/**
 * The empty space (px) kept before the first row while there are rows to load before it: where they go when they
 * arrive. A few screens of hard scrolling, which is as far as one flick carries; it is topped up whenever the
 * scrolling pauses.
 */
export const RUNWAY = 30_000;
/**
 * Following the end, the list goes after it as a critically damped spring, timed by Elanor's scroll token
 * (`movement.scroll`, 300ms): its angular frequency (per ms) is this much over the token's duration, which takes it
 * about 92% of the way in that time. From rest it starts gently, and it settles softly without going past the end; an
 * end that moves on meanwhile (an answer streaming in) it follows without stopping. What arrives at the end comes up
 * from under the scroll area's lower edge instead of being there at once.
 */
export const FOLLOW = 4.2;
/**
 * A row added at the end (a message sent) comes in more smoothly: the spring goes after a point that itself goes after
 * the end, at this many times the spring's frequency, and the spring's own frequency is `ADDED_FOLLOW` times the
 * plain one; so it starts more gently still and is halfway in half the token's duration, most of the way in about
 * all of it.
 */
export const ADDED = 9 / 7;
export const ADDED_FOLLOW = 8 / 7;
/** Elanor's tokens for what VirtualList moves (see `FOLLOW`, `SLIDE`, `RELEASE`). */
export const SCROLL = "--semantic-transition-movement-scroll";
export const FADE_IN = "--semantic-transition-fade-content";
export const FOLD = "--semantic-transition-movement-disclosure";
/**
 * A list goes to its end at once, without that glide, until its first rows have been there this long (ms): while a
 * conversation opens, its rows are measured and its end moves, which is not something arriving.
 */
export const SETTLE = 400;
/** A row added at the end glides in for this long (ms) after it came: its own measuring and drawing. */
export const APPENDED = 1000;
/** The list's children before its first drawn row: the two spaces. */
export const FIRST_ROW = 2;

export interface Range {
	/** The first row drawn, and the one after the last. */
	start: number;
	end: number;
}

/** What the list keeps between renders: where its rows are, and where the reader is among them. */
export interface Engine {
	readonly layout: Layout;
	range: Range;
	/** The keys the range was computed for. */
	rangeKeys: readonly string[];
	/**
	 * The row at the top of the scroll area, as last seen: its key and index, where it started then (`offset`), and
	 * how far below its start the scroll area's top edge was (`rel`). What must not move when rows above it change.
	 */
	anchor: { key: string | undefined; index: number; offset: number; rel: number };
	/** The scroll area's height. */
	height: number;
	/** At the end and staying there as the list grows. */
	following: boolean;
	/** The empty space before the first row (see `RUNWAY`). */
	runway: number;
	/** How far the rows are shifted by a margin instead of by the scroll position (see `compensate`). */
	deviation: number;
	/** When the reader last scrolled, and whether a finger is on the screen. */
	scrolledAt: number;
	touching: boolean;
	/**
	 * Until when scrolling is the reader's doing (after the wheel or a key, which the browser may animate), and
	 * whether it is what a finger's flick carries on to. Other scrolling is not: the list's own, and the browser
	 * moving the scroll position because the content or the scroll area changed size.
	 */
	readerUntil: number;
	coasting: boolean;
	/** The scroll position the list set itself: the scroll event it causes is not the reader's. */
	expected: number | undefined;
	/** When the first rows were shown: `SETTLE` later the list goes to its end by gliding, not at once. */
	started: number | undefined;
	/** The last row's key, and when a new one came at the end (a row added: the one thing that glides in). */
	lastKey: string | undefined;
	appendedAt: number;
	/**
	 * The glide to the end (see `FOLLOW`): its frame, where it is (finer than the scroll position) and how fast it goes
	 * (px per ms), its time, and
	 * whether the reader asked for it (`scrollToEnd({ glide: true })`), which it then is to its end.
	 */
	glide:
		| {
				frame: number;
				at: number;
				speed: number;
				time: number;
				asked: boolean;
				/** For a row added (`ADDED`): where the spring is drawn to, going after the end. */
				aim: number | undefined;
				/** The spring's angular frequency (per ms), from the scroll token (see `FOLLOW`). */
				rate: number;
		  }
		| undefined;
	/** The `resyncedAt` the list last drew. */
	resynced: number | undefined;
	/**
	 * The scroll area as the reader saw it before rows taken whole again were drawn (a copy of it, its scroll
	 * position, and where the list ended in it: below is only the scroll area's own space): what the slide (`SLIDE`)
	 * starts from.
	 */
	picture: { readonly copy: HTMLElement; readonly top: number; readonly end: number } | undefined;
	/** The slide running: its animations, and the copy of what was shown, laid over the scroll area meanwhile. */
	slide: { readonly animations: readonly Animation[]; readonly copy: HTMLElement } | undefined;
	/** What `onEndChange` was last told. */
	atEnd: boolean | undefined;
	idleTimer: ReturnType<typeof setTimeout> | undefined;
	/** The rows `onStartReached` was last asked for, and when. */
	askedFor: readonly string[] | undefined;
	askedAt: number;
	/** The room kept below the rows as last set (see `holdEnd`), and the scroll position as last known. */
	room: number;
	top: number;
	/**
	 * The end held (see `holdEnd`): the row that was last when the hold began (`key`), the height from its start to
	 * the list's end not to go below (`floor`), and, once the hold is over, the room it kept closing: from what
	 * `floor` was then (`from`, above the rows' height `base` then), since when, and the frame that goes on.
	 */
	hold:
		| {
				key: string;
				floor: number;
				release:
					| {
							from: number;
							base: number;
							at: number;
							frame: number;
							duration: number;
							ease: (progress: number) => number;
					  }
					| undefined;
		  }
		| undefined;
}

/** Whether the reader asked for less motion. */
export const reducedMotion = (): boolean =>
	typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The colour behind `element`: its own background's, or the nearest ancestor's that has one. */
export function backgroundOf(element: HTMLElement): string {
	for (let at: HTMLElement | null = element; at; at = at.parentElement) {
		const color = getComputedStyle(at).backgroundColor;
		if (color && color !== "transparent" && !/^rgba\(.*,\s*0\)$/.test(color)) return color;
	}
	return "Canvas";
}

/** Whether `target` is in an element inside `viewport` that scrolls vertically and has something to scroll. */
export function innerScroller(target: EventTarget | null, viewport: HTMLElement): boolean {
	for (let at = target instanceof Element ? target : null; at && at !== viewport; at = at.parentElement) {
		if (at.scrollHeight <= at.clientHeight) continue;
		const overflow = getComputedStyle(at).overflowY;
		if (overflow === "auto" || overflow === "scroll") return true;
	}
	return false;
}

/** The nearest ancestor that scrolls vertically; the page's own scroller when none does. */
export function scrollParent(element: HTMLElement): HTMLElement {
	for (let parent = element.parentElement; parent; parent = parent.parentElement) {
		const overflow = getComputedStyle(parent).overflowY;
		if (overflow === "auto" || overflow === "scroll") return parent;
	}
	return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

/** Takes the picture of the scroll area a resync slides from, when one is due (`SLIDE`). */
export function takePicture(list: HTMLElement, engine: Engine): void {
	if (engine.started === undefined || !engine.following || engine.touching || engine.slide) return;
	const viewport = scrollParent(list);
	const top = viewport.getBoundingClientRect().top;
	engine.picture = {
		copy: viewport.cloneNode(true) as HTMLElement,
		top: viewport.scrollTop,
		end: Math.min(Math.max(list.getBoundingClientRect().bottom - top, 0), viewport.clientHeight),
	};
}

/** Where the anchor row is now: by its key, or where it was when it is gone. */
export function rangeQueries(engine: Engine, keys: readonly string[]) {
	const { layout } = engine;
	const anchorIndex = (): number => {
		const { key, index } = engine.anchor;
		const found = key === undefined ? undefined : layout.indexOf(key);
		return found ?? Math.min(index, Math.max(keys.length - 1, 0));
	};
	/** The scroll area's top edge, from the list's start, as the rows are now. */
	const viewTop = (): number => {
		const height = engine.height || window.innerHeight;
		if (engine.following) return Math.max(0, layout.total - height);
		return layout.offset(anchorIndex()) + engine.anchor.rel;
	};
	/** The rows to draw: those in view and a good way beyond, kept until the view comes near their edge. */
	const wanted = (): Range => {
		const count = keys.length;
		const height = engine.height || window.innerHeight;
		const top = viewTop();
		const beyond = Math.max(height, 400) * 1.5;
		const { range } = engine;
		if (
			engine.rangeKeys === keys &&
			range.end <= count &&
			(range.start === 0 || layout.offset(range.start) <= top - beyond / 2) &&
			(range.end === count || layout.offset(range.end) >= top + height + beyond / 2)
		)
			return range;
		return {
			start: layout.at(Math.max(0, top - beyond)),
			end: count ? Math.min(count, layout.at(top + height + beyond) + 1) : 0,
		};
	};
	return { anchorIndex, viewTop, wanted };
}
