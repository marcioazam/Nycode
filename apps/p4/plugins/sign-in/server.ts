// The sign-in plugin on the server: who someone is (ERNDL-1272's core). The sign-ins, their authenticator, link check
// and sign-outs (`sign-ins.ts`), the flow providers complete (`flow.ts`), the providers' registry and routes
// (`providers.ts`), the owner provider (`owner.ts`), the invite provider (`invite.ts`), a person's own sign-ins
// (`MySignIns`, `mine.ts`) and a page signing itself out (`sign-out.ts`).

import { defineFacet } from "@earendil-works/p4/v1";
import { serveFlow } from "./providers/flow.ts";
import { serveInvite } from "./providers/invite.ts";
import { serveOwner } from "./providers/owner.ts";
import { serveProviders } from "./providers/providers.ts";
import { serveMine } from "./sign-ins/mine.ts";
import { serveSignIns } from "./sign-ins/sign-ins.ts";
import { serveSignOut } from "./sign-ins/sign-out.ts";

export default defineFacet((host) => {
	serveSignIns(host);
	serveFlow(host);
	serveProviders(host);
	serveOwner(host);
	serveInvite(host);
	serveMine(host);
	serveSignOut(host);
});
