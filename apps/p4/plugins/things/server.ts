// The things plugin on the server: the store with its World (`store.ts`), `Gives` (what every thing's admission
// derives from), the promised objects (`Things`, `People`, `OneThing`), `Workspace`, `Group` (with `GroupAccess`, what
// its admission derives from), `Me`, `DefaultApp` (the install's default app), `OwnerAccess` (what `admitOwner`
// derives from), every kind's data for workers and pages (`ThingKindsView`: with the versions each kind binds, and
// every installed interface's owner and history), and the registries kinds and admissions meet in: `ThingKinds` (each
// kind's data), `WorkspaceKinds` (each workspace kind's), `KindHooks` (their hooks), `ThingInterfaces` (each
// interface's owner registration), `AccessHandles` (the store's index, decision 84) and `SignOuts` (the sign-in
// plugin's), `ThingSecretCleanup` and `SecretVaultKinds` (the Secrets plugin's cleanup and live key-custodian kinds);
// and the things plugin's workspace kinds `things.nycode` and `things.plain`.

import { defineFacet, keyedEntries } from "@earendil-works/p4/v1";
import { serveGives } from "./access/admission.ts";
import { AccessHandles } from "./access/handle.ts";
import {
	KindHooks,
	SecretVaultKinds,
	Selections,
	SignOuts,
	ThingInterfaces,
	ThingKinds,
	ThingMarks,
	ThingSecretCleanup,
	WorkspaceKinds,
} from "./contract.server.ts";
import { THINGS_PLUGIN } from "./contract.ts";
import type { InterfaceIdentity } from "./kinds/interface/interface.ts";
import { serveOne } from "./kinds/make/one.ts";
import { kindView, ThingKindsView, workspaceKindView } from "./kinds/serving/kinds-view.ts";
import { serveInterfaceReports } from "./kinds/serving/thing-interface.ts";
import { workspaceServer } from "./kinds/serving/thing-server.ts";
import { serveMyMarks } from "./lists/facts/my-marks.ts";
import { serveLists } from "./lists/list-objects.ts";
import { serveSelectionList } from "./lists/selections/selection-list.ts";
import { serveDefaultApp } from "./page/apps/default-app-object.ts";
import { serveGroup } from "./people/objects/group-object.ts";
import { serveMe } from "./people/objects/me-object.ts";
import { serveOwnerAccess } from "./people/objects/owner-access.ts";
import { servePerson } from "./people/objects/person-object.ts";
import { serveStore } from "./store/store.ts";
import { serveThingSecrets } from "./store/thing-secrets.ts";
import { serveThingsObjects } from "./workspaces/things-object.ts";
import { Nycode, Plain } from "./workspaces/workspace.ts";
import { serveWorkspace } from "./workspaces/workspace-object.ts";

export default defineFacet((host) => {
	host.serve(ThingKinds, {
		compose: (table, { report }) => keyedEntries(table, (info) => ({ [info.name]: info }), report),
	});
	host.serve(WorkspaceKinds, {
		compose: (table, { report }) => keyedEntries(table, (info) => ({ [info.name]: info }), report),
	});
	host.serve(ThingInterfaces, {
		compose: (table, { report }) => keyedEntries(table, (entry) => ({ [entry.name]: entry }), report),
	});
	host.serve(KindHooks, {
		compose: (table, { report }) => keyedEntries(table, (hook) => ({ [hook.kind]: hook }), report),
	});
	host.serve(ThingMarks, {
		compose: (table, { report }) => keyedEntries(table, (mark) => ({ [mark.name]: mark }), report),
	});
	host.serve(Selections, {
		compose: (table, { report }) => keyedEntries(table, (view) => ({ [view.name]: view }), report),
	});
	// Only the things plugin's own store contributes the index admissions read; any other contribution is ignored.
	host.serve(AccessHandles, { compose: (table) => table.find(({ plugin }) => plugin === THINGS_PLUGIN)?.value });
	host.serve(SignOuts, { compose: ([first]) => first?.value });
	// Things serves these registries even without Secrets; Secrets contributes their values.
	host.serve(ThingSecretCleanup, { compose: ([first]) => first?.value });
	host.serve(SecretVaultKinds, { compose: ([first]) => first?.value });
	// Every kind's and workspace kind's data for workers and pages, following the registries.
	host.serve(ThingKindsView, (_params, _principal, self) => ({
		kinds: self.derive([self.registry(ThingKinds), self.registry(ThingInterfaces)], ([table, owners]) =>
			Object.fromEntries([...table].map(([name, { value, plugin }]) => [name, kindView(value, plugin, owners)])),
		),
		interfaces: self.derive([self.registry(ThingInterfaces)], ([owners]) =>
			Object.fromEntries(
				// The owner's history handed on, not copied (values handed to Chord never change; see `kindView`).
				[...owners].map(([name, { value, plugin }]) => [
					name,
					{ plugin, versions: value.versions as InterfaceIdentity[] },
				]),
			),
		),
		workspaceKinds: self.derive([self.registry(WorkspaceKinds)], ([table]) =>
			Object.fromEntries([...table].map(([name, { value, plugin }]) => [name, workspaceKindView(value, plugin)])),
		),
	}));
	// The things plugin's own workspace kinds.
	workspaceServer(host, Nycode, {});
	workspaceServer(host, Plain, {});
	serveStore(host);
	serveThingSecrets(host);
	serveInterfaceReports(host);
	serveGives(host);
	serveLists(host);
	serveSelectionList(host);
	serveOne(host);
	serveThingsObjects(host);
	serveWorkspace(host);
	serveGroup(host);
	serveMe(host);
	servePerson(host);
	serveDefaultApp(host);
	serveOwnerAccess(host);
	serveMyMarks(host);
});
