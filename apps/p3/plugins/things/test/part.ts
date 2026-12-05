// For the tests of a kind's harness part (`testPlugin` of its worker facet): the part as the facet contributed it,
// stand-ins for what the harness hands it (a held thing, the session), and a tool run as the agent would run it.

import type { HarnessSession, HeldThing } from "../contract.worker.ts";

/** A session whose `call` no case reaches, working nowhere. */
export const SESSION: HarnessSession = {
	session: "s",
	workspace: "w",
	call: () => Promise.reject(new Error("no call")),
	location: async () => undefined,
	moveLocation: () => Promise.reject(new Error("no move")),
};

/**
 * A held thing `thing` whose reference has `granted` and `members`, the ones its part reads (a state member is any
 * `{ value }`): a stand-in for the holding's reference, with nothing of a reference's lifecycle.
 */
export function held(thing: string, granted: readonly string[], members: object = {}): HeldThing {
	return {
		thing,
		workspace: "w",
		depth: 0,
		ref: { ...members, granted: new Set(granted) } as unknown as HeldThing["ref"],
		granted: new Set(granted),
	};
}
