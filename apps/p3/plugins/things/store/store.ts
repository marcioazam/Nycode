// The things store (`ThingsStore`): the only writer of the things plugin's tables (data model F: on disk only what
// people set), their named queries (`queries.ts`), every write, and the access index in memory (`access.ts`), which its object
// owns, reads through the same named queries (`reader.ts`), and hands admissions through `AccessHandles`. Every write
// is one transaction, run one at a time with the index's loads, and followed by the index before the write answers,
// so a caller's next admission sees it; the index and the writes see the kinds as one snapshot, installed in the
// index's queue. A kind's seeded thing (`serveThing`'s `one`) is made here, in Nycode, at the start and again whenever it
// is deleted. The kinds' delete hooks around a thing's life are `lifecycle.ts`'s; the writes on persons and groups
// `people.ts`'s, invite links `invites.ts`'s, the picker `picker.ts`'s, the cleanup when a source goes `cleanup.ts`'s,
// the tables `tables.ts`'s, the writes inside a transaction `writes.ts`'s. The sign-ins of the persons a cleanup took end
// right after its commit, retried at the next start (here).

import {
	type Context,
	type Ctx,
	checkValue,
	eq,
	type FacetHost,
	invalid,
	type P3Principal,
	query,
	reportError,
	type TableItem,
	type Tx,
} from "@nycode/p3/v1";
import { ServerRuntime } from "@nycode/p3/v1/server";
import { SignIns } from "../../sign-in/contract.ts";
import { AccessIndex, type Asks, type Touched } from "../access/access.ts";
import { callerOfKey } from "../access/admission.ts";
import { type Kinds, lookupOf, readerOf } from "../access/reader.ts";
import { AccessHandles, type CreateAnswer, type ThingHook, ThingHooks, ThingsStore } from "../contract.server.ts";
import { type Caller, type Party, partyKey, type Source, sourceKey } from "../contract.ts";
import { type KindInfo, ThingKinds } from "../kind/kind.ts";
import { messages } from "../kind/messages.ts";
import { InviteWrites, type Redeemer } from "../people/invites.ts";
import { openPeopleTables, PeopleWrites, SignOuts } from "../people/people.ts";
import { namesOf, offeredTo, offers, type PickerReads } from "../people/picker.ts";
import { THINGS_PLUGIN, WorkspaceKind } from "../workspace/workspaces.ts";
import { Cleanup } from "./cleanup.ts";
import { Lifecycle, Pending } from "./lifecycle.ts";
import { namedQueries } from "./queries.ts";
import { Gone, Removal, Removing } from "./removal.ts";
import {
	type Changes,
	Grants,
	Links,
	type Retired,
	type Retiring,
	Switches,
	type Tables,
	Things,
	WorkspaceMembers,
	Workspaces,
} from "./tables.ts";
import { putWorkspace, Writes } from "./writes.ts";

/** A write checked first, in the same operation of the index: whether it may run, and what it answers if not. */
type Checked<R> = { allowed(asks: Asks): Promise<boolean>; refused(): R };

/**
 * The picker's check (R18) of a write naming `party` for `caller` in `workspace` (none: server code, or no caller
 * given, checks nothing): refused with `notOffered`.
 */
function checkOf(
	q: PickerReads,
	caller: Caller | undefined,
	workspace: string | undefined,
	party: Party,
	context: Context,
): Checked<null> | undefined {
	if (caller === undefined || caller.kind === "server") return undefined;
	const args = { ...(workspace === undefined ? {} : { workspace }), caller, party };
	return {
		allowed: (asks) => offers(q, asks.offered, args, context),
		refused: () => {
			throw invalid("args", "things: this party is not present where you are", {
				message: messages.message("notOffered"),
			});
		},
	};
}

/** Serves `ThingsStore` on `host`. */
export function serveStore(host: FacetHost<P3Principal>): void {
	host.serve(ThingsStore, (_params, self) => {
		const t = {
			things: self.table(Things),
			workspaces: self.table(Workspaces),
			links: self.table(Links),
			workspaceMembers: self.table(WorkspaceMembers),
			switches: self.table(Switches),
			grants: self.table(Grants),
			...openPeopleTables(self),
		};
		const pending = self.table(Pending);
		const removing = self.table(Removing);
		const gone = self.table(Gone);
		const kinds = self.registry(ThingKinds);
		const hooks = self.registry(ThingHooks);
		// The machine's user names the owner's person at the first start.
		const runtime = self.registry(ServerRuntime);
		const q = namedQueries(self, t);
		const people = new PeopleWrites(t);
		// The kinds as the store's index and writes see them: one snapshot, installed inside the index's queue when the
		// registry changes (`kindsChanged`), so an operation never mixes two generations of a kind.
		let installed: ReadonlyMap<string, TableItem<KindInfo>> | undefined;
		let lookup: Kinds | undefined;
		const kindTable = () => {
			installed ??= kinds.value;
			return installed;
		};
		const kindsNow = () => {
			lookup ??= lookupOf(kindTable());
			return lookup;
		};
		// The grants a kind cannot read, reported once each for this object's life.
		const reported = new Set<string>();
		let index: AccessIndex | undefined;
		// Opened before the store goes live: Nycode exists from the first start on, once; the index works under the
		// attempt's own context. Closed with the attempt: its watchers attach to the next attempt's index.
		self.open(
			async (ctx) => {
				// Nycode and the owner's person exist from the first start on, each made once (a start after the first writes
				// nothing).
				await self.tx(async (tx) => {
					await people.ensureOwner(tx, runtime.value.machine.user);
					return ensureNycode(tx, t);
				}, ctx);
				index = new AccessIndex(readerOf(q, kindsNow, reported), kindsNow, ctx);
				return index;
			},
			(opened) => opened.close(),
		);
		// Only `open` and `attach` reach admissions: writes and the index's other operations stay the store's.
		self.contribute(AccessHandles, {
			get open() {
				return index?.open === true;
			},
			attach: async (workspace, caller, observer, ctx) => index?.attach(workspace, caller, observer, ctx),
			answer: async (workspace, thing, caller, ctx) => index?.answer(workspace, thing, caller, ctx),
			probe: async (probe, observer, ctx) => index?.probe(probe, observer, ctx),
		});
		/**
		 * One write: its transaction under `ctx`, one at a time with the index's work (`AccessIndex.commit`), which
		 * follows it before the write answers; the things it removed then have their kind's delete hook run, and a
		 * removed seeded thing is made again at once.
		 */
		const write = async <R>(
			fn: (tx: Tx, changes: Changes) => Promise<R>,
			ctx: Context,
			checked?: Checked<R>,
		): Promise<R> => {
			const retired: Retired[] = [];
			const signedOut: string[] = [];
			const transaction = (touched: Touched) =>
				self.tx(async (tx) => {
					const retiring: Retiring = {
						sources: new Set(),
						things: new Set(),
						groups: new Set(),
						workspaces: new Set(),
					};
					const changes = { ...touched, retired, signedOut, retiring };
					const result = await fn(tx, changes);
					// The cleanup's last step, once all the write retires is known: the persons its sources made.
					await cleanup.settle(tx, changes);
					return result;
				}, ctx);
			// The store is live while it writes, so its index opened. A checked write is asked in the same operation.
			const result =
				checked === undefined
					? await index!.commit(transaction)
					: await index!.commitIf(checked.allowed, transaction, checked.refused);
			if (signedOut.length > 0 && live !== undefined) void signOut(signedOut, live);
			for (const { thing, kind } of retired) {
				lifecycle.retire(thing, kind);
				if (hooks.value.get(kind)?.value.one !== undefined && live !== undefined) {
					// Made again under the store's own context; a failure is reported where it failed (the next start seeds
					// it).
					seedKind(kind, live).catch(() => {});
				}
			}
			return result;
		};
		const cleanup = new Cleanup(t);
		const writes = new Writes({ ...t, pending, removing, gone }, kindTable, cleanup);
		const removal = new Removal({
			removing,
			gone,
			read: (fn, ctx) => self.tx(fn, ctx),
			under: async (pathPrefix, ctx) => (await q.workspaces.under.page({ pathPrefix }, 1, ctx)).items[0]?.workspace,
			clear: async (workspace, removed, ctx) => {
				await write(async (tx, changes) => {
					await writes.clear(tx, changes, workspace);
					if (removed) tx.delete(removing, { workspace });
					return null;
				}, ctx);
			},
			hooks: () => hooks.value,
		});
		const invites = new InviteWrites(t, people, writes);
		const lifecycle = new Lifecycle({
			table: pending,
			write: (fn, ctx) => write((tx) => fn(tx), ctx),
			// The whole table: what waits for a delete hook is few rows, read at the start and when the hooks change.
			pending: (ctx) =>
				self.tx(async (tx) => {
					const rows = [];
					for await (const row of tx.rows(pending, query(Pending))) rows.push(row);
					return rows;
				}, ctx),
			hooks: () => hooks.value,
		});
		/**
		 * Makes a thing through the create path: the kind's create hook first, under the new id, then one commit (item
		 * 34); `commit` writes it and answers the id that stands (another one's, for a seeded thing made meanwhile).
		 * What the hook prepared for an id that does not stand is cleared durably (`lifecycle.undo`).
		 */
		const make = async (
			args: { kind: string; name: string; workspace: string; by: Source; input?: unknown },
			commit: (tx: Tx, changes: Changes, thing: string, answer: CreateAnswer | undefined) => Promise<string>,
			ctx: Ctx<P3Principal>,
		): Promise<string> => {
			// A trust boundary of the kind's: its input, given or not, is checked against the schema it declared, read
			// from the registry the hook is read from (a kind's plugin reloading: one generation, never the index's).
			const schema = kinds.value.get(args.kind)?.value.input;
			if (schema === undefined) {
				if (args.input !== undefined) throw invalid("args", `things: ${args.kind} takes no input`);
			} else {
				const failed = checkValue(schema, args.input);
				if (failed !== undefined) throw invalid("args", `things: input of ${args.kind}: ${failed}`);
			}
			const thing = crypto.randomUUID();
			// A hook that throws leaves nothing, as no row names the thing yet. A crash between the hook and the commit
			// leaves the kind's content under an id nobody knows (accepted: nothing can reach it).
			const create = hooks.value.get(args.kind)?.value.create;
			const answer =
				(await create?.({ thing, input: args.input, by: args.by, workspace: args.workspace }, ctx)) ?? undefined;
			let made: string;
			try {
				made = await write((tx, changes) => commit(tx, changes, thing, answer), ctx);
			} catch (error) {
				// Only a hook that ran prepared anything to clear.
				if (create !== undefined) await lifecycle.undo(thing, args.kind, ctx);
				throw error;
			}
			if (made !== thing && create !== undefined) await lifecycle.undo(thing, args.kind, ctx);
			return made;
		};
		/** The seeded things being made, by kind: one at a time per kind, a second ask waits for the first. */
		const seeding = new Map<string, Promise<string>>();
		/** The kinds' hooks (one per generation) whose seeding failed and was reported: each is reported once. */
		const failedSeeds = new WeakSet<ThingHook>();
		/**
		 * Kind `kind`'s seeded thing (`serveThing`'s `one`): the one its plugin made, else one made in Nycode through the
		 * create path, with the input of the generation whose hook runs; `invalid` for a kind that asks for none.
		 */
		const seedKind = (kind: string, ctx: Ctx<P3Principal>): Promise<string> => {
			const running = seeding.get(kind);
			if (running !== undefined) return running;
			const seeded = (async () => {
				for (;;) {
					const entry = hooks.value.get(kind);
					if (entry?.value.one === undefined) throw invalid("args", `things: ${kind} has no seeded thing`);
					try {
						const by: Source = { kind: "plugin", plugin: entry.plugin };
						const found = await self.tx((tx) => writes.one(tx, kind, by), ctx);
						if (found !== undefined) return found;
						const workspace = (await self.tx((tx) => rootOf(tx, t), ctx))!;
						// Its plugin reloaded during the reads: asked again of the new generation, so the maker, the input,
						// the schema and the hook `make` reads (at once, before its first wait) are one generation's.
						if (hooks.value.get(kind)?.value !== entry.value) continue;
						const { name, input } = entry.value.one;
						const made = { kind, name, workspace, by };
						return await make(
							{ ...made, input },
							(tx, changes, thing) => writes.makeOne(tx, changes, { ...made, thing }),
							ctx,
						);
					} catch (error) {
						// Reported here only, once per generation of the hooks whose attempt failed; every waiter (a seeding
						// pass, the re-seed after a delete, `ensure`) gets the rejection.
						if (!failedSeeds.has(entry.value)) {
							failedSeeds.add(entry.value);
							reportError(`things: the seeded thing of ${kind}`, error, ctx);
						}
						throw error;
					}
				}
			})();
			seeding.set(kind, seeded);
			void seeded.then(
				() => seeding.delete(kind),
				() => seeding.delete(kind),
			);
			return seeded;
		};
		/**
		 * Every kind that asks for a seeded thing has it, once its kind is registered: at the start, and when the
		 * registries change. A failure is reported once per generation of the kind's hooks; the next start, or the
		 * registries changing, tries again.
		 */
		const seed = async (ctx: Ctx<P3Principal>): Promise<void> => {
			for (const [kind, { value }] of hooks.value) {
				if (value.one === undefined || !kinds.value.has(kind)) continue;
				// A failure is reported where it failed (`seedKind`), once per generation.
				await seedKind(kind, ctx).catch(() => {});
			}
		};
		// The store's own context while it is live: what seeding after a registry change runs under.
		let live: Ctx<P3Principal> | undefined;
		/**
		 * Ends the sign-ins of the removed persons `persons` (their rows in `things.sign-outs`, written in the commit
		 * that removed them), then drops the rows; a failure is reported, and the next start tries again.
		 */
		const signOut = async (persons: readonly string[], ctx: Ctx<P3Principal>): Promise<void> => {
			try {
				await (await ctx.get(SignIns, {})).revokeOf({ persons: [...persons] }, ctx);
				await self.tx(async (tx) => {
					for (const person of persons) tx.delete(t.signOuts, { person });
					return null;
				}, ctx);
			} catch (error) {
				reportError("things: the sign-ins of removed persons; tried again at the next start", error, ctx);
			}
		};
		self.onLive(async (ctx) => {
			live = ctx;
			// The people side starts beside the rest, never before it (it would hold the start of the others).
			await Promise.all([lifecycle.serve(ctx), removal.serve(ctx), seed(ctx), startPeople(ctx)]);
		});
		/**
		 * What the store does about people at its start, in one transaction: the sign-outs still to end are ended (after
		 * it), expired invite links swept.
		 */
		const startPeople = async (ctx: Ctx<P3Principal>): Promise<void> => {
			const left = await self.tx(async (tx) => {
				// The whole table: removed persons whose sign-ins are still to end are few, read at the start only.
				const persons: string[] = [];
				for await (const { person } of tx.rows(t.signOuts, query(SignOuts))) persons.push(person);
				await invites.sweep(tx, Date.now());
				return persons;
			}, ctx);
			if (left.length > 0) void signOut(left, ctx);
		};
		// A plugin loaded, reloaded or removed: the new kinds are installed in the index's queue, ticks expand and
		// migrate anew, every loaded workspace is read again; a kind's hooks back, its waiting deletes run.
		self.on(kinds, async () => {
			const snapshot = kinds.value;
			const install = () => {
				installed = snapshot;
				lookup = undefined;
			};
			if (index === undefined) install();
			else await index.kindsChanged(install);
			if (live !== undefined) await seed(live);
		});
		self.on(hooks, async (_value, ctx) => {
			await lifecycle.resume(ctx);
			await removal.resume(ctx);
			if (live !== undefined) await seed(live);
		});
		return {
			...q,
			create: async ({ defaults, ...args }, ctx) =>
				make(
					args,
					async (tx, changes, thing, answer) => {
						await writes.make(tx, changes, {
							...args,
							thing,
							view: answer?.view ?? "",
							...(defaults === undefined ? {} : { defaults }),
						});
						return thing;
					},
					ctx,
				),
			createWorkspace: async ({ parent, defaults, showsPeople, ...args }, ctx) =>
				make(
					{ ...args, workspace: parent },
					async (tx, changes, thing, answer) => {
						await writes.workspace(tx, changes, {
							...args,
							thing,
							parent,
							// Private wins (main session, round 1): the maker's private choice or the hook's.
							showsPeople: showsPeople !== false && answer?.showsPeople !== false,
							view: answer?.view ?? "",
							defaultGrants: answer?.defaultGrants,
							defaults,
						});
						return thing;
					},
					ctx,
				),
			configure: async ({ thing, name, view, settings }, ctx) => {
				const row = (await q.things.one.page({ thing }, 1, ctx)).items[0];
				if (row === undefined) throw invalid("args", `things: no thing ${thing}`);
				// A trust boundary of the kind's: settings named by its `settings`, each checked against its member's schema.
				const checked = settings === undefined ? undefined : settingsOf(kinds.value.get(row.kind), settings);
				const configure = hooks.value.get(row.kind)?.value.configure;
				if (checked !== undefined && configure === undefined) {
					throw invalid("args", `things: ${row.kind} has no settings to configure`);
				}
				if (name !== undefined || view !== undefined)
					await write(async (tx, touched) => writes.configure(tx, touched, thing, name, view), ctx);
				if (checked !== undefined) await configure!(thing, checked, ctx);
				return null;
			},
			removeWorkspace: async ({ workspace }, ctx) => {
				const pathText = await write((tx, touched) => writes.cut(tx, touched, workspace), ctx);
				if (pathText !== undefined) removal.removed(workspace, pathText);
				return null;
			},
			setTick: (args, ctx) => write((tx, touched) => writes.setTick(tx, touched, args), ctx),
			answerOf: async ({ workspace, thing, caller }, ctx) =>
				(await index!.answer(workspace, thing, callerOfKey(caller), ctx)) ?? null,
			ensure: ({ kind }, ctx) => seedKind(kind, ctx),
			link: (args, ctx) => write((tx, touched) => writes.link(tx, touched, args), ctx),
			unlink: (args, ctx) => write((tx, touched) => writes.unlink(tx, touched, args), ctx),
			rename: ({ thing, name }, ctx) =>
				write(async (tx, touched) => writes.configure(tx, touched, thing, name, undefined), ctx),
			setSwitch: (args, ctx) => write((tx, touched) => writes.setSwitch(tx, touched, args), ctx),
			setDefaults: (args, ctx) => write((tx, touched) => writes.setDefaults(tx, touched, args), ctx),
			setGrants: (args, ctx) => write((tx, touched) => writes.setGrants(tx, touched, args), ctx),
			putParty: ({ caller, ...args }, ctx) =>
				write(
					(tx, touched) => writes.putParty(tx, touched, args),
					ctx,
					checkOf(q, caller, args.workspace, args.party, ctx),
				),
			removeParty: ({ workspace, party }, ctx) =>
				write(async (tx, touched) => {
					tx.delete(t.workspaceMembers, { workspace, partyKey: partyKey(party) });
					touched.workspaces.add(workspace);
					touched.presence.add(workspace);
					touched.members.add(partyKey(party));
					return null;
				}, ctx),
			createPerson: (args, ctx) => write((tx) => people.createPerson(tx, args), ctx),
			renamePerson: ({ person, name }, ctx) => write((tx) => people.renamePerson(tx, person, name), ctx),
			setOwner: (args, ctx) => write((tx, touched) => people.setOwner(tx, touched, args), ctx),
			removePerson: ({ person }, ctx) => write((tx, touched) => cleanup.removePerson(tx, touched, person), ctx),
			makeGroup: (args, ctx) => write((tx) => people.makeGroup(tx, args), ctx),
			renameGroup: ({ group, name }, ctx) => write((tx) => people.renameGroup(tx, group, name), ctx),
			setGroupManagers: ({ group, parties }, ctx) => write((tx) => people.setGroupManagers(tx, group, parties), ctx),
			removeGroup: ({ group }, ctx) => write((tx, touched) => cleanup.removeGroup(tx, touched, group), ctx),
			addToGroup: ({ caller, ...args }, ctx) =>
				write(
					(tx, touched) => people.addToGroup(tx, touched, args),
					ctx,
					checkOf(q, caller, undefined, { kind: "person", person: args.person }, ctx),
				),
			removeFromGroup: (args, ctx) => write((tx, touched) => people.removeFromGroup(tx, touched, args), ctx),
			removeMember: (args, ctx) => write((tx, touched) => people.removeMember(tx, touched, args), ctx),
			machineOwner: async (_args, ctx) => {
				const marked = (await t.marks.get({ bridge: "owner" }, ctx))?.person;
				const [owner] = marked === undefined ? [] : (await q.persons.one.page({ person: marked }, 1, ctx)).items;
				if (owner === undefined) throw invalid("args", "things: the machine's owner is gone");
				return { person: owner.person, name: owner.name };
			},
			picker: async ({ workspace, caller, query: text }, ctx) => {
				const at = workspace === undefined ? {} : { workspace };
				const offered = await offeredTo(q, (...args) => index!.offered(...args), { ...at, caller }, ctx);
				return namesOf(q, offered, text, ctx);
			},
			offers: async ({ workspace, caller, party }, ctx) => {
				const at = workspace === undefined ? {} : { workspace };
				return offers(q, (...args) => index!.offered(...args), { ...at, caller, party }, ctx);
			},
			createInvite: (args, ctx) => write((tx) => invites.create(tx, args), ctx),
			invitation: async ({ secret }, ctx) => invites.invitation(secret, ctx),
			spendInvite: ({ secret }, ctx) => write((tx) => invites.spend(tx, secret), ctx),
			redeemInvite: ({ secret, person, newPerson }, ctx) => {
				if (person !== undefined && newPerson !== undefined)
					throw invalid("args", "things: a link is redeemed for a person or a new one, not both");
				const redeemer: Redeemer =
					person !== undefined
						? { kind: "person", person }
						: { kind: "new", ...(newPerson === undefined ? {} : { person: newPerson }) };
				// The link's maker still has Manage people where it points (checked with the write; the group's own tick
				// is checked in it).
				return write((tx, touched) => invites.redeem(tx, touched, secret, redeemer), ctx, {
					allowed: (asks) => invites.makerMay(secret, asks, ctx),
					refused: () => null,
				});
			},
			deleteEverythingFrom: ({ source }, ctx) =>
				write((tx, touched) => cleanup.deleteEverythingFrom(tx, touched, sourceKey(source)), ctx),
		};
	});
}

/** Makes Nycode, the root workspace, unless it exists. */
async function ensureNycode(tx: Tx, t: Tables): Promise<null> {
	if ((await rootOf(tx, t)) !== undefined) return null;
	const by: Source = { kind: "plugin", plugin: THINGS_PLUGIN };
	putWorkspace(
		tx,
		t,
		{ workspace: crypto.randomUUID(), kind: WorkspaceKind.name, name: "Nycode", by, showsPeople: true, view: "" },
		undefined,
	);
	return null;
}

/** Nycode, the root workspace (none only before the store first opened). */
async function rootOf(tx: Tx, t: Tables): Promise<string | undefined> {
	const roots = query(Workspaces).where((w) => eq(w.parent, ""));
	return (await tx.page(t.workspaces, roots, 1)).items[0]?.workspace;
}

/**
 * The settings `settings` (wire input) of kind `item` as its `configure` hook gets them: an object of its `settings`
 * members, each value checked against the member's schema; `invalid` for anything else.
 */
function settingsOf(item: TableItem<KindInfo> | undefined, settings: unknown): Readonly<Record<string, unknown>> {
	if (item === undefined) throw invalid("args", "things: the thing's kind is not registered");
	const { name, settingsSchemas } = item.value;
	if (typeof settings !== "object" || settings === null || Array.isArray(settings))
		throw invalid("args", `things: settings of ${name} are an object`);
	for (const [member, value] of Object.entries(settings)) {
		const schema = settingsSchemas[member];
		if (schema === undefined) throw invalid("args", `things: ${member} is no setting of ${name}`);
		const failed = checkValue(schema, value);
		if (failed !== undefined) throw invalid("args", `things: ${member} of ${name}: ${failed}`);
	}
	return settings as Record<string, unknown>;
}
