// One screen's attachment to a Selection's view (`Views.attach`, `world-views.ts`): what it sees the view as
// (`ViewFrame`: its viewer, scope and `since`), the view's key among the open views built once, and the spec of the
// registered Selection as the frame sees it. Its source's observer is told the view's changes as the owner's values
// (Chord's ordered source with `project`: each call applied at once); `point` re-points it, `detach` lets go.

import type { Context, OrderedValueObserver } from "@earendil-works/p4/v1";
import type { ChildRow } from "../../../lists/lists.ts";
import type { SelectionRow, ViewShape, ViewSpec } from "../../../lists/selections/selection-spec.ts";
import type { WorkspaceLine } from "../../caches.ts";
import type { Ref, View, ViewOp } from "../world-view.ts";
import type { Views } from "../world-views.ts";
import { viewerKey } from "./viewer-states.ts";

/** What one screen sees a registered Selection as: its viewer (the caller), scope and `since`. */
export type ViewFrame = { readonly viewer: ViewSpec["viewer"]; readonly under: string; readonly since: number };

/**
 * One screen's attachment to a Selection's view (`Views.attach`): its source's observer, told the view's changes as the
 * owner's values (Chord's ordered source with `project`: each call applied at once), what it sees the view as, and the
 * view it reads now (another after a re-point, `Views.point`): what its windows project through.
 */
export class ViewHold {
	readonly #views: Views;
	readonly observer: OrderedValueObserver<Ref>;
	frame: ViewFrame;
	/** Set by `Views.attach` before it is told anything. */
	view!: View;
	/** Its view's observer: each change one call of its source's observer. */
	readonly told: (op: ViewOp, rows: readonly Ref[]) => void;

	constructor(views: Views, observer: OrderedValueObserver<Ref>, frame: ViewFrame, context: Context) {
		this.#views = views;
		this.observer = observer;
		this.frame = frame;
		this.told = (op, rows) => observer.advance({ kind: "value", value: rows, ops: [op], retired: false }, context);
	}

	/** Re-points it to its screen's `since` now (`Views.point`). */
	point(since: number): void {
		this.#views.point(this, since);
	}

	/** Lets go of it (`Views.detach`): a property, since Chord's ordered source calls an attachment's `detach` unbound. */
	readonly detach = (): void => {
		this.#views.detach(this);
	};

	/** Its view's rows now, in its order: the cached records themselves. */
	get value(): readonly Ref[] {
		return this.view.rows;
	}

	/** The row a page shows for `ref`, as its view now projects it. */
	project(ref: Ref): SelectionRow {
		return this.view.project(ref);
	}

	/** The row a children list shows for `line` (`View.projectChild`). */
	projectChild(line: WorkspaceLine): ChildRow {
		return this.view.projectChild(line);
	}
}

/** A view's key among the open views: its registered name and what its screen sees it as, built once. */
export function viewKey(name: string, { viewer, under, since }: ViewFrame): string {
	return `${name}\n${under}\n${viewerKey(viewer)}\n${since}`;
}

/** The view spec of registered Selection `registered` as `frame` sees it (none registered: one selecting nothing). */
export function specOf(registered: ViewShape | undefined, { viewer, under, since }: ViewFrame): ViewSpec {
	return { ...(registered ?? NOTHING_REGISTERED), viewer, under, since };
}

/** What a view of a Selection no plugin registers is opened with: it selects nothing (and holds nothing). */
const NOTHING_REGISTERED: ViewShape = { of: { kind: "kinds", kinds: [] }, depth: "here", sort: [] };
