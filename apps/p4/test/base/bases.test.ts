// p4's bases hold only the API's promised declarations and the base's own code: of p4's files, the page's base bundle,
// the session workers' base and the server's own code read exactly these, and no plugin's or test's file beyond the
// promised declarations (the things layer's and the built-in kinds' files `/v1` re-exports, ERNDL-1244). A later item
// that adds a promised declaration to the API (a built-in kind re-exported by `/v1`) adds its file here on purpose, as
// ERNDL-1346 adds interfaces: `defineInterface` in `/v1` (`interface.ts`, a promised declaration, with the declaration
// policy it shares with kinds, `declaration.ts`), `thingInterface` and the kinds' composed older versions in
// `/v1/server` (`thing-interface.ts`, `interface-accepts.ts`), and holding a thing through an interface, `thingAs`
// (`thing-as.ts`); the setup-scoped collector (`collect.ts`) is read only by the page's and the workers' helpers that
// use it: an edit of any of them then answers "restart needed", as every base file's does. ERNDL-1391 moves
// `checkValue` into `/v1` (`check-value.ts`), so every base reads it. What else the bases read
// (Chord's, Durable's, nycode-ai's sources) is outside p4 and not listed.

import assert from "node:assert/strict";
import { relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@nycode/chord/context";
import { buildBase, nodeBaseInputs, processConditions, WEB_PREFIX } from "@nycode/chord/surfaces";
import { WEB_ENTRY, WORKER } from "../../src/data/install.ts";

/** This checkout's `apps/p4`. */
const APP = fileURLToPath(new URL("../..", import.meta.url));

/** Of a base's files, p4's own, relative to `apps/p4`, sorted; dependencies under `node_modules` are not p4's. */
function ownFiles(inputs: ReadonlyMap<string, string>): string[] {
	return [...inputs.keys()]
		.map((path) => relative(APP, path))
		.filter((path) => !path.startsWith("..") && !path.startsWith("node_modules/"))
		.sort();
}

/**
 * The promised declarations `/v1` re-exports, which every base reads (ERNDL-1244, ERNDL-1265, ERNDL-1311, ERNDL-1312):
 * the things layer's shared names, kinds, lists, marks, summaries and World views (what they import of the things plugin
 * with them; the install's default home view, ERNDL-1254), the harness's shared names, the control plugin's contract,
 * the sign-in plugin's page object (ERNDL-1271), the built-in kinds and interfaces (the machine interface and This
 * device, ERNDL-1261, whose machine rule, worker registry and picker hook the other bases read), the providers
 * plugin's interface, kinds and model lists (ERNDL-1260), the secrets plugin's vault interface, and the sessions
 * plugin's shared names (ERNDL-1250).
 */
const PROMISED = [
	"plugins/control/contract.ts",
	"plugins/environments/contract/contract.ts",
	"plugins/environments/messages.ts",
	"plugins/harness/contract.ts",
	"plugins/notes/contract.ts",
	"plugins/notes/messages.ts",
	"plugins/providers/contract/contract.ts",
	"plugins/providers/model-provider/kinds.ts",
	"plugins/providers/messages.ts",
	"plugins/secrets/contract.ts",
	"plugins/sessions/contract.ts",
	"plugins/sessions/messages.ts",
	"plugins/sign-in/contract.ts",
	"plugins/things/contract.ts",
	"plugins/things/kinds/declaration.ts",
	"plugins/things/people/group.ts",
	"plugins/things/page/apps/default-app.ts",
	"plugins/things/kinds/interface/interface.ts",
	"plugins/things/kinds/kind.ts",
	"plugins/things/kinds/serving/kinds-view.ts",
	"plugins/things/lists/lists.ts",
	"plugins/things/world/paths/locate.ts",
	"plugins/things/kinds/make/makes.ts",
	"plugins/things/lists/facts/marks.ts",
	"plugins/things/page/texts/messages.ts",
	"plugins/things/people/person.ts",
	"plugins/things/lists/facts/summary.ts",
	"plugins/things/access/who-may.ts",
	"plugins/things/workspaces/workspace.ts",
	"plugins/things/lists/selections/selection-spec.ts",
];

/**
 * The files every Node base shares: the API's module and its promised declarations, the control messages, the
 * principals.
 */
const SHARED = [
	...PROMISED,
	"src/api/v1/check-value.ts",
	"src/api/v1/workers/control.ts",
	"src/api/v1/index.ts",
	"src/api/v1/with-ticks.ts",
	"src/app.ts",
	"src/data/files.ts",
];

describe("the bases", () => {
	it("the page's base bundle reads the page, `/v1` and `/v1/web`", async () => {
		const base = await buildBase(WEB_ENTRY, "browser", WEB_PREFIX, {}, context);
		assert.deepEqual(
			ownFiles(base.inputs),
			[
				...PROMISED,
				"plugins/chrome/contract.web.ts",
				"plugins/environments/contract/contract.web.ts",
				"plugins/layout/contract.web.ts",
				"plugins/layout/grid/grid-store.ts",
				"plugins/layout/grid/pane-drag.ts",
				"plugins/layout/grid/tree.ts",
				"plugins/providers/contract/contract.web.ts",
				"plugins/things/page/apps/app-order.ts",
				"plugins/things/page/apps/apps.ts",
				"plugins/things/kinds/interface/binding.ts",
				"plugins/things/kinds/collect.ts",
				"plugins/things/contract.web.ts",
				"plugins/things/lists/fold.ts",
				"plugins/things/kinds/make/held-make.ts",
				"plugins/things/page/views/hosted-route.ts",
				"plugins/things/page/views/hosted-view-scope.ts",
				"plugins/things/lists/lists-page.ts",
				"plugins/things/people/me.ts",
				"plugins/things/page/texts/names.ts",
				"plugins/things/page/host/page-holds.ts",
				"plugins/things/page/host/page-view.ts",
				"plugins/things/page/host/path-rows.ts",
				"plugins/things/people/page/people-page.ts",
				"plugins/things/page/texts/texts.ts",
				"plugins/things/kinds/interface/thing-as-page.ts",
				"plugins/things/kinds/serving/thing-page.ts",
				"plugins/things/page/parts/thing-part.ts",
				"plugins/things/page/views/use-view-order.ts",
				"plugins/things/page/views/view-host.ts",
				"plugins/things/page/views/view-order.ts",
				"plugins/things/page/views/views.ts",
				"plugins/things/access/who-may-page.ts",
				"src/api/v1/check-value.ts",
				"src/api/v1/page/held.ts",
				"src/api/v1/index.ts",
				"src/api/v1/page/page-history.ts",
				"src/api/v1/page/popup.ts",
				"src/api/v1/page/route.ts",
				"src/api/v1/page/sheet.ts",
				"src/api/v1/page/sign-out.ts",
				"src/api/v1/page/viewport.ts",
				"src/api/v1/web.ts",
				"src/api/v1/with-ticks.ts",
				"src/app.ts",
				"src/web/messages.ts",
				"src/web/page.css",
				"src/web/page.tsx",
				"src/web/reset.css",
				"src/web/signed-out.tsx",
				"src/web/too-old.tsx",
			].sort(),
		);
	});

	it("the session workers' base reads the worker's bootstrap, `/v1` and `/v1/worker`", async () => {
		const inputs = await nodeBaseInputs(WORKER.entry, processConditions(WORKER.execArgv, undefined), context);
		assert.deepEqual(
			ownFiles(inputs),
			[
				...SHARED,
				"plugins/environments/contract/contract.worker.ts",
				"plugins/harness/parts/again-when.ts",
				"plugins/harness/contract.worker.ts",
				"plugins/providers/contract/contract.worker.ts",
				"plugins/things/kinds/collect.ts",
				"plugins/things/contract.worker.ts",
				"plugins/things/kinds/make/held-make.ts",
				"plugins/things/kinds/serving/thing-harness.ts",
				"src/api/v1/workers/admit-by-agent.ts",
				"src/api/v1/workers/chord-scope.ts",
				"src/api/v1/workers/providers.ts",
				"src/api/v1/workers/session-agent.ts",
				"src/api/v1/worker.ts",
				"src/data/local-socket.ts",
				"src/worker.ts",
			].sort(),
		);
	});

	it("the server's own code reads the command, the server, `/v1` and `/v1/server`", async () => {
		const bin = fileURLToPath(new URL("../../src/bin.ts", import.meta.url));
		const inputs = await nodeBaseInputs(bin, processConditions(["--conditions=source"], undefined), context);
		assert.deepEqual(
			ownFiles(inputs),
			[
				...SHARED,
				"plugins/environments/contract/contract.server.ts",
				"plugins/providers/contract/contract.server.ts",
				"plugins/providers/models/list-offers.ts",
				"plugins/secrets/contract.server.ts",
				"plugins/secrets/vault-backends.ts",
				"plugins/sign-in/contract.server.ts",
				"plugins/things/access/admission.ts",
				"plugins/things/kinds/interface/binding.ts",
				"plugins/things/access/callers.ts",
				"plugins/things/access/handle.ts",
				"plugins/things/contract.server.ts",
				"plugins/things/lists/facts/my-marks.ts",
				"plugins/things/kinds/interface/interface-accepts.ts",
				"plugins/things/people/objects/owner-access.ts",
				"plugins/things/kinds/interface/thing-as.ts",
				"plugins/things/kinds/serving/thing-interface.ts",
				"plugins/things/kinds/serving/thing-server.ts",
				"plugins/things/workspaces/things-object.ts",
				"plugins/things/lists/selections/selection-list.ts",
				"src/api/v1/workers/providers.ts",
				"src/api/v1/server.ts",
				"src/api/v1/workers/session-agent.ts",
				"src/apply/apply-records.ts",
				"src/apply/applying.ts",
				"src/apply/base-code.ts",
				"src/bin.ts",
				"src/links/closing-link.ts",
				"src/workers/current-workers.ts",
				"src/data/install.ts",
				"src/links/links.ts",
				"src/data/local-socket.ts",
				"src/plugins/failure-lines.ts",
				"src/plugins/followed-value.ts",
				"src/minimum-node.ts",
				"src/plugins/observed-plugins.ts",
				"src/plugins/plugin-failures.ts",
				"src/workers/route-recovery.ts",
				"src/server.ts",
			].sort(),
		);
	});
});
