import { Menu } from "@earendil-works/elanor-react";
import { CloseIcon, MoreHorizIcon } from "@nycode/p3/v1/web";
import {
	Fragment,
	type KeyboardEvent,
	type PointerEvent,
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { IconButton } from "../icon-button/icon-button.tsx";
import { ALL, domId, LEAST, STEP, useGrid } from "./grid-context.ts";
import {
	activate,
	close,
	focus,
	focusedGroup,
	groupOf,
	move,
	resize,
	type ViewGridGroup,
	type ViewGridNode,
	type ViewGridSplit,
	viewsOf,
} from "./layout.ts";
import { swipeViews } from "./swipe.ts";
import styles from "./view-grid.module.css";

function Node({ node }: { node: ViewGridNode }) {
	return node.kind === "group" ? <Group group={node} /> : <Split split={node} />;
}

function Split({ split }: { split: ViewGridSplit }) {
	const element = useRef<HTMLDivElement>(null);
	return (
		<div ref={element} className={styles.split} data-direction={split.direction}>
			{split.children.map((child, index) => (
				<Fragment key={child.id}>
					{index > 0 && <Sash split={split} index={index - 1} container={element} />}
					{/* Shares as large numbers: flex-grow factors that add up to less than 1 leave room empty, and they do
					    while a group comes or goes (one of them on its way from or to 0). */}
					<div className={styles.pane} data-pane={child.id} style={{ flexGrow: (split.sizes[index] ?? 1) * 1000 }}>
						<Node node={child} />
					</div>
				</Fragment>
			))}
		</div>
	);
}

/**
 * The arrangement's top: always drawn as a split (of one group, when there is only one), so the group that is there
 * stays the same element when a group comes beside it or goes: its views are not drawn anew.
 */
export function Top({ node }: { node: ViewGridNode }) {
	const split: ViewGridSplit =
		node.kind === "split" ? node : { kind: "split", id: "top", direction: "row", children: [node], sizes: [1] };
	return <Split split={split} />;
}

/** The line between two children of a split, dragged to share the room between them differently. */
function Sash({
	split,
	index,
	container,
}: {
	split: ViewGridSplit;
	index: number;
	container: RefObject<HTMLDivElement | null>;
}) {
	const { layout, change } = useGrid();
	const row = split.direction === "row";
	const latest = useRef({ layout, split });
	latest.current = { layout, split };
	const [moving, setMoving] = useState(false);
	/** The room of the whole split (px), and the least share a child keeps. */
	const room = (): { total: number; least: number } => {
		const rect = container.current?.getBoundingClientRect();
		const total = (row ? rect?.width : rect?.height) ?? 0;
		return { total, least: total > 0 ? Math.min(LEAST / total, 0.45) : 0.1 };
	};
	/** Moves the line by `delta` px from where the shares were (`sizes`). */
	const shift = (sizes: readonly number[], delta: number): void => {
		const { total, least } = room();
		if (total <= 0) return;
		const a = sizes[index] ?? 0;
		const b = sizes[index + 1] ?? 0;
		const moved = Math.min(Math.max(a + delta / total, least), a + b - least);
		const next = [...sizes];
		next[index] = moved;
		next[index + 1] = a + b - moved;
		change(resize(latest.current.layout, split.id, next));
	};
	const press = (event: PointerEvent<HTMLDivElement>): void => {
		if (event.button !== 0) return;
		event.preventDefault();
		const target = event.currentTarget;
		target.setPointerCapture(event.pointerId);
		const start = row ? event.clientX : event.clientY;
		const sizes = [...split.sizes];
		let frame = 0;
		setMoving(true);
		const moved = (move: globalThis.PointerEvent): void => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => shift(sizes, (row ? move.clientX : move.clientY) - start));
		};
		const up = (): void => {
			cancelAnimationFrame(frame);
			setMoving(false);
			target.removeEventListener("pointermove", moved);
			target.removeEventListener("pointerup", up);
			target.removeEventListener("pointercancel", up);
		};
		target.addEventListener("pointermove", moved);
		target.addEventListener("pointerup", up);
		target.addEventListener("pointercancel", up);
	};
	const even = (): void => {
		const sizes = [...latest.current.split.sizes];
		const shared = ((sizes[index] ?? 0) + (sizes[index + 1] ?? 0)) / 2;
		sizes[index] = shared;
		sizes[index + 1] = shared;
		change(resize(latest.current.layout, split.id, sizes));
	};
	const key = (event: KeyboardEvent<HTMLDivElement>): void => {
		const back = row ? "ArrowLeft" : "ArrowUp";
		const forth = row ? "ArrowRight" : "ArrowDown";
		if (event.key === back || event.key === forth) {
			event.preventDefault();
			shift(latest.current.split.sizes, event.key === forth ? STEP : -STEP);
		} else if (event.key === "Enter") {
			event.preventDefault();
			even();
		}
	};
	const share = Math.round(
		((split.sizes[index] ?? 0) / ((split.sizes[index] ?? 0) + (split.sizes[index + 1] ?? 1))) * 100,
	);
	return (
		// biome-ignore lint/a11y/useSemanticElements: a separator that is moved is a focusable `role="separator"`.
		<div
			className={styles.sash}
			data-direction={split.direction}
			data-moving={moving || undefined}
			role="separator"
			tabIndex={0}
			aria-orientation={row ? "vertical" : "horizontal"}
			aria-valuenow={share}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-label="Resize"
			onPointerDown={press}
			onDoubleClick={even}
			onKeyDown={key}
		/>
	);
}

/** A group of the arrangement: its tabs and the view that shows. */
function Group({ group }: { group: ViewGridGroup }) {
	const { layout, change, drag } = useGrid();
	const focused = focusedGroup(layout)?.id === group.id;
	const target = drag?.target;
	const over = target?.kind === "group" && target.group === group.id ? target : undefined;
	return (
		<section
			className={styles.group}
			data-focused={focused || undefined}
			onPointerDownCapture={() => {
				if (!focused) change(focus(layout, group.id));
			}}
		>
			<Tabs group={group.id} views={group.views} active={group.active} />
			<div className={styles.panel} data-view-panel={group.id}>
				{group.views.map((id) => (
					<Panel key={id} id={id} shown={id === group.active} />
				))}
				<div className={styles.overlay} data-shown={over ? "" : undefined} data-side={over?.side ?? "all"} />
			</div>
		</section>
	);
}

/** Every view in one row of tabs, the one in use showing (`oneAtATime`). */
export function OneAtATime() {
	const { layout, change, back } = useGrid();
	const views = viewsOf(layout);
	const active = focusedGroup(layout)?.active;
	const panel = useRef<HTMLDivElement>(null);
	const latest = useRef({ layout, views, active, change, back });
	latest.current = { layout, views, active, change, back };
	const swipe = useRef<ReturnType<typeof swipeViews>>(undefined);
	const steer = useRef<TabSteer>(null);
	// A finger swiping sideways goes to the view beside, and from the first one back (`back`).
	useEffect(() => {
		const container = panel.current;
		if (!container) return;
		const at = (offset: number): HTMLElement | undefined => {
			const { views: all, active: shown } = latest.current;
			const id = all[all.indexOf(shown ?? "") + offset];
			return id === undefined || shown === undefined
				? undefined
				: (container.querySelector<HTMLElement>(`:scope > [data-view-id="${CSS.escape(id)}"]`) ?? undefined);
		};
		swipe.current = swipeViews({
			container,
			current: () => at(0),
			previous: () => at(-1),
			next: () => at(1),
			go: (direction) => {
				const { layout: now, views: all, active: shown, change: apply } = latest.current;
				const id = all[all.indexOf(shown ?? "") + direction];
				if (id !== undefined) apply(activate(now, id));
			},
			get back() {
				return latest.current.back;
			},
			// The page's main area (the screen the grid is in) goes back as a whole.
			screen: () => container.closest("main") ?? undefined,
			progress: (share, animate) => {
				const { views: all, active: shown } = latest.current;
				const at = all.indexOf(shown ?? "");
				steer.current?.(share === 0 || at < 0 ? undefined : at + share, animate);
			},
		});
		return () => swipe.current?.stop();
	}, []);
	return (
		<section className={styles.group} data-focused="">
			<Tabs group={ALL} views={views} active={active} steer={steer} />
			<div ref={panel} className={styles.panel}>
				{views.map((id) => (
					<Panel key={id} id={id} shown={id === active} />
				))}
			</div>
		</section>
	);
}

function Panel({ id, shown }: { id: string; shown: boolean }) {
	const { view, ids } = useGrid();
	const described = view(id);
	if (!described) return null;
	return (
		<div
			id={domId(ids, "panel", id)}
			className={styles.view}
			role="tabpanel"
			aria-labelledby={domId(ids, "tab", id)}
			data-view-id={id}
			data-shown={shown || undefined}
			inert={!shown}
		>
			{described.content}
		</div>
	);
}

/** A group's row of tabs, with the group's menu at its end. */
/**
 * Moves a tab row's mark of the tab in use (`Tabs`' `steer`): to a place between two tabs while a swipe is under
 * way (`position`, in tabs from the first: 1.4 is four tenths of the way from the second tab to the third), or back
 * to the tab in use (`undefined`).
 */
type TabSteer = (position: number | undefined, animate: boolean) => void;

function Tabs({
	group,
	views,
	active,
	steer,
}: {
	group: string;
	views: readonly string[];
	active: string | undefined;
	steer?: RefObject<TabSteer | null> | undefined;
}) {
	const { layout, change, view, drag, startDrag, dragged, ids } = useGrid();
	const strip = useRef<HTMLDivElement>(null);
	const mark = useRef<HTMLSpanElement>(null);
	/**
	 * The mark of the tab in use: one shape behind the tabs, which goes from tab to tab (and with a swipe, along with
	 * the finger) instead of each tab having it. `position` as in `TabSteer`; the tab in use by default.
	 */
	const place = useCallback((position: number | undefined, animate: boolean): void => {
		const row = strip.current;
		const shape = mark.current;
		if (!row || !shape) return;
		const tabs = [...row.querySelectorAll<HTMLElement>(":scope > [data-view-tab]")];
		const at = position ?? tabs.findIndex((tab) => tab.hasAttribute("data-selected"));
		if (at < 0 || tabs.length === 0) {
			shape.hidden = true;
			return;
		}
		const clamped = Math.min(Math.max(at, 0), tabs.length - 1);
		const from = tabs[Math.floor(clamped)];
		const to = tabs[Math.ceil(clamped)] ?? from;
		if (!from || !to) return;
		const share = clamped - Math.floor(clamped);
		const left = from.offsetLeft + (to.offsetLeft - from.offsetLeft) * share;
		const width = from.offsetWidth + (to.offsetWidth - from.offsetWidth) * share;
		shape.hidden = false;
		// Animated only once it has a place: it does not slide in from the row's start when the row is drawn.
		shape.style.transition = animate && shape.dataset.placed !== undefined ? "" : "none";
		shape.style.transform = `translateX(${left}px)`;
		shape.style.inlineSize = `${width}px`;
		shape.dataset.placed = "";
	}, []);
	if (steer) steer.current = place;
	// After every drawing (a tab in use, tabs added, moved or closed): the mark goes to the tab in use.
	useLayoutEffect(() => {
		place(undefined, true);
	});
	// The tabs' widths change with the row (a font arriving, the window): the mark follows at once. Only a change of
	// size: a new observer reports every element once, which is none.
	const sizes = useRef("");
	useEffect(() => {
		const row = strip.current;
		if (!row) return;
		const tabs = (): HTMLElement[] => [...row.querySelectorAll<HTMLElement>(":scope > [data-view-tab]")];
		const measure = (): string =>
			tabs()
				.map((tab) => `${tab.offsetLeft}:${tab.offsetWidth}`)
				.join(" ");
		sizes.current = measure();
		const observer = new ResizeObserver(() => {
			const now = measure();
			if (now === sizes.current) return;
			sizes.current = now;
			place(undefined, false);
		});
		observer.observe(row);
		for (const tab of tabs()) observer.observe(tab);
		return () => observer.disconnect();
	});
	const bar = drag?.target?.kind === "tabs" && drag.target.group === group ? drag.target.bar : undefined;
	const known = views.filter((id) => view(id) !== undefined);
	// The tab in use is in view.
	useEffect(() => {
		if (active === undefined) return;
		strip.current
			?.querySelector<HTMLElement>(`[data-view-tab="${CSS.escape(active)}"]`)
			?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [active]);
	const show = (id: string): void => change(activate(layout, id));
	const shut = (id: string): void => {
		if (view(id)?.closable !== false) change(close(layout, id));
	};
	const key = (event: KeyboardEvent<HTMLDivElement>): void => {
		const current = known.indexOf((event.target as HTMLElement).dataset.viewKey ?? "");
		if (current < 0) return;
		let next: number | undefined;
		if (event.key === "ArrowRight") next = (current + 1) % known.length;
		else if (event.key === "ArrowLeft") next = (current - 1 + known.length) % known.length;
		else if (event.key === "Home") next = 0;
		else if (event.key === "End") next = known.length - 1;
		else if (event.key === "Delete" || event.key === "Backspace") {
			event.preventDefault();
			const id = known[current];
			if (id !== undefined) shut(id);
			return;
		}
		if (next === undefined) return;
		event.preventDefault();
		const id = known[next];
		if (id === undefined) return;
		show(id);
		strip.current?.querySelector<HTMLElement>(`[data-view-key="${CSS.escape(id)}"]`)?.focus();
	};
	const canSplit = group !== ALL && views.length > 1 && active !== undefined;
	return (
		<div className={styles.header}>
			<div
				ref={strip}
				className={styles.strip}
				role="tablist"
				aria-label="Views"
				data-view-strip={group}
				onKeyDown={key}
			>
				<span ref={mark} className={styles.mark} aria-hidden="true" hidden />
				{known.map((id) => {
					const described = view(id);
					if (!described) return null;
					const selected = id === active;
					const from = group === ALL ? (groupOf(layout, id)?.id ?? ALL) : group;
					return (
						<div
							key={id}
							className={styles.tab}
							data-view-tab={id}
							data-selected={selected || undefined}
							data-dragging={drag?.view === id || undefined}
							onPointerDown={(event) => startDrag(event, id, from)}
							onAuxClick={(event) => {
								if (event.button === 1) shut(id);
							}}
						>
							<button
								type="button"
								id={domId(ids, "tab", id)}
								className={styles.tabButton}
								role="tab"
								aria-selected={selected}
								aria-controls={domId(ids, "panel", id)}
								tabIndex={selected ? 0 : -1}
								data-view-key={id}
								onClick={() => {
									if (!dragged()) show(id);
								}}
							>
								{described.icon}
								<span className={styles.title}>{described.title}</span>
							</button>
							{described.closable !== false && (
								<button
									type="button"
									className={styles.close}
									tabIndex={-1}
									aria-label={`Close ${described.title}`}
									onPointerDown={(event) => event.stopPropagation()}
									onClick={() => shut(id)}
								>
									<CloseIcon />
								</button>
							)}
						</div>
					);
				})}
				{bar !== undefined && <span className={styles.bar} style={{ insetInlineStart: bar }} aria-hidden="true" />}
			</div>
			{group !== ALL && (
				<Menu.Root>
					<Menu.Trigger
						render={
							<IconButton aria-label="View actions" className={styles.menu}>
								<MoreHorizIcon />
							</IconButton>
						}
					/>
					<Menu.Portal>
						<Menu.Positioner align="end">
							<Menu.Popup>
								<Menu.Item
									disabled={!canSplit}
									onClick={() => active && change(move(layout, active, { group, side: "right" }))}
								>
									Move to the right
								</Menu.Item>
								<Menu.Item
									disabled={!canSplit}
									onClick={() => active && change(move(layout, active, { group, side: "bottom" }))}
								>
									Move down
								</Menu.Item>
								<Menu.Item
									disabled={active === undefined || view(active)?.closable === false}
									onClick={() => active && shut(active)}
								>
									Close
								</Menu.Item>
							</Menu.Popup>
						</Menu.Positioner>
					</Menu.Portal>
				</Menu.Root>
			)}
		</div>
	);
}
