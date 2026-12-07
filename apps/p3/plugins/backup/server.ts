// The backup plugin on the server: its store (`store.ts`) and the doors to it, and the backup target types. The owner
// turns the Nycode's backup on or off and sets where backups go (`Backups`); each session's worker sees that and reports
// its state (`SessionBackup`). The owner sees how many sessions are in each state (`Backups.counts`) and the sessions
// in one state (`BackupsList`). The target types are a registry (`BackupTargets`, `targets.ts`), the folder its first
// entry (`folder.ts`). A worker streams its store's slots through `SessionBackup` to the target (`uploads.ts`).
// Sessions nobody opens are caught up: their workers started a few at a time until each is uploaded once
// (`catch-up.ts`). The server's own store, the session index, is backed up too, and goes before each session's slot
// (`server-backup.ts`). A session deleted here has its backup deleted too (`deletions.ts`).

import { admitOwner, defineFacet, forbidden, PluginError } from "@nycode/p3/v1";
import { ThingsStore } from "@nycode/p3/v1/server";
import { Backups, BackupsList, SESSION_GONE, SessionBackup } from "./contract.ts";
import { messages } from "./messages.ts";
import { CatchUp, serveCatchUp } from "./server/catch-up.ts";
import { serveDeletions } from "./server/deletions.ts";
import { ServerBackup, serveServerBackup } from "./server/server-backup.ts";
import { BackupStore, serveStore } from "./store.ts";
import { BackupDevice, serveDevice } from "./targets/device.ts";
import { serveFolderTarget } from "./targets/folder.ts";
import { serveTargets } from "./targets/targets.ts";
import { serveUploads, Uploads } from "./uploads/uploads.ts";

/** How many sessions the owner's list loads at a time. */
const PAGE = 50;

export default defineFacet((host) => {
	serveDevice(host);
	serveTargets(host);
	serveFolderTarget(host);
	serveStore(host);
	serveUploads(host);
	serveCatchUp(host);
	serveDeletions(host);
	serveServerBackup(host);

	host.serve(
		Backups,
		(_params, _principal, _admitted, self) => {
			const store = self.get(BackupStore, {});
			return {
				enabled: store.enabled,
				target: store.target,
				server: self.get(ServerBackup, {}).status,
				counts: store.counts,
				setEnabled: (on, ctx) => store.setEnabled(on, ctx),
				setTarget: (choice, ctx) => store.setTarget(choice, ctx),
			};
		},
		{ admit: admitOwner },
	);

	host.serve(
		BackupsList,
		({ state }, _principal, _admitted, self) => {
			const list = self.list("sessions", [[self.get(BackupStore, {}).states.inState, { state }]], { first: PAGE });
			return { list: list.value, more: (ctx) => list.more(ctx) };
		},
		{ admit: admitOwner },
	);

	host.serve(SessionBackup, (_params, principal, self) => {
		if (principal.kind !== "worker") throw forbidden("backup: a session's worker only");
		const store = self.get(BackupStore, {});
		const uploads = self.get(Uploads, {});
		const device = self.get(BackupDevice, {});
		const catchUp = self.get(CatchUp, {});
		const server = self.get(ServerBackup, {});
		const things = self.get(ThingsStore, {});
		// The session is the worker's own, never an argument: a worker uploads only its own store.
		const session = principal.session;
		return {
			enabled: store.enabled,
			device: device.device,
			target: self.derive([store.target], ([chosen]) => chosen?.id ?? null),
			report: async ({ status, target }, ctx) => {
				await store.report({ session, status }, ctx);
				await catchUp.reported({ session, status, ...(target === undefined ? {} : { target }) }, ctx);
				return null;
			},
			begin: async (slot, ctx) => {
				// A deleted session's worker may run a moment longer: its upload would find the backup deleted
				// (`deletions.ts`) and send it whole again. Its workspace is gone before that deletion runs.
				if ((await things.workspaces.one.page({ workspace: session }, 1, ctx)).items.length === 0) {
					throw new PluginError(SESSION_GONE, "backup: the session is deleted", {
						message: messages.message("noSession"),
					});
				}
				// Recorded before anything of it reaches the target: its deletion then finds its backup (`deletions.ts`).
				await store.track({ session }, ctx);
				// The index first: the session's row reaches the target before its slot (`server-backup.ts`).
				await server.upload(ctx);
				return uploads.begin({ session, ...slot }, ctx);
			},
			append: (chunk, ctx) => uploads.append({ session, ...chunk }, ctx),
			finish: (args, ctx) => uploads.finish({ session, ...args }, ctx),
			abort: (args, ctx) => uploads.abort({ session, ...args }, ctx),
			describe: (args, ctx) => uploads.describe({ session, ...args }, ctx),
		};
	});
});
