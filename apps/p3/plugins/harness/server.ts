// The harness plugin on the server: the subagents as a kind of thing (`serveThing`: no members, so nothing to
// implement), and its one thing in Nycode, which the things plugin makes at start (`one`).

import { defineFacet } from "@nycode/p3/v1";
import { serveThing } from "../things/kind/serve.ts";
import { SubagentsKind } from "./subagents/kind.ts";

export default defineFacet((host) => {
	serveThing(host, SubagentsKind, { implement: () => ({}), one: { name: "Subagents" } });
});
