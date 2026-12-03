// Documents, contracts and wire helpers shared by the RemoteObject tests of this directory.

import { BACKGROUND_CONTEXT as context } from "../../../../src/context/index.ts";
import { int, local, method, obj, remote, str } from "../../../../src/contracts/index.ts";
import { PluginError } from "../../../../src/data/index.ts";
import { defineState } from "../../../../src/documents/index.ts";
import { createHost, defineFacet, type HostError, type Reference, type RefIn } from "../../../../src/host/index.ts";
import { jsonPart, wireError } from "../../../../src/link/internal.ts";
import type { Watchable } from "../../../../src/watch.ts";
import { Server, type TestPrincipal } from "../../../support/hosts.ts";
import { type RawPeer, rawParent, wireNames } from "../../../support/links.ts";

/** A counter document of the remote types defined in tests. */
export const Counter = defineState("counter", { schema: obj({ n: int() }), version: 1, initial: () => ({ n: 0 }) });

/** A remote type whose variants share `y`: `a` has `x` and a method, `b` has `z`. */
export const Shifting = remote("app.shifting", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	variants: {
		a: { state: { x: int(), y: int() }, methods: { m: method() } },
		b: { state: { y: int(), z: int() } },
	},
});

/** A client whose `View` derives `x`+`y` of a `Shifting` reference, connected to a raw provider; `View` is bound. */
export async function shifting() {
	const View = local("app.view", { version: 1, params: {}, members: { sum: int(), label: str() } });
	const errors: HostError[] = [];
	const client = createHost<TestPrincipal>({ onError: (error) => errors.push(error) });
	const peer = await rawParent(client);
	let held: Reference<typeof Shifting> | undefined;
	const facet = defineFacet<TestPrincipal>((h) =>
		h.serve(View, (_, self) => {
			const ref = self.get(Shifting, {});
			held = ref;
			const { x, y } = ref as RefIn<typeof Shifting, "a">;
			return {
				sum: self.derive([x, y], ([x, y]) => x + y),
				// Reads the reference's variant when `y` changes.
				label: self.derive([y], ([y]) => `${ref.variant}:${y}`),
			};
		}),
	);
	const loading = client.load([{ name: "@test/view", facet }], context);
	const A = wireNames(Shifting, "a");
	const { hold } = await peer.next("hold");
	const members = [
		{ member: A.state.x!, value: "1" },
		{ member: A.state.y!, value: "2" },
	];
	peer.send({ kind: "bound", holds: [{ hold, variant: A.variant, members, failed: [] }] });
	await loading;
	const view = await client.get(View, {}, context);
	return { client, peer, view, ref: held!, errors };
}

/** The kinds of the messages a raw provider received of `kind`, taken: how many holds or releases it saw. */
export function taken(peer: RawPeer, kind: "hold" | "release" | "call" | "abort" | "retry"): number {
	const count = peer.received.filter((message) => message.kind === kind).length;
	peer.received.splice(0, peer.received.length, ...peer.received.filter((message) => message.kind !== kind));
	return count;
}

/** A remote panel whose variants differ in their state members: `wide` has `x`, `y` and `poke`, `narrow` only `x`. */
export const Panel = remote("app.panel", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	variants: {
		wide: { state: { x: int(), y: int() }, methods: { poke: method(str(), int()) } },
		narrow: { state: { x: int() }, methods: {} },
	},
});

export const WIDE = wireNames(Panel, "wide");

const NARROW = wireNames(Panel, "narrow");

/** Binds `hold` of `Panel` in `variant` with `values` (absent members failed with `failure`). */
export function bindPanel(
	peer: RawPeer,
	hold: number,
	variant: "wide" | "narrow",
	values: { readonly x?: number; readonly y?: number },
	failure = "member threw",
): void {
	const names = variant === "wide" ? WIDE : NARROW;
	const members: { member: number; value: ReturnType<typeof jsonPart> }[] = [];
	const failed: { member: number; error: ReturnType<typeof wireError> }[] = [];
	for (const [member, index] of Object.entries(names.state)) {
		const value = values[member as "x" | "y"];
		if (value === undefined) failed.push({ member: index, error: wireError(new PluginError("derive", failure)) });
		else members.push({ member: index, value: jsonPart(value) });
	}
	peer.send({ kind: "bound", holds: [{ hold, variant: names.variant, members, failed }] });
}

/** Sends a `state` message setting `x` of `Panel`'s hold (bound `wide` or `narrow`), or failing it. */
export function setX(peer: RawPeer, hold: number, x: number | undefined, variant: "wide" | "narrow" = "wide"): void {
	const member = (variant === "wide" ? WIDE : NARROW).state.x!;
	if (x === undefined) {
		const failed = [{ member, error: wireError(new PluginError("derive", "x threw")) }];
		peer.send({ kind: "state", holds: [{ hold, members: [], failed, retired: [] }] });
		return;
	}
	peer.send({
		kind: "state",
		holds: [{ hold, members: [{ member, ops: jsonPart([["r", x]]) }], failed: [], retired: [] }],
	});
}

/** What a watch opened now on `member` gives: its value (the last good one when failed), or the rejection. */
export async function opened(member: Watchable<unknown>): Promise<{ opened?: unknown; rejected?: string }> {
	try {
		const watch = await member.watch(context);
		const value = watch.value;
		await watch.stop();
		return { opened: value };
	} catch (error) {
		return { rejected: (error as Error).message };
	}
}
