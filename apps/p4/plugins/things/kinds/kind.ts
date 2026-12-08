// Kinds of things (target §3): `defineThing` declares a kind once, as data. Its members and ticks are one Chord
// contract (`Kind.contract`, decision 172), made here with the things layer's params `{ workspace, thing }`, its host
// address and its admission, plus the `name` every reference has; the things layer keeps its own data beside it
// (`info`: whom each tick is for, the default ticks, who makes things of the kind, where they may be linked, how
// several combine, the make input, the plugin's one thing, the interface it implements and its chain of versions). A
// kind implementing an interface (target §7) has the interface's members and ticks merged into its declaration before
// its contract is made, under two tick rules (a plain interface member stays plain; a kind adds nothing to an interface
// tick) and with every inherited name reserved. A kind's next version is `Kind.evolve(editor, data?)`: Chord's `evolve`
// on the contract (its edits recorded, a kind's own refused where they touch its interface's part), with
// `data.implements` its interface's later steps replayed first, the things data carried and overridden. Declaration
// policy Chord can't know (audience over the closure, default ticks against `for`, labels required, reserved names:
// `declaration.ts`, shared with interfaces and workspace kinds; the interface rules: here) is checked in the types and
// at declaration. Data only: kinds' contract files import it, on every host.

import {
	type Contract,
	evolve,
	type MessageData,
	memberNames,
	obj,
	remote,
	type Schema,
	Server,
	type Static,
	str,
	type TickName,
	tickMapping,
	ticksOf,
} from "@earendil-works/p4/v1";
import { THING_PARAMS, ThingAdmission, type TickFor } from "../contract.ts";
import { checkNextSummary, type SummaryDeclaration } from "../lists/facts/summary.ts";
import {
	type ChordTicks,
	checkDefaults,
	checkName,
	checkTicks,
	chordTicks,
	type DefaultTicks,
	type EditorOf,
	type Edits,
	type Events,
	type KeepsAdmission,
	type KeepsName,
	type Methods,
	type NameState,
	type Next,
	type States,
} from "./declaration.ts";
import {
	changesOf,
	type EditOp,
	forwarding,
	historyOf,
	type InterfaceData,
	type InterfaceIdentity,
	interfaceNames,
	plainMembers,
	replay,
	type StepChanges,
	type ThingInterface,
} from "./interface/interface.ts";
import type {
	Inherited,
	InheritedNames,
	InterfaceChanges,
	KeepsInterface,
	LaterOf,
	PlainOf,
	PlainStaysPlain,
	StepEdits,
	TicksAsMembers,
	Unshared,
	WithChanges,
} from "./interface-rules.ts";

/**
 * A tick as a kind declares it: its label (required here, optional in Chord), whom it is for (`all` when left out),
 * and the members and ticks it gives (none: a tick that gives no member, granted by its own name).
 */
type TickDeclaration = {
	readonly label: MessageData;
	readonly for?: TickFor;
	readonly gives?: readonly string[];
};

/** Who makes things of a kind (decision 10): people and agents, people only, or only server code. */
export type Makers = "anyone" | "people" | "plugin";

/** In how many workspaces a thing of a kind may be linked. */
type Workspaces = "one" | "many";

/** How several things of a kind reaching one workspace combine (decision 75): all apply, or only the nearest. */
export type Stacking = "all" | "nearest";

/** A kind's one thing (target §3): made in Nycode when the kind registers, made again if deleted. */
type OneThingDeclaration<I = unknown> = {
	readonly name: string;
	readonly input: I;
};

/**
 * A kind's data as the things layer reads it from the kind its own plugin registered (`ThingKinds`): never from an
 * importer's copy. Ticks, labels and gives are the contract's (`ticksOf(contract)`); `for` is the things layer's.
 */
export type KindInfo = {
	readonly name: string;
	readonly contract: Contract;
	/** Whom each tick of the contract's current version is for. */
	readonly for: Readonly<Record<string, TickFor>>;
	readonly defaultTicks: DefaultTicks;
	readonly makers: Makers;
	readonly workspaces: Workspaces;
	readonly stacking: Stacking;
	/** The schema of what the make step hands over (an object; `obj({})` when nothing is asked). */
	readonly input: Schema;
	readonly one: OneThingDeclaration | undefined;
	/**
	 * The ids of its views, in order (the first is its default): what its `thingPage` registers, exactly (target §5).
	 * Page data, not versioned: every version keeps them.
	 */
	readonly views: readonly string[];
	/** The interface it implements at its current version (`undefined`: none, for its whole history). */
	readonly interface: ThingInterface | undefined;
	/** Its rows' summary (target §14; `undefined`: none). */
	readonly summary: SummaryDeclaration | undefined;
	/**
	 * Its versions from its first: each its real Chord contract handle (what a reference of that version holds) and the
	 * interface identity it implemented (none for a kind that implements none).
	 */
	readonly versions: readonly KindVersion[];
};

/**
 * One version of a kind: its contract handle, the interface version it implemented, and what it changed from the
 * version before (Chord's changes, `<member>:<side>`, its interface step's and its own edits'; none for its first).
 */
export type KindVersion = {
	readonly contract: Contract;
	readonly implements: InterfaceIdentity | undefined;
	readonly changes: StepChanges;
};

/**
 * The things layer's data a kind's next version may change (`Kind.evolve`'s `data`): `for` and the default ticks
 * typed by the next version's own tick names `T` (an interface's come with the interface, refused at declaration too),
 * a new make input `I` (its type the next kind's).
 */
type KindData<T extends string = string, I extends Schema = Schema> = {
	readonly for?: { readonly [K in T]?: TickFor };
	readonly defaultTicks?: DefaultTicks<T>;
	readonly makers?: Makers;
	readonly workspaces?: Workspaces;
	readonly stacking?: Stacking;
	readonly input?: I;
	readonly one?: OneThingDeclaration;
	/** A new summary: a higher version with `migrate` (`summary.ts`), or the one before. */
	readonly summary?: SummaryDeclaration;
};

/**
 * A kind: its name, its Chord contract `C`, its data, the interface `F` it implements (`undefined`: none, as
 * `defineThing` types a kind implementing none; the default `unknown` stands for any, as consumers take a kind), and
 * how to make its next version.
 */
export type ThingKind<C extends Contract = Contract, I = unknown, F = unknown, W extends ViewIds = ViewIds> = {
	/** What it is, beside an interface where a helper takes either (`thingHarness`). */
	readonly of: "thing";
	readonly name: string;
	readonly contract: C;
	readonly info: KindInfo;
	/** The input's type (type only: absent at runtime). */
	readonly "~input"?: I | undefined;
	/** The interface it implements (type only: `info.interface` at runtime). */
	readonly "~interface"?: F | undefined;
	/** Its view ids, in order (type only: `info.views` at runtime), which type its `thingPage` and `ThingPart`. */
	readonly "~views"?: W | undefined;
	/**
	 * The kind's next version: its contract `evolve(contract, edit)` (member and tick edits; `name` kept, its interface's
	 * part untouched), its things data carried over and overridden by `data` (typed by the next version's ticks; a new
	 * `input` is the next kind's input type), checked as a declaration is.
	 */
	evolve<E extends Edits, const In extends Schema = never>(
		edit: (editor: EditorOf<C>) => E & KeepsName<C, E> & KeepsInterface<F, E> & KeepsAdmission<E>,
		data?: KindData<Exclude<TickName<Next<C, E>>, keyof Inherited<F>["ticks"]>, In> & {
			readonly implements?: undefined;
		},
	): ThingKind<Next<C, E>, [In] extends [never] ? I : Static<In>, F, W>;
	/**
	 * The kind's next version implementing `implements`, a later version of its interface: the interface's steps
	 * applied to its contract first (Chord's own edits, as the interface recorded them), then the kind's own `edit`, in
	 * one version; the interface's ticks with their audiences and default ticks come with it.
	 */
	evolve<IC extends Contract, E extends Edits, const In extends Schema = never>(
		edit: (
			editor: EditorOf<Next<C, StepEdits<C, F, IC>>>,
		) => E & KeepsName<C, E> & KeepsInterface<ThingInterface<IC>, E> & KeepsAdmission<E>,
		data: KindData<Exclude<TickName<Next<C, E>>, keyof Inherited<ThingInterface<IC>>["ticks"]>, In> & {
			readonly implements: ThingInterface<IC> & LaterOf<F, IC>;
		},
	): ThingKind<
		Next<C, WithChanges<E, InterfaceChanges<F, IC>>>,
		[In] extends [never] ? I : Static<In>,
		ThingInterface<IC>,
		W
	>;
};

/** A kind's view ids, in order. */
export type ViewIds = readonly string[];

/**
 * A kind as the host helpers and the holding take it: its name, contract, data and input's type. Not `ThingKind`
 * itself: its `evolve` is typed by its own contract and interface, which `ThingKind<Contract>` can't stand for.
 */
export type AnyKind = Pick<ThingKind, "of" | "name" | "contract" | "info" | "~input" | "~views">;

/** The state a kind's contract has: its own, and `name`. */
type WithName<S extends States> = S & NameState;

/**
 * The checked ticks `remote` takes for a kind of these members (the types read `gives` exactly; a generic wrapper
 * passes them through a `const` type parameter typed as `remote`'s checked input).
 */
type RemoteInput<
	N extends string,
	V extends number,
	S extends States,
	M extends Methods,
	E extends Events,
	T extends ChordTicks,
> = Parameters<typeof remote<N, typeof THING_PARAMS, V, WithName<S>, M, E, T, typeof ThingAdmission>>[1];

/** The contract `defineThing` makes. */
type ThingContract<
	N extends string,
	V extends number,
	S extends States,
	M extends Methods,
	E extends Events,
	T extends ChordTicks,
> = ReturnType<typeof remote<N, typeof THING_PARAMS, V, WithName<S>, M, E, T, typeof ThingAdmission>>;

/**
 * What a declaration's ticks are checked against: `remote`'s input for the declared members alone, so `name` (added to
 * the contract) is a member no tick may give: a tick giving it names a member the kind lacks.
 */
type DeclaredInput<
	N extends string,
	V extends number,
	S extends States,
	M extends Methods,
	E extends Events,
	T extends ChordTicks,
> = Parameters<typeof remote<N, typeof THING_PARAMS, V, S, M, E, T, typeof ThingAdmission>>[1];

/**
 * A kind's declaration, with its ticks `T` (the default ticks name them) and the interface `F` it implements: its own
 * members and ticks never reuse an inherited name, and its ticks may give the interface's ticks and given members,
 * never a plain one.
 */
export type Declaration<
	N extends string,
	V extends number,
	S extends States,
	M extends Methods,
	E extends Events,
	T extends ChordTicks,
	I extends Schema,
	F = undefined,
	W extends ViewIds = readonly [],
> = {
	readonly implements?: F;
	readonly version: V;
	readonly state?: S & { readonly name?: never } & Unshared<S, InheritedNames<F>>;
	readonly methods?: RemoteInput<N, V, S, M, E, T>["methods"] & Unshared<M, InheritedNames<F>>;
	readonly events?: RemoteInput<N, V, S, M, E, T>["events"] & Unshared<E, InheritedNames<F>>;
	readonly ticks: NonNullable<
		DeclaredInput<
			N,
			V,
			S & Inherited<F>["state"] & TicksAsMembers<F>,
			M & Inherited<F>["methods"],
			E & Inherited<F>["events"],
			T
		>["ticks"]
	> & {
		readonly [K in keyof T]: { readonly label: MessageData; readonly for?: TickFor };
	} & PlainStaysPlain<T, PlainOf<F>>;
	readonly defaultTicks?: DefaultTicks<keyof T & string>;
	readonly makers?: Makers;
	readonly workspaces?: Workspaces;
	readonly stacking?: Stacking;
	readonly input?: I;
	readonly one?: OneThingDeclaration<Static<I>>;
	/** Its rows' summary (`defineSummary`, target §14), shown to anyone who sees a row of it. */
	readonly summary?: SummaryDeclaration;
	/** Its view ids, in order (the first is its default): its `thingPage` registers exactly these. None by default. */
	readonly views?: W;
};

/** The contract of a kind declared with these members and ticks, implementing `F` (its members and ticks merged in). */
export type MergedContract<
	N extends string,
	V extends number,
	S extends States,
	M extends Methods,
	E extends Events,
	T extends ChordTicks,
	F,
> = ThingContract<
	N,
	V,
	S & Inherited<F>["state"],
	M & Inherited<F>["methods"],
	E & Inherited<F>["events"],
	T & Inherited<F>["ticks"]
>;

/**
 * Declares kind `name` (`<plugin>.<kind>`): the interface it implements (none by default: then never), its members
 * (`state`, `methods`, `events`; `name` is on every reference and may not be declared), its `ticks` (each a label,
 * whom it is for, and what it gives: members and other ticks, the interface's too), its default ticks (of its own
 * ticks: the interface's come with it), who makes its things (`plugin` by default), in how many workspaces one may be
 * linked (`many`), how several combine (`all`), the make step's input (`obj({})`) and the plugin's one thing. An
 * interface's members and ticks are merged into the kind's contract.
 */
export function defineThing<
	const N extends string,
	const V extends number,
	const T extends ChordTicks,
	const S extends States = Record<never, never>,
	const M extends Methods = Record<never, never>,
	const E extends Events = Record<never, never>,
	const I extends Schema = ReturnType<typeof obj<Record<never, never>>>,
	const F extends ThingInterface | undefined = undefined,
	const W extends ViewIds = readonly [],
>(
	name: N,
	declaration: Declaration<N, V, S, M, E, T, I, F, W>,
): ThingKind<MergedContract<N, V, S, M, E, T, F>, Static<I>, F, W> {
	checkName(name, "a kind's name");
	// Declaration policy JavaScript callers can skip (the types refuse it): `name` is the things layer's, on every
	// reference.
	if (Object.hasOwn(declaration.state ?? {}, "name"))
		throw new Error(`${name}: "name" is on every reference, not declared`);
	const face: ThingInterface | undefined = declaration.implements;
	const own: Readonly<Record<string, TickDeclaration>> = declaration.ticks;
	if (face !== undefined) checkImplements(name, face.data, declaration, own);
	const ticks = face === undefined ? own : { ...face.data.ticks, ...own };
	// The merged declaration, made before `remote()`: a contract is never read back. `name` added to the state here,
	// not at the module's top (`/v1` is still loading while this module's top level runs when it is imported first).
	const state = { ...face?.data.state, ...declaration.state, name: str() };
	const methods = face === undefined ? declaration.methods : { ...face.data.methods, ...declaration.methods };
	const events = face === undefined ? declaration.events : { ...face.data.events, ...declaration.events };
	// The checked types are the declaration's: its own members and ticks, the interface's merged in.
	const contract = remote(name, {
		version: declaration.version,
		params: THING_PARAMS,
		hostAddress: () => Server(),
		admission: ThingAdmission,
		state,
		methods,
		events,
		// Chord's declaration takes each tick's label and gives; `for` is the things layer's.
		ticks: chordTicks(ticks),
	} as never) as MergedContract<N, V, S, M, E, T, F>;
	return kindOf(contract, {
		name,
		contract,
		for: forOf(ticks, {}),
		defaultTicks: mergedDefaults(face?.data, declaration.defaultTicks ?? {}),
		makers: declaration.makers ?? "plugin",
		workspaces: declaration.workspaces ?? "many",
		stacking: declaration.stacking ?? "all",
		input: declaration.input ?? obj({}),
		one: declaration.one,
		views: declaration.views ?? NO_VIEWS,
		interface: face,
		summary: declaration.summary,
		versions: [{ contract, implements: face?.identity, changes: NO_CHANGES }],
	});
}

/** A kind's views when it declares none. */
const NO_VIEWS: ViewIds = [];

/** A first version's changes: none. */
const NO_CHANGES: StepChanges = new Set();

/** No names: what a kind that implements no interface inherits. */
const NO_NAMES: ReadonlySet<string> = new Set();

/**
 * The merge rules a kind implementing an interface of `data` keeps (beyond what the types say, for JavaScript callers
 * and for what they can't): no own member or tick reuses an inherited name, no own tick gives a plain interface member
 * (it would make the member given, absent from every consumer without that tick), and the kind's default ticks name
 * only its own ticks (the interface's default ticks are the kind's for the interface's ticks).
 */
function checkImplements(
	name: string,
	data: InterfaceData,
	declaration: {
		readonly state?: object;
		readonly methods?: object;
		readonly events?: object;
		readonly defaultTicks?: DefaultTicks;
	},
	ticks: Readonly<Record<string, TickDeclaration>>,
): void {
	const inherited = interfaceNames(data);
	const own = [
		...Object.keys(declaration.state ?? {}),
		...Object.keys(declaration.methods ?? {}),
		...Object.keys(declaration.events ?? {}),
		...Object.keys(ticks),
	];
	for (const reused of own.filter((named) => inherited.has(named))) {
		throw new Error(`${name}: "${reused}" is its interface's, not declared again`);
	}
	checkPlain(name, data, Object.entries(ticks));
	checkOwnTickData(name, data, declaration);
}

/**
 * Refuses default ticks or a `for` naming a tick of interface `data`: its default ticks and audiences come with it, on
 * every version (`defineThing`, `Kind.evolve`).
 */
function checkOwnTickData(
	name: string,
	data: InterfaceData,
	{ defaultTicks, for: forOf }: { readonly defaultTicks?: DefaultTicks; readonly for?: object },
): void {
	for (const tick of Object.values(defaultTicks ?? {}).flatMap((named) => named ?? [])) {
		if (Object.hasOwn(data.ticks, tick)) {
			throw new Error(`${name}.defaultTicks: "${tick}" is its interface's tick: its default ticks come with it`);
		}
	}
	for (const tick of Object.keys(forOf ?? {})) {
		if (Object.hasOwn(data.ticks, tick)) {
			throw new Error(`${name}.for: "${tick}" is its interface's tick: whom it is for comes with it`);
		}
	}
}

/** Refuses an own tick of `ticks` giving a plain member of interface `data` (the first tick rule, target §7). */
function checkPlain(
	name: string,
	data: InterfaceData,
	ticks: readonly (readonly [string, { readonly gives?: readonly string[] }])[],
): void {
	const plain = plainMembers(data);
	for (const [tick, { gives }] of ticks) {
		if (Object.hasOwn(data.ticks, tick)) continue;
		for (const given of gives ?? []) {
			if (plain.has(given)) {
				throw new Error(`${name}.ticks.${tick}: gives "${given}", a plain member of its interface: it stays plain`);
			}
		}
	}
}

/**
 * A kind's default ticks: its interface's (of `data`, none without one) for the interface's ticks, then its own
 * `own` for its own ticks, per party.
 */
function mergedDefaults(data: InterfaceData | undefined, own: DefaultTicks): DefaultTicks {
	if (data === undefined) return own;
	const merged = (from: readonly string[] | undefined, mine: readonly string[] | undefined) =>
		from === undefined && mine === undefined ? undefined : [...(from ?? []), ...(mine ?? [])];
	const inherited = data.defaultTicks;
	const result: { -readonly [P in keyof DefaultTicks]: DefaultTicks[P] } = {};
	const everyone = merged(inherited.everyone, own.everyone);
	const agents = merged(inherited.agents, own.agents);
	const guests = merged(inherited.guests, own.guests);
	if (everyone !== undefined) result.everyone = everyone;
	if (agents !== undefined) result.agents = agents;
	if (guests !== undefined) result.guests = guests;
	return result;
}

/** The kind's own default ticks of `merged` (its interface of `data` contributed the rest). */
function ownDefaults(merged: DefaultTicks, data: InterfaceData | undefined): DefaultTicks {
	if (data === undefined) return merged;
	const own = (ticks: readonly string[] | undefined) => ticks?.filter((tick) => !Object.hasOwn(data.ticks, tick));
	return { everyone: own(merged.everyone), agents: own(merged.agents), guests: own(merged.guests) };
}

/** The kind of `contract` with `info`, checked against the declaration policy; how its next version is made. */
export function kindOf<C extends Contract, I, F = undefined, W extends ViewIds = ViewIds>(
	contract: C,
	info: KindInfo,
): ThingKind<C, I, F, W> {
	checkKind(info);
	return {
		of: "thing",
		name: info.name,
		contract,
		info,
		// One implementation for both overloads: the types of each are checked at its call.
		evolve: ((edit: (editor: object) => object, data: KindData & { readonly implements?: ThingInterface } = {}) =>
			kindOf(...nextVersion(contract, info, edit, data))) as ThingKind<C, I, F, W>["evolve"],
	};
}

/**
 * The next version of a kind of `contract` and `info`: its interface's steps up to `data.implements` replayed onto its
 * contract (Chord's edits as the interface recorded them), then `edit` (the kind's own, refused where it touches the
 * interface's part), in one Chord version; its data carried over and overridden by `data`, `for` and the default ticks
 * of the interface's ticks the interface's.
 */
function nextVersion(
	contract: Contract,
	info: KindInfo,
	edit: (editor: object) => object,
	data: KindData & { readonly implements?: ThingInterface },
): [Contract, KindInfo] {
	const { implements: target, ...rest } = data;
	const from = info.interface;
	const steps = target === undefined ? [] : stepsTo(info, target);
	const face = target ?? from;
	if (face !== undefined) checkOwnTickData(info.name, face.data, rest);
	if (rest.summary !== undefined) checkNextSummary(info.name, info.summary, rest.summary);
	// Every edit of the version, recorded: what it changed decides the mappings an older version needs.
	const ops: EditOp[] = steps.flat();
	const next = evolve(contract, (editor: object) => {
		replay(editor, ops);
		const inherited = face === undefined ? NO_NAMES : interfaceNames(face.data);
		const forwarded = forwarding(editor, (edit, args) => {
			const named = args[0] as string;
			// A kind's own edits never touch its interface's part: only its implements step (replayed above) does.
			if (inherited.has(named)) {
				throw new Error(
					`${info.name}: "${named}" is its interface's: only an implements step changes it (${edit})`,
				);
			}
			ops.push([edit, args]);
		});
		if (edit(forwarded) !== forwarded) throw new Error(`${info.name}: evolve must return the editor it was given`);
		return editor as never;
	});
	// The final contract keeps `name` where it had it; a retype is the types' to refuse (`KeepsName`), a tick giving it
	// `checkKind`'s, a method or event of its name Chord's ("already declared").
	if (memberNames(contract).state.includes("name") && !memberNames(next).state.includes("name")) {
		throw new Error(`${info.name}: "name" is on every reference: no edit removes it`);
	}
	// The first tick rule on the next version: Chord refuses giving a member that was plain before (a new base), so
	// this catches a member the implements step adds plain, given by the kind's own edit in that version.
	if (face !== undefined) {
		checkPlain(
			info.name,
			face.data,
			ticksOf(next).map(({ name, gives }) => [name, { gives }]),
		);
	}
	const own = ownDefaults(info.defaultTicks, from?.data);
	const carriedFor = carried(info.for, tickMapping(next, contract.version));
	return [
		next,
		{
			...info,
			...rest,
			contract: next,
			for: forOf(Object.fromEntries(ticksOf(next).map(({ name }) => [name, {}])), {
				...carriedFor,
				...rest.for,
				...(face === undefined
					? {}
					: Object.fromEntries(Object.entries(face.data.ticks).map(([t, d]) => [t, d.for]))),
			}),
			defaultTicks: mergedDefaults(face?.data, rest.defaultTicks ?? own),
			interface: face,
			versions: [...info.versions, { contract: next, implements: face?.identity, changes: changesOf(ops) }],
		},
	];
}

/**
 * The recorded edits of each interface step after the kind's (`info`) interface version up to `target`, which
 * `Kind.evolve` replays: refused when there are none to replay (the kind implements none, `target` is another
 * interface or not a later version: a kind taking another interface is a new kind) and when a step adds a name the
 * kind's own members or ticks hold (the kind renames its own in an earlier version).
 */
function stepsTo(info: KindInfo, target: ThingInterface): readonly (readonly EditOp[])[] {
	const from = info.interface;
	if (from === undefined) {
		throw new Error(`${info.name}: implements no interface, so evolve has no interface steps to replay`);
	}
	if (target.name !== from.name) {
		throw new Error(
			`${info.name} implements ${from.name}; evolve replays its steps only: use a new kind name to implement ${target.name}`,
		);
	}
	if (target.version <= from.version) {
		throw new Error(`${info.name}: implements ${target.name} v${target.version}, not after v${from.version}`);
	}
	checkLineage(info, target);
	const inherited = interfaceNames(from.data);
	const own = new Set(
		[...ticksOf(info.contract).map(({ name }) => name), ...Object.values(memberNames(info.contract)).flat()].filter(
			(named) => named !== "name" && !inherited.has(named),
		),
	);
	const steps: (readonly EditOp[])[] = [];
	// Every version after the kind's (not its first) was made by `evolveInterface`, with its step.
	for (let at = target; at.version > from.version; at = at.step!.previous) steps.unshift(at.step!.ops);
	for (const added of interfaceNames(target.data)) {
		if (own.has(added)) {
			throw new Error(
				`${info.name}: ${target.name} v${target.version} adds "${added}", a name of its own: rename its own first`,
			);
		}
	}
	return steps;
}

/**
 * Refuses `target` unless its history holds every interface version kind `info`'s versions implemented, each the same
 * identity (its fingerprint): `Kind.evolve` replays `target`'s steps and its older versions are served through
 * `target`'s mappings, which must be the ones those versions were built against. Copies bundled by several importers
 * are compared by identity, never by `===`.
 */
function checkLineage(info: KindInfo, target: ThingInterface): void {
	const history = new Map(historyOf(target).map((version) => [version.version, version.identity]));
	for (const { contract, implements: adopted } of info.versions) {
		// Every version of a kind implementing an interface implemented one: its interface is its versions' throughout.
		const known = history.get(adopted!.version);
		if (known?.fingerprint !== adopted!.fingerprint) {
			throw new Error(
				`${info.name}: its version ${contract.version} implemented ${adopted!.name} v${adopted!.version}, ` +
					`which ${target.name} v${target.version}'s history ${known === undefined ? "lacks" : "declares otherwise"}`,
			);
		}
	}
}

/**
 * The `for` of each tick of the previous version, under its names in the next (`images`: `tickMapping` of the next
 * contract at the previous version): kept, renamed, or given to each target of a split; a removed one is dropped.
 */
function carried(
	previous: Readonly<Record<string, TickFor>>,
	images: ReadonlyMap<string, readonly string[]> | undefined,
): Record<string, TickFor> {
	const next: Record<string, TickFor> = {};
	for (const [tick, of] of Object.entries(previous)) for (const image of images?.get(tick) ?? [tick]) next[image] = of;
	return next;
}

/** Each tick's `for`: as declared in `ticks`, else as `known` says, else `all`. */
function forOf(
	ticks: Readonly<Record<string, { readonly for?: TickFor }>>,
	known: { readonly [tick: string]: TickFor | undefined },
): Readonly<Record<string, TickFor>> {
	return Object.fromEntries(Object.entries(ticks).map(([tick, { for: of }]) => [tick, of ?? known[tick] ?? "all"]));
}

/**
 * Declaration policy the types state but JavaScript callers can skip, and what Chord can't know (target §3): the
 * ticks' labels, names and audiences (`checkTicks`), and a party's default ticks are ticks for that party
 * (`everyone` and `guests`: people; `agents`: agents).
 */
function checkKind(info: KindInfo): void {
	checkTicks(info.name, ticksOf(info.contract), (tick) => tickFor(info, tick));
	checkDefaults(info.name, info.defaultTicks, (tick) => tickFor(info, tick));
}

/**
 * Whom `tick` of kind `info` is for; `undefined`: the kind's current version has no such tick (`for` names each of its
 * ticks and nothing else: `forOf` in `defineThing` and `Kind.evolve`).
 */
export function tickFor(info: KindInfo, tick: string): TickFor | undefined {
	return Object.hasOwn(info.for, tick) ? info.for[tick] : undefined;
}
