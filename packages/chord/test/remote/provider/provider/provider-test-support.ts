// Wire helpers and the notes server shared by the provider tests of this directory.

import { type Contract, int, method, remote } from "../../../../src/contracts/index.ts";
import { jsonPart } from "../../../../src/link/internal.ts";
import { SERVER_ADDRESS, Server, type TestPrincipal } from "../../../support/hosts.ts";
import {
	EDITOR,
	Notes,
	type NotesProbe,
	type RawPeer,
	rawLinked,
	serveNotes,
	wireNames,
} from "../../../support/links.ts";

/** Sends a hold of `Type` (its own version and fingerprint unless overridden), of `origin` when given. */
export function hold(
	peer: RawPeer,
	id: number,
	Type: Contract,
	params: unknown,
	override: Partial<Contract> = {},
	origin?: number,
) {
	const { name: type, version, fingerprint } = { ...Type, ...override };
	const from = origin === undefined ? {} : { origin };
	peer.send({
		kind: "hold",
		...from,
		hold: id,
		type,
		version,
		fingerprint,
		params: jsonPart(params),
		address: SERVER_ADDRESS,
	});
}

/** Sends a call of the method at index `method` of the bound variant, with `args` (none when left out). */
export function call(peer: RawPeer, id: number, holdId: number, method: number, args?: unknown, origin?: number) {
	const from = origin === undefined ? {} : { origin };
	const payload = args === undefined ? {} : { args: jsonPart(args) };
	peer.send({ kind: "call", ...from, call: id, hold: holdId, method, ...payload });
}

/** A remote type kept per id. */
export const Kept = remote("app.kept", {
	version: 1,
	params: { id: int() },
	hostAddress: () => Server(),
	variants: { v: { state: { n: int() } } },
});

/** The wire's indexes of `Notes`'s reader variant. */
export const READER = wireNames(Notes, "reader");

export const { add, fail, wait } = EDITOR.methods as { add: number; fail: number; wait: number };

/**
 * A server serving `Notes` and a raw consumer peer stamped `child`, with the server's `callWindow` and the link trusted
 * when given.
 */
export async function notesServer(
	child: TestPrincipal = { kind: "owner" },
	role: "child" | "parent" = "child",
	options: { readonly callWindow?: number; readonly trusted?: boolean } = {},
) {
	let probe: NotesProbe | undefined;
	const linked = await rawLinked(
		(h) => {
			probe = serveNotes(h);
		},
		{ child, role, ...options },
	);
	return { ...linked, probe: probe! };
}

export const Halves = remote("app.halves", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	variants: { v: { state: { one: int(), half: int() }, methods: { set: method(int()) } } },
});

export const HALVES = wireNames(Halves, "v");
