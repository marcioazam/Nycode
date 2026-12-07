// The sessions plugin on the server (target §9): the agent thing's store and kind, the session workspace kind,
// `SessionAgent` (the base's route asks it), the session's worker's objects (`OwnAgent`, `AgentThings`), the facts'
// publisher, and the start pass with its sweep.

import { defineFacet } from "@earendil-works/p4/v1";
import { serveAgentThing } from "./agent/agent-thing.ts";
import { serveAgentThings } from "./agent/agent-things.ts";
import { serveFacts } from "./agent/facts.ts";
import { serveSessionAgent } from "./agent/session-agent.ts";
import { serveStore } from "./agent/store.ts";
import { serveDefaults } from "./defaults/defaults.ts";
import { serveStartPass } from "./running/start-pass.ts";
import { serveSessionWorkspace } from "./session.ts";
import { serveOwnAgent } from "./worker/own-agent.ts";

export default defineFacet((host) => {
	serveStore(host);
	serveAgentThing(host);
	serveSessionWorkspace(host);
	serveDefaults(host);
	serveSessionAgent(host);
	serveOwnAgent(host);
	serveAgentThings(host);
	serveFacts(host);
	serveStartPass(host);
});
