// The handle the store's object hands admissions through `AccessHandles` (decision 84), so a reloaded store's index
// replaces the old one and nothing is module state: attaching to its World (`Gives` follows it with `self.follow`),
// the answer now, the computed lists' and keyed values' rows, the agents' pages, the views and the paths to presence.
// `attachToWorld` attaches through the live handle, waiting out a reload.

import {
	type Context,
	defineRegistry,
	type FollowAttachment,
	type FollowObserver,
	type NativeWatchable,
	type OrderedValueObserver,
	type Static,
	until,
} from "@earendil-works/p4/v1";
import type { Answer } from "../contract.server.ts";
import type { Caller } from "../contract.ts";
import type { ArchivedSource } from "../lists/archived-lists.ts";
import type { ArchivedRow } from "../lists/lists.ts";
import type { AgentsSource, PickCursor, Picked } from "../people/picker/picker.ts";
import type { LineInfo } from "../workspaces/line-infos.ts";
import type { PathAsker } from "../world/paths/presence-paths.ts";
import type { ComputedSource, KeyedSource } from "../world/views/list-rows.ts";
import type { ViewHold } from "../world/views/open/view-hold.ts";
import type { Ref } from "../world/views/world-view.ts";
import type { Attachment, ChildrenSource, DescendantsSource, GroupAttachment, ViewSource } from "../world/world.ts";
import type { Asker } from "./callers.ts";

/**
 * What the store's object hands admissions: attaching to its index (`Gives` follows it with `self.follow`; `undefined`
 * once the store object ended), the answer now, and whether it is still the store's. Through this registry, not a
 * reference to the store: an admission holds no reference of its own (a reference per holder cost kilobytes).
 */
export type AccessHandle = {
	readonly open: boolean;
	attach(
		workspace: string,
		asker: Asker,
		observer: FollowObserver<unknown>,
		context: Context,
	): Promise<Attachment | undefined>;
	/** The answer `caller` gets for `thing` in `workspace` now (`undefined`: nothing, or the store ended). Not live. */
	answer(
		workspace: string,
		thing: string,
		caller: Caller,
		context: Context,
	): Promise<Static<typeof Answer> | undefined>;
	/**
	 * Attaches to a computed list's rows (`source`: which list, where, for whom; the list objects' sources follow it),
	 * its rows in the list's order; `undefined` once ended.
	 */
	rows(
		source: ComputedSource,
		observer: FollowObserver<unknown>,
		context: Context,
	): Promise<FollowAttachment<readonly unknown[]> | undefined>;
	/**
	 * A page of the agents a picker offers, read now (`source`: where, for whom, what was searched): at most `count` of
	 * the agents' walk from `after`, with where it stopped; `undefined` once ended.
	 */
	agents(
		source: AgentsSource,
		after: PickCursor | undefined,
		count: number,
		context: Context,
	): Promise<Picked | undefined>;
	/**
	 * Attaches to a keyed value for a caller (`source`: where one target sits, `Locate`; a Who may table's head), live;
	 * `undefined` once ended.
	 */
	value(
		source: KeyedSource,
		observer: FollowObserver<unknown>,
		context: Context,
	): Promise<FollowAttachment<unknown> | undefined>;
	/**
	 * Attaches one screen to the Selection `source` names (its source object follows it, `selection-list.ts`): the
	 * view's rows (cached records, projected by the hold's `project`), re-pointed by `point`; `undefined` once ended.
	 */
	view(source: ViewSource, observer: OrderedValueObserver<Ref>, context: Context): Promise<ViewHold | undefined>;
	/**
	 * Attaches a `Workspace` hold to the children `source` names (`Workspace.children`): the World view the World
	 * builds for it, its rows the workspaces' cached lines (projected by the hold's `projectChild`); `undefined` once
	 * ended.
	 */
	children(
		source: ChildrenSource,
		observer: OrderedValueObserver<Ref>,
		context: Context,
	): Promise<ViewHold | undefined>;
	/**
	 * Attaches a descendants list (`DescendantsList`) to the workspaces of some kinds below `source`'s workspace its
	 * person is present in: the World view the World builds for it, its rows the workspaces' cached lines; `undefined`
	 * once ended.
	 */
	descendants(
		source: DescendantsSource,
		observer: OrderedValueObserver<Ref>,
		context: Context,
	): Promise<ViewHold | undefined>;
	/**
	 * Attaches to whether `workspace` is on a path to where `asker` is present (`Workspace`'s inert admission);
	 * `undefined` once ended.
	 */
	onPath(
		workspace: string,
		asker: PathAsker,
		observer: FollowObserver<unknown>,
		context: Context,
	): Promise<FollowAttachment<boolean> | undefined>;
	/** Nycode's id: fixed for the store's life (`Workspace { workspace: "" }` holds Nycode). */
	nycode(): string;
	/** Attaches to `workspace`'s line as `Workspace.info` shows it (`null`: none); `undefined` once ended. */
	line(
		workspace: string,
		observer: FollowObserver<unknown>,
		context: Context,
	): Promise<FollowAttachment<LineInfo | null> | undefined>;
	/** Attaches to an archived fold (`ArchivedList`), read from the store, its rows by name; `undefined` once ended. */
	archived(
		source: ArchivedSource,
		observer: FollowObserver<unknown>,
		context: Context,
	): Promise<FollowAttachment<readonly ArchivedRow[]> | undefined>;
	/** Attaches to what `caller` may do with `group` (`GroupAccess` follows it); `undefined` once ended. */
	group(
		group: string,
		caller: Caller,
		observer: FollowObserver<unknown>,
		context: Context,
	): Promise<GroupAttachment | undefined>;
};

/**
 * How admissions reach the index: the store's object contributes its handle while it lives (decision 84), so a
 * reloaded store's index replaces the old one and nothing is module state. Composed: the things plugin's one
 * contribution.
 */
export const AccessHandles = defineRegistry<AccessHandle, AccessHandle | undefined>("things.access", { version: 1 });

/**
 * Attaches to the World through the store's handle in `handles` (`self.registry(AccessHandles)`) with `attach`: waits
 * for an open handle (loading meanwhile, so admissions keep their decisions) and, when the handle it found ended
 * before it attached (a reload: the store's next object contributes its handle after this one's next attempt may
 * start), for the next one; never attaches to a World that ended. The caller's object retries on `handles`
 * (`self.retryOn`), so a store object that ends ends the attachment and this attaches again.
 */
export async function attachToWorld<A>(
	handles: NativeWatchable<AccessHandle | undefined>,
	attach: (handle: AccessHandle) => Promise<A | undefined>,
	context: Context,
): Promise<A> {
	for (;;) {
		const handle = await until(handles, (found) => found?.open === true, context);
		const attached = await attach(handle!);
		if (attached !== undefined) return attached;
	}
}
