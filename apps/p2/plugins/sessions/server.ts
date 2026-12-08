// The session catalog and its views (server): the sidebar's rows, creating and renaming sessions, and the lifecycle
// operations (relocate, clone, fork, archive), each a method that answers once its visible effect committed and a job
// for its long part, shown in `Sessions.operations` while it runs and when it failed. Creating is `SessionOperations`'
// too, so the owner's `Sessions.create` and the conversations tool share it. Locks and the sidebar's settings are
// served from their own files (`locks.ts`, `sidebar-settings.ts`), the lifecycle operations from `catalog/operations.ts`.
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import {
	type Ctx,
	defineFacet,
	deriveTyped,
	forbidden,
	grantBy,
	isGuest,
	isOwner,
	isWorker,
	mapShared,
	Session as SessionHost,
	serveKeyed,
	ungranted,
} from "@p2/app/v1";
import { CATALOG_ACCEPTS } from "./catalog/accepts.ts";
import {
	automaticTitle,
	BY_ACTIVITY,
	CATALOG_WINDOW,
	cleanTitle,
	type SessionRow,
	SessionRows,
	sessionOf,
	updateRow,
} from "./catalog/catalog.ts";
import { serveLocks } from "./catalog/locks.ts";
import { serveOperations } from "./catalog/operations.ts";
import {
	ArchivedStarts,
	Catalog,
	MAX_TITLE,
	SESSIONS_OWNER,
	SESSIONS_WORKER,
	type Session,
	SessionArchived,
	SessionCopied,
	SessionIndex,
	SessionMoves,
	SessionOperations,
	Sessions,
} from "./contract.ts";
import { serveSidebarSettings } from "./ui/sidebar-settings.ts";

export default defineFacet((host) => {
	serveLocks(host);
	serveSidebarSettings(host);
	serveOperations(host);
	serveKeyed(host, SessionArchived);
	serveKeyed(host, SessionCopied);
	host.serve(
		Catalog,
		(_params, self) => {
			// The catalog's rows: a table of the server's store keyed by each session's address, its `sessions` a live
			// query over it (re-run by every write, published before the write's answer).
			const table = self.table(SessionRows);
			const rows = self.query(table, BY_ACTIVITY, CATALOG_WINDOW);
			const toSession = mapShared(sessionOf);
			const read = async (id: string, ctx: Ctx): Promise<Session> => {
				const row = await table.get({ session: SessionHost({ id }) }, ctx);
				if (row === undefined) throw new Error("Session not found");
				return sessionOf(row);
			};
			return {
				sessions: deriveTyped(self, [rows], ([value]) => toSession(value)),
				get: async ({ id }, ctx) => read(id, ctx),
				create: async (input, ctx) => {
					const id = input.id ?? randomUUID();
					const now = Date.now();
					const row = await self.tx(async (tx) => {
						const key = { session: SessionHost({ id }) };
						if ((await tx.get(table, key)) !== undefined) throw new Error("Session already exists");
						const created: SessionRow = {
							session: key.session,
							cwd: input.cwd,
							...(input.env === null || input.env === undefined ? {} : { env: input.env }),
							title: input.title,
							titleEdited: input.titleEdited ?? false,
							createdAt: now,
							updatedAt: now,
							pinned: false,
							model: input.model,
							thinkingLevel: input.thinkingLevel,
							main: 1,
							branches: [],
						};
						tx.put(table, created);
						return created;
					}, ctx);
					return sessionOf(row);
				},
				activity: async ({ id, timestamp, firstUserText }, ctx) => {
					const title = automaticTitle(firstUserText);
					await self.tx(async (tx) => {
						const current = await tx.get(table, { session: SessionHost({ id }) });
						if (current === undefined) return;
						const updatedAt = Math.max(current.updatedAt, Math.floor(timestamp));
						const retitled = title !== undefined && !current.titleEdited && current.title !== title;
						// Nothing changed: nothing written, so the sessions are not published again.
						if (updatedAt === current.updatedAt && !retitled) return;
						tx.put(table, { ...current, updatedAt, ...(retitled ? { title } : {}) });
					}, ctx);
					return null;
				},
				update: async ({ id, ...change }, ctx) =>
					sessionOf(await self.tx((tx) => updateRow(tx, table, id, change, Date.now()), ctx)),
			};
		},
		{ accepts: CATALOG_ACCEPTS },
	);

	host.serve(ArchivedStarts, (_params, self) => {
		const allowed = self.writable<string[]>([]);
		return {
			allowed: self.derive([allowed], ([value]) => value),
			allow: async ({ session }) => {
				if (!allowed.value.includes(session)) allowed.set([...allowed.value, session]);
				return null;
			},
			end: async ({ session }) => {
				allowed.set(allowed.value.filter((id) => id !== session));
				return null;
			},
		};
	});

	host.serve(SessionMoves, (_params, self) => {
		const operations = self.get(SessionOperations, {});
		return { relocate: (target, ctx) => operations.move(target, ctx) };
	});

	// Each session's row by its id, built once per catalog write and shared by every worker's view (below), so one
	// write costs the rows once plus a lookup per running worker, not a scan of the rows per worker.
	host.serve(SessionIndex, (_params, self) => {
		const catalog = self.get(Catalog, {});
		return {
			byId: deriveTyped(self, [catalog.sessions], ([sessions]) =>
				Object.fromEntries(sessions.map((row) => [row.id, row])),
			),
		};
	});

	host.serve(
		Sessions,
		(_params, principal, _admitted, self) => {
			const catalog = self.get(Catalog, {});
			if (isWorker(principal)) {
				const id = principal.session;
				// The worker's own row only: its view changes when that row does (rows of others are other objects).
				const index = self.get(SessionIndex, {});
				const sessionView = deriveTyped(self, [index.byId], ([byId]) =>
					Object.hasOwn(byId, id) ? (byId[id] ?? null) : null,
				);
				return {
					...ungranted(SESSIONS_OWNER),
					session: () => sessionView,
					renameSelf: async ({ title }, ctx) => {
						const previous = (await catalog.get({ id }, ctx)).title;
						await catalog.update({ id, title: cleanTitle(title) }, ctx);
						return { previous };
					},
					// Either field alone updates the entry; the other keeps its value (Nycode Mobile's configure).
					configureSelf: async ({ model, thinkingLevel }, ctx) => {
						await catalog.update(
							{ id, ...(model ? { model } : {}), ...(thinkingLevel ? { thinkingLevel } : {}) },
							ctx,
						);
						return null;
					},
					treeSelf: async ({ main, branches }, ctx) => {
						const current = await catalog.get({ id }, ctx);
						if (current.main !== main || JSON.stringify(current.branches) !== JSON.stringify(branches))
							await catalog.update({ id, main, branches }, ctx);
						return null;
					},
				};
			}
			if (isGuest(principal)) {
				const shared = principal.sessions;
				const sessionsView = deriveTyped(self, [catalog.sessions], ([sessions]) =>
					sessions.filter((s) => Object.hasOwn(shared, s.id) && s.archivedAt === null),
				);
				return { ...ungranted(SESSIONS_OWNER), ...ungranted(SESSIONS_WORKER), sessions: () => sessionsView };
			}
			if (!isOwner(principal)) throw forbidden("sessions are owner-only");
			const lifecycle = self.get(SessionOperations, {});
			const defaultCwd = deriveTyped(
				self,
				[catalog.sessions],
				([sessions]) => sessions.find((session) => session.archivedAt === null)?.cwd ?? homedir(),
			);
			const defaultEnv = deriveTyped(
				self,
				[catalog.sessions],
				([sessions]) => sessions.find((session) => session.archivedAt === null)?.env ?? null,
			);
			return {
				...ungranted(SESSIONS_WORKER),
				sessions: () => catalog.sessions,
				defaultCwd: () => defaultCwd,
				defaultEnv: () => defaultEnv,
				operations: () => lifecycle.operations,
				create: (args, ctx) => lifecycle.create(args, ctx),
				relocate: (target, ctx) => lifecycle.relocate(target, ctx),
				clone: ({ id, copy }, ctx) => lifecycle.clone({ id, copy: copy ?? randomUUID() }, ctx),
				fork: ({ copy, ...from }, ctx) => lifecycle.fork({ ...from, copy: copy ?? randomUUID() }, ctx),
				rename: async ({ id, title }, ctx) => {
					const clean = cleanTitle(title);
					if (!clean || clean.length > MAX_TITLE) throw new Error(`The title must be 1–${MAX_TITLE} characters`);
					await catalog.update({ id, title: clean }, ctx);
					return null;
				},
				pin: async ({ id, pinned }, ctx) => {
					await catalog.update({ id, pinned }, ctx);
					return null;
				},
				archive: (args, ctx) => lifecycle.archive(args, ctx),
				restore: (args, ctx) => lifecycle.restore(args, ctx),
				dismissOperation: (args, ctx) => lifecycle.dismiss(args, ctx),
			};
		},
		{
			admit: grantBy((principal) =>
				isOwner(principal) ? ["owner"] : isGuest(principal) ? ["guest"] : isWorker(principal) ? ["worker"] : [],
			),
		},
	);
});
