import type { PointerEvent, ReactNode } from "react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { classes } from "../utils/class-names.ts";
import { haptic } from "../utils/haptics.ts";
import { tokenTime } from "../utils/motion.ts";
import { type DropTarget, targetAt } from "./drag.ts";
import { ALL, type Drag, GridContext, type GridContextValue, type ViewGridProps } from "./grid-context.ts";
import { OneAtATime, Top } from "./grid-panes.tsx";
import { groupOf, groupsOf, move, type ViewGridLayout, type ViewGridPlace, viewsOf } from "./layout.ts";
import styles from "./view-grid.module.css";

export type { ViewGridView } from "./grid-context.ts";

/** How a group comes or goes: Elanor's `movement.navigation`. */
const MOVE = "--semantic-transition-movement-navigation";

const reducedMotion = (): boolean =>
	typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Grows the pane of group `id` from nothing to its share (`in`), or shrinks it to nothing (`out`, then `done`). Its
 * content keeps the size it has at its full share meanwhile.
 */
function resizePane(root: HTMLElement, id: string, way: "in" | "out", done?: () => void): void {
	const pane = root.querySelector<HTMLElement>(`[data-pane="${CSS.escape(id)}"]`);
	const content = pane?.firstElementChild as HTMLElement | null | undefined;
	const row = pane?.parentElement?.dataset.direction !== "column";
	if (!pane || !content) {
		done?.();
		return;
	}
	const size = row ? pane.getBoundingClientRect().width : pane.getBoundingClientRect().height;
	const share = pane.style.flexGrow;
	const property = row ? "minInlineSize" : "minBlockSize";
	content.style[property] = `${size}px`;
	pane.style.transition = "none";
	pane.style.flexGrow = way === "in" ? "0" : share;
	pane.getBoundingClientRect();
	pane.style.transition = `flex-grow var(${MOVE})`;
	pane.style.flexGrow = way === "in" ? share : "0";
	window.setTimeout(
		() => {
			pane.style.transition = "";
			if (way === "in") content.style[property] = "";
			done?.();
		},
		tokenTime(`${MOVE}-duration`, pane),
	);
}

/** A mouse that moves this far (px) with its button down drags a tab. */
const SLOP = 4;
/** A finger held this long (ms) on a tab picks it up; moving it sooner scrolls the tabs. */
const HOLD = 350;
/** A finger that moves this far (px) before that scrolls instead. */
const HOLD_SLOP = 8;
/**
 * Dragged within this distance (px) of a tab row's end, the row scrolls that way, faster nearer the end (up to
 * `EDGE_SPEED` px a frame), so a tab can be taken to tabs out of view.
 */
const EDGE_ZONE = 40;
const EDGE_SPEED = 12;

/**
 * Views arranged in groups, side by side and one above the other, as a code editor's: each group shows one of its
 * views, with a tab for each. The reader drags a tab to another place among the tabs, onto another group's tabs or
 * content to move the view there, or near an edge of a group's content to put it in a new group on that side; a
 * line marks where it will go among tabs, a shaded area which part of the content it will take. A mouse drags at
 * once, a finger after holding the tab a moment (before that it scrolls the tabs). The lines between groups are
 * dragged to resize them (a double press evens the two out). Tabs and lines work with the keyboard too.
 *
 * The arrangement is the application's (`layout`, layout.ts's functions); the grid draws it and proposes changes.
 * Views keep their state while other tabs show (they stay mounted, unseen); one moved to another group is mounted
 * anew there.
 */
export function ViewGrid({
	ref,
	layout,
	onLayoutChange,
	view,
	oneAtATime = false,
	empty,
	onBack,
	className,
	"aria-label": label,
}: ViewGridProps) {
	const ids = useId();
	const [drag, setDrag] = useState<Drag>();
	const ghost = useRef<HTMLDivElement>(null);
	/** Where the copy of the dragged tab stands (its transform): drawn there from its first frame. */
	const ghostAt = useRef("");
	const dragging = useRef<Drag | undefined>(undefined);
	const wasDragged = useRef(false);
	const latest = useRef({ layout, onLayoutChange, oneAtATime });
	latest.current = { layout, onLayoutChange, oneAtATime };

	// Groups come and go smoothly: a new one grows from nothing into its room, and one that goes shrinks to nothing
	// first, the groups beside it taking its room as it does. Its content keeps its size meanwhile (cut at its
	// edges), so only the groups beside it are laid out anew.
	const element = useRef<HTMLElement | null>(null);
	const known = useRef<Set<string> | undefined>(undefined);
	useLayoutEffect(() => {
		const ids = new Set(groupsOf(layout).map((group) => group.id));
		const before = known.current;
		known.current = ids;
		const root = element.current;
		if (!before || !root || oneAtATime || reducedMotion()) return;
		for (const id of ids) if (!before.has(id)) resizePane(root, id, "in");
	}, [layout, oneAtATime]);
	const change = useCallback((next: ViewGridLayout): void => {
		const { layout: current, onLayoutChange: apply, oneAtATime: single } = latest.current;
		const root = element.current;
		const after = new Set(groupsOf(next).map((group) => group.id));
		const now = groupsOf(current).map((group) => group.id);
		const gone = now.filter((id) => !after.has(id));
		const added = [...after].some((id) => !now.includes(id));
		// Only a group going, with others staying: it shrinks away first. Anything else at once.
		if (!root || single || reducedMotion() || gone.length === 0 || added || after.size === 0) {
			apply(next);
			return;
		}
		let left = gone.length;
		for (const id of gone)
			resizePane(root, id, "out", () => {
				left -= 1;
				if (left === 0) apply(next);
			});
	}, []);
	/** Applies a drop of `view` on `target`. */
	const drop = useCallback(
		(view: string, target: DropTarget): void => {
			const { layout: current, oneAtATime: single } = latest.current;
			let place: ViewGridPlace | undefined;
			if (target.kind === "tabs" && target.group === ALL) {
				// One row of every view: the place is beside the view that will follow it, in that view's group.
				const all = viewsOf(current);
				const next = all[target.index];
				const previous = all[target.index - 1];
				const neighbour = next ?? previous;
				const group = neighbour === undefined ? undefined : groupOf(current, neighbour);
				if (group && neighbour !== undefined)
					place = { group: group.id, index: group.views.indexOf(neighbour) + (next === undefined ? 1 : 0) };
			} else if (target.kind === "tabs") place = { group: target.group, index: target.index };
			else if (!single) place = target.side ? { group: target.group, side: target.side } : { group: target.group };
			if (place) change(move(current, view, place));
		},
		[change],
	);

	/** Whether dropping `drag.view` on `target` changes anything; else it is not shown as a place. */
	const effective = useCallback((view: string, from: string, target: DropTarget | undefined) => {
		if (!target) return undefined;
		const { layout: current } = latest.current;
		const group = groupOf(current, view);
		if (target.kind === "group") {
			if (target.group === from && target.side === undefined) return undefined;
			if (target.group === from && group && group.views.length === 1) return undefined;
			return target;
		}
		const views = target.group === ALL ? viewsOf(current) : target.group === group?.id ? group.views : undefined;
		if (views) {
			const at = views.indexOf(view);
			if (target.index === at || target.index === at + 1) return undefined;
		}
		return target;
	}, []);

	const startDrag = useCallback(
		(event: PointerEvent<HTMLElement>, view: string, from: string) => {
			if (event.button !== 0 || dragging.current) return;
			const pointer = event.pointerId;
			const touch = event.pointerType === "touch";
			const start = { x: event.clientX, y: event.clientY };
			/** Where the pointer is now, and the row it began in (scrolled at its ends). */
			const at = { ...start };
			const row = (event.currentTarget as HTMLElement).closest<HTMLElement>("[data-view-strip]");
			let active = false;
			let holdTimer: ReturnType<typeof setTimeout> | undefined;
			let scrollFrame = 0;
			wasDragged.current = false;
			const place = (x: number, y: number): void => {
				// Beside a mouse pointer; under a finger, centred on it, as the tab lifted from the row (the tab row is at
				// the top of a phone's screen: above the finger there is no room).
				ghostAt.current = touch
					? `translate(${x}px, ${y}px) translate(-50%, -50%)`
					: `translate(${x + 12}px, ${y + 12}px)`;
				const element = ghost.current;
				if (element) element.style.transform = ghostAt.current;
			};
			const retarget = (): void => {
				const target = effective(view, from, targetAt(at.x, at.y, !latest.current.oneAtATime));
				const current = dragging.current;
				if (!current) return;
				if (JSON.stringify(current.target) === JSON.stringify(target)) return;
				const next = { ...current, target };
				dragging.current = next;
				setDrag(next);
			};
			// Near an end of the row it began in, the row scrolls that way, frame by frame, and where the tab would go
			// follows.
			const edgeScroll = (): void => {
				scrollFrame = 0;
				if (!active || !row) return;
				const rect = row.getBoundingClientRect();
				const inside = at.y >= rect.top - EDGE_ZONE && at.y <= rect.bottom + EDGE_ZONE;
				const before = at.x - rect.left;
				const after = rect.right - at.x;
				const speed = (depth: number): number => EDGE_SPEED * Math.min(1, Math.max(0, 1 - depth / EDGE_ZONE));
				const step = !inside ? 0 : before < EDGE_ZONE ? -speed(before) : after < EDGE_ZONE ? speed(after) : 0;
				const max = row.scrollWidth - row.clientWidth;
				if (step === 0 || (step < 0 && row.scrollLeft <= 0) || (step > 0 && row.scrollLeft >= max)) return;
				row.scrollLeft = Math.min(max, Math.max(0, row.scrollLeft + step));
				retarget();
				scrollFrame = requestAnimationFrame(edgeScroll);
			};
			const begin = (x: number, y: number): void => {
				active = true;
				wasDragged.current = true;
				// Where the copy is drawn first (it is not there yet), and no text selected by the hold.
				place(x, y);
				window.getSelection()?.removeAllRanges();
				const state: Drag = { view, from, target: undefined };
				dragging.current = state;
				setDrag(state);
				document.documentElement.dataset.viewDragging = "";
				if (touch) haptic("medium", 8);
			};
			const update = (x: number, y: number): void => {
				at.x = x;
				at.y = y;
				place(x, y);
				retarget();
				if (!scrollFrame) scrollFrame = requestAnimationFrame(edgeScroll);
			};
			const end = (commit: boolean): void => {
				clearTimeout(holdTimer);
				cancelAnimationFrame(scrollFrame);
				scrollFrame = 0;
				window.removeEventListener("pointermove", moved);
				window.removeEventListener("pointerup", released);
				window.removeEventListener("pointercancel", cancelled);
				window.removeEventListener("touchmove", touchMoved);
				window.removeEventListener("touchend", touchEnded);
				window.removeEventListener("touchcancel", touchCancelled);
				window.removeEventListener("contextmenu", noMenu, true);
				window.removeEventListener("keydown", key, true);
				delete document.documentElement.dataset.viewDragging;
				const state = dragging.current;
				dragging.current = undefined;
				setDrag(undefined);
				if (commit && active && state?.target) drop(state.view, state.target);
			};
			const moved = (move: globalThis.PointerEvent): void => {
				// A finger's drag goes by its touch events (below): a phone's browser may take its pointer events over.
				if (move.pointerId !== pointer || touch) return;
				const distance = Math.hypot(move.clientX - start.x, move.clientY - start.y);
				if (!active) {
					if (distance < SLOP) return;
					begin(move.clientX, move.clientY);
				}
				update(move.clientX, move.clientY);
			};
			const released = (up: globalThis.PointerEvent): void => {
				if (up.pointerId === pointer && !touch) end(true);
			};
			const cancelled = (up: globalThis.PointerEvent): void => {
				// A finger's pointer is cancelled when the browser takes the touch for scrolling: before the hold, that
				// is the row scrolling; after it, the touch events still say where the finger is.
				if (up.pointerId === pointer && (!touch || !active)) end(false);
			};
			/**
			 * A finger, by its touch events: iOS Safari stops the pointer's events (a pointer cancel) when it takes the
			 * touch for one of its own gestures, while the touch's events go on to its end, and a held finger's moves
			 * are cancelled (`hold` below), so nothing scrolls under the tab.
			 */
			const finger = (event: TouchEvent): Touch | undefined => event.touches[0] ?? event.changedTouches[0];
			const touchMoved = (move: TouchEvent): void => {
				const point = finger(move);
				if (!point) return;
				if (!active) {
					// Moved before the hold: the finger scrolls the tabs.
					if (Math.hypot(point.clientX - start.x, point.clientY - start.y) > HOLD_SLOP) end(false);
					return;
				}
				update(point.clientX, point.clientY);
			};
			const touchEnded = (up: TouchEvent): void => {
				if (up.touches.length === 0) end(true);
			};
			const touchCancelled = (): void => end(false);
			// A held finger opens no menu (Android's long press, a desktop's right button while dragging).
			const noMenu = (menu: Event): void => {
				if (active || touch) menu.preventDefault();
			};
			const key = (down: globalThis.KeyboardEvent): void => {
				if (down.key !== "Escape") return;
				down.preventDefault();
				down.stopPropagation();
				end(false);
			};
			window.addEventListener("pointermove", moved);
			window.addEventListener("pointerup", released);
			window.addEventListener("pointercancel", cancelled);
			window.addEventListener("contextmenu", noMenu, true);
			window.addEventListener("keydown", key, true);
			if (touch) {
				window.addEventListener("touchmove", touchMoved, { passive: true });
				window.addEventListener("touchend", touchEnded);
				window.addEventListener("touchcancel", touchCancelled);
				holdTimer = setTimeout(() => {
					begin(start.x, start.y);
					update(start.x, start.y);
				}, HOLD);
			}
		},
		[drop, effective],
	);

	// While a finger drags a tab, the page does not scroll under it. A listener that can say so has to be there before
	// the touch begins: it is always there, and lets everything through but a drag.
	useEffect(() => {
		const hold = (event: TouchEvent): void => {
			if (dragging.current && event.cancelable) event.preventDefault();
		};
		document.addEventListener("touchmove", hold, { passive: false });
		return () => document.removeEventListener("touchmove", hold);
	}, []);

	const value = useMemo<GridContextValue>(
		() => ({
			layout,
			change,
			view,
			drag,
			startDrag,
			dragged: () => {
				const was = wasDragged.current;
				wasDragged.current = false;
				return was;
			},
			ids,
			back: onBack,
		}),
		[layout, change, view, drag, startDrag, ids, onBack],
	);

	const dragged = drag ? view(drag.view) : undefined;
	let body: ReactNode;
	if (!layout.root) body = <div className={styles.empty}>{empty}</div>;
	else if (oneAtATime) body = <OneAtATime />;
	else body = <Top node={layout.root} />;
	return (
		<GridContext value={value}>
			<section
				ref={(node) => {
					element.current = node;
					if (typeof ref === "function") ref(node);
					else if (ref) ref.current = node;
				}}
				className={classes(styles.root, className)}
				aria-label={label}
			>
				{body}
			</section>
			{drag &&
				createPortal(
					<div ref={ghost} className={styles.ghost} style={{ transform: ghostAt.current }} aria-hidden="true">
						{dragged?.icon}
						<span className={styles.title}>{dragged?.title}</span>
					</div>,
					document.body,
				)}
		</GridContext>
	);
}
