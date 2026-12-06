// The compile-time rules of a kind implementing an interface (target §7, `kind.ts`): what it inherits typed, the
// inherited names it never reuses, the two tick rules in the types (a plain interface member stays plain; a kind adds
// nothing to an interface tick), and the interface step's edits and versions (`Kind.evolve`'s `implements`). Type
// only: nothing here exists at runtime.

import type { Contract, CurrentTicks, StringSchema } from "@earendil-works/p4/v1";
import type { EditorOf, Edits, GivenBy, VersionOfContract } from "./declaration.ts";
import type { ThingInterface } from "./interface/interface.ts";

/** The members of contract `C`'s current version. */
type MembersOf<C extends Contract> = NonNullable<EditorOf<C>["~members"]>;

/**
 * What a kind implementing interface `F` inherits, typed: the interface version's state (without `name`, which every
 * kind has), methods, events and ticks; nothing for a kind that implements none.
 */
export type Inherited<F> =
	F extends ThingInterface<infer IC>
		? {
				readonly state: Omit<MembersOf<IC>["state"], "name">;
				readonly methods: MembersOf<IC>["methods"];
				readonly events: NonNullable<MembersOf<IC>["events"]>;
				readonly ticks: CurrentTicks<IC>;
			}
		: {
				readonly state: Record<never, never>;
				readonly methods: Record<never, never>;
				readonly events: Record<never, never>;
				readonly ticks: Record<never, never>;
			};

/** The names interface `F` declares: its members and ticks, which a kind implementing it never reuses. */
export type InheritedNames<F> =
	| keyof Inherited<F>["state"]
	| keyof Inherited<F>["methods"]
	| keyof Inherited<F>["events"]
	| keyof Inherited<F>["ticks"];

/** The plain members of interface `F`: those no tick of it gives. */
export type PlainOf<F> = Exclude<
	keyof Inherited<F>["state"] | keyof Inherited<F>["methods"] | keyof Inherited<F>["events"],
	GivenBy<Inherited<F>["ticks"]>
>;

/** Interface `F`'s ticks as state members, so a kind's own ticks may give them and may not reuse their names. */
export type TicksAsMembers<F> = { readonly [K in keyof Inherited<F>["ticks"]]: StringSchema };

/** `X` with every name of `Names` refused (`never`): a kind's own member reusing an inherited name fails to compile. */
export type Unshared<X, Names> = { readonly [K in keyof X]: K extends Names ? never : X[K] };

/**
 * Kind ticks `T` checked against interface `F`'s plain members `P`: a tick naming one is refused (it would make the
 * member given, absent from every consumer's reference without that tick).
 */
export type PlainStaysPlain<T, P> = {
	readonly [K in keyof T]: T[K] extends { readonly gives: readonly (infer G)[] }
		? [G & P] extends [never]
			? unknown
			: PlainRefused
		: unknown;
};

/** What a kind tick giving a plain interface member lacks (see `PlainStaysPlain`). */
type PlainRefused = { readonly "~plain": "a plain interface member stays plain: no kind tick gives it" };

/**
 * What a kind's own edits `E` keep of interface `F`'s part: every inherited member and tick still there, and no edit
 * changing an inherited member (only `Kind.evolve`'s `implements` step changes them); else refused in the types.
 */
export type KeepsInterface<F, E extends Edits> = [F] extends [undefined]
	? unknown
	: [Extract<NonNullable<E["~changes"]>, readonly [InheritedNames<F>, string]>] extends [never]
		? [
				Exclude<
					keyof Inherited<F>["state"] | keyof Inherited<F>["methods"],
					keyof NonNullable<E["~members"]>["state"] | keyof NonNullable<E["~members"]>["methods"]
				>,
			] extends [never]
			? [Exclude<keyof Inherited<F>["events"], keyof NonNullable<NonNullable<E["~members"]>["events"]>>] extends [
					never,
				]
				? [Exclude<keyof Inherited<F>["ticks"], keyof NonNullable<E["~ticks"]>>] extends [never]
					? SameGives<Inherited<F>["ticks"], NonNullable<E["~ticks"]>>
					: InterfaceRefused
				: InterfaceRefused
			: InterfaceRefused
		: InterfaceRefused;

/**
 * Whether ticks `After` give what interface ticks `Inherited` give, each (a label-only `changeTick` leaves no trace in
 * Chord's types: refused at declaration only).
 */
type SameGives<Inherited, After> = {
	[K in keyof Inherited]: K extends keyof After
		? [GivesOf<Inherited[K]>] extends [GivesOf<After[K]>]
			? [GivesOf<After[K]>] extends [GivesOf<Inherited[K]>]
				? never
				: K
			: K
		: K;
}[keyof Inherited] extends never
	? unknown
	: InterfaceRefused;

/** What tick `T` gives. */
type GivesOf<T> = T extends { readonly gives: readonly (infer G)[] } ? G : never;

/** What a kind's own edit of its interface's part lacks (see `KeepsInterface`). */
type InterfaceRefused = {
	readonly "~interface": "a kind's own edits never touch its interface's part: its implements step changes it";
};

/** The version of interface `F`'s contract (see `VersionOfContract`). */
type VersionOf<F> = F extends ThingInterface<infer IC> ? VersionOfContract<IC> : never;

/** The changes of history `H`'s steps after version `V`. */
type ChangesAfter<H, V, Seen extends boolean = false> = H extends readonly [infer First, ...infer Rest]
	? Seen extends true
		? (First extends { readonly changes: infer C } ? C : never) | ChangesAfter<Rest, V, true>
		: ChangesAfter<Rest, V, First extends { readonly version: V } ? true : false>
	: never;

/** The changes interface contract `IC` made since interface `F`'s version: what a kind's implements step changes. */
export type InterfaceChanges<F, IC extends Contract> = ChangesAfter<NonNullable<IC["~shape"]>["history"], VersionOf<F>>;

/** The edits of a kind (contract `C`, interface `F`) stepping to interface contract `IC`: what its own edit starts from. */
export type StepEdits<C extends Contract, F, IC extends Contract> = {
	readonly "~members": {
		readonly state: Omit<MembersOf<C>["state"], keyof Inherited<F>["state"]> & Omit<MembersOf<IC>["state"], "name">;
		readonly methods: Omit<MembersOf<C>["methods"], keyof Inherited<F>["methods"]> & MembersOf<IC>["methods"];
		readonly events: Omit<NonNullable<MembersOf<C>["events"]>, keyof Inherited<F>["events"]> &
			NonNullable<MembersOf<IC>["events"]>;
	};
	readonly "~ticks": Omit<CurrentTicks<C>, keyof Inherited<F>["ticks"]> & CurrentTicks<IC>;
	readonly "~changes": InterfaceChanges<F, IC>;
};

/** Edits `E` with the interface step's changes `X` too: the version's changes as Chord records them. */
export type WithChanges<E extends Edits, X> = {
	readonly "~members"?: NonNullable<E["~members"]>;
	readonly "~ticks"?: NonNullable<E["~ticks"]>;
	readonly "~changes"?: NonNullable<E["~changes"]> | X;
};

/**
 * Interface contract `IC` as a later version of interface `F`: the same interface (its name), and a version after
 * `F`'s; else a property the call lacks.
 */
export type LaterOf<F, IC extends Contract> =
	F extends ThingInterface<infer FC>
		? IC["name"] extends FC["name"]
			? VersionOf<F> extends VersionOfContract<IC>
				? NotLater
				: VersionOf<F> extends VersionsOf<IC>
					? unknown
					: NotLater
			: NotLater
		: NotLater;

/** Every version of contract `C`'s history, as Chord's history writes them (texts). */
type VersionsOf<C extends Contract> = NonNullable<C["~shape"]>["history"][number] extends {
	readonly version: infer V;
}
	? V
	: never;

/** What an `implements` step to another interface or an earlier version lacks (see `LaterOf`). */
type NotLater = {
	readonly "~implements": "evolve replays its interface's steps: implements names a later version of the same interface";
};
