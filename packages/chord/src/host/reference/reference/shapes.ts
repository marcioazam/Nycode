// The types of what `get` and `hold` return (§7): a reference's members by contract kind, and what every reference has
// besides them.

import type { Contract, Implementation } from "../../../contracts/index.ts";
import type { CurrentVariants, ShapeOf, VariantImplementation } from "../../../contracts/internal.ts";
import type { NativeWatchable } from "../../../watch.ts";
import type { RefState } from "../ref-state.ts";

/**
 * A reference: a local contract's members, or for a remote contract the members of the variant its object chose,
 * narrowed by `variant`; and its state, `retry()` and `release()`. Every use after release throws.
 */
export type Reference<C extends Contract> = ShapeOf<C>["kind"] extends "local"
	? Implementation<C> & Lifecycle
	: InVariants<C, never>;

/** What `host.hold` returns: a reference whose `variant` is `undefined` until its first binding. */
export type Held<C extends Contract> = ShapeOf<C>["kind"] extends "local"
	? Implementation<C> & Lifecycle
	: InVariants<C, undefined>;

/** A remote reference narrowed to some of its variants. */
export type RefIn<C extends Contract, V extends string> = Extract<Reference<C>, { readonly variant: V }>;

/** One member of a remote reference's union per variant; `Unbound` is what `variant` may also be. */
type InVariants<C extends Contract, Unbound> = {
	[V in keyof CurrentVariants<C>]: { readonly variant: V | Unbound } & VariantImplementation<CurrentVariants<C>[V]> &
		Lifecycle;
}[keyof CurrentVariants<C>];

/** What every reference has besides its members. */
type Lifecycle = {
	/** The reference's state: loading, live, failed or released; watches get every change. */
	readonly state: NativeWatchable<RefState>;
	/**
	 * Asks a failed object for an attempt now (the backoff skipped, a broken one renewed); an object parked on failed
	 * dependencies passes it on to them, once; otherwise nothing.
	 */
	retry(): void;
	release(): void;
};
