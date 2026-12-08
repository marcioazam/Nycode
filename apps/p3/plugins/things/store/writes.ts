// The store's writes inside a transaction (`Writes`, the class below), with the helpers they share: a new
// workspace's rows (`putWorkspace`, the root's making in `store.ts` included), a path as text, the party a maker's
// grant names. Split from `store.ts` (the serving) by responsibility: everything here runs inside the write's
// transaction; none of it checks a caller (server code).

import { and, eq, invalid, query, type TableItem, type Tx } from "@nycode/p3/v1";
import type { Touched } from "../access/access.ts";
import { audienceOf, isFor, makeTickFor } from "../access/rules.ts";
import type { GrantInput } from "../contract.server.ts";
import {
	type Item,
	itemKey,
	kindOfMakeTick,
	MAKE_ANY,
	OPEN,
	type Party,
	partyKey,
	RESERVED,
	type Source,
	sourceKey,
} from "../contract.ts";
import type { DefaultGrants, KindInfo, TickFor } from "../kind/kind.ts";
import { messages } from "../kind/messages.ts";
import { ticksNow } from "../kind/migration.ts";
import { GroupMembers } from "../people/people.ts";
import type { DefaultsChoice } from "../workspace/workspace.ts";
import { THINGS_PLUGIN } from "../workspace/workspaces.ts";
import { type Cleanup, deleteTold } from "./cleanup.ts";
import {
	type Changes,
	Grants,
	Links,
	Switches,
	type Tables,
	Things,
	WorkspaceMembers,
	type WriteTables,
} from "./tables.ts";

/** Puts a new workspace's thing row and line under `parent` (`undefined`: the root), its path the parent's and itself. */
export function putWorkspace(
	tx: Tx,
	t: Tables,
	{
		workspace,
		kind,
		name,
		by,
		showsPeople,
		view,
	}: { workspace: string; kind: string; name: string; by: Source; showsPeople: boolean; view: string },
	parent: { readonly workspace: string; readonly path: readonly string[] } | undefined,
): void {
	tx.put(t.things, {
		thing: workspace,
		kind,
		name,
		view,
		madeBy: by,
		madeByKey: sourceKey(by),
		madeAt: Date.now(),
	});
	const path = [...(parent?.path ?? []), workspace];
	tx.put(t.workspaces, {
		workspace,
		parent: parent?.workspace ?? "",
		showsThings: true,
		showsPeople,
		path,
		pathText: pathTextOf(path),
	});
}

/** A path as text: each id followed by `/`, so a subtree's texts start with its root's (no id holds a `/`). */
function pathTextOf(path: readonly string[]): string {
	return path.map((id) => `${id}/`).join("");
}

/**
 * The party a maker's grant names (item 90): a person, or a session's agent; none for a thing, a provider, a plugin.
 */
function makerParty(by: Source): Party | undefined {
	switch (by.kind) {
		case "person":
			return { kind: "person", person: by.person };
		case "agent":
			return { kind: "agent", session: by.session };
		default:
			return undefined;
	}
}

/** The store's writes inside a transaction: each says what it touched; none checks a caller (server code). */
export class Writes {
	readonly #t: WriteTables;
	readonly #kinds: () => ReadonlyMap<string, TableItem<KindInfo>>;
	readonly #cleanup: Cleanup;

	constructor(t: WriteTables, kinds: () => ReadonlyMap<string, TableItem<KindInfo>>, cleanup: Cleanup) {
		this.#t = t;
		this.#kinds = kinds;
		this.#cleanup = cleanup;
	}

	/**
	 * Thing `thing` of `kind` linked in `workspace`: its row, the link with the default grants, every tick for its
	 * maker.
	 */
	async make(
		tx: Tx,
		touched: Touched,
		{
			thing,
			kind,
			name,
			workspace,
			by,
			defaults,
			view = "",
		}: {
			thing: string;
			kind: string;
			name: string;
			workspace: string;
			by: Source;
			defaults?: DefaultsChoice;
			view?: string;
		},
	): Promise<null> {
		const item = this.#kind(kind);
		if (item.value.workspace !== "no") throw invalid("args", `things: a ${kind} is made with createWorkspace`);
		await this.mustBeWorkspace(tx, workspace);
		tx.put(this.#t.things, { thing, kind, name, view, madeBy: by, madeByKey: sourceKey(by), madeAt: Date.now() });
		this.#linked(tx, workspace, thing, item, item.value.defaultGrants, defaults);
		this.#giveMaker(tx, workspace, thing, item, by, []);
		touched.workspaces.add(workspace);
		return null;
	}

	/**
	 * Workspace `thing` of workspace kind `kind` under `parent` (never a leaf), its kind's `create` hook already run:
	 * its thing row and line (its path the parent's and itself); its maker's every tick and `MAKE_ANY` at itself and
	 * its maker put in (items 88, 90, 115); a leaf's agent put in (`agent/<id>`: its session's agent is present there);
	 * its default grants at itself (the hook's answer's, else the kind's; without those `defaults` removes).
	 */
	async workspace(
		tx: Tx,
		touched: Touched,
		args: {
			thing: string;
			kind: string;
			name: string;
			parent: string;
			by: Source;
			showsPeople: boolean;
			view: string;
			defaultGrants: DefaultGrants | undefined;
			defaults: DefaultsChoice | undefined;
		},
	): Promise<null> {
		const { thing, kind, name, parent, by, showsPeople } = args;
		const item = this.#kind(kind);
		if (item.value.workspace === "no") throw invalid("args", `things: a ${kind} is no workspace kind`);
		const above = await tx.get(this.#t.workspaces, { workspace: parent });
		if (above === undefined) throw invalid("args", `things: no workspace ${parent}`);
		// Only a plain workspace holds workspaces; one whose kind no plugin registers now (a session's while its plugin
		// reloads) may be a leaf, so it holds none either.
		const aboveKind = (await tx.get(this.#t.things, { thing: parent }))?.kind;
		if (aboveKind === undefined || this.#kinds().get(aboveKind)?.value.workspace !== "plain") {
			throw invalid("args", `things: ${parent} holds no workspaces (a leaf, or of a kind not registered)`, {
				message: messages.message("leafHoldsNoWorkspaces"),
			});
		}
		putWorkspace(tx, this.#t, { workspace: thing, kind, name, by, showsPeople, view: args.view }, above);
		const maker = makerParty(by);
		if (maker !== undefined) {
			this.#member(tx, touched, thing, maker, by);
			this.#giveMaker(tx, thing, thing, item, by, [MAKE_ANY]);
		}
		if (item.value.workspace === "leaf") {
			this.#member(tx, touched, thing, { kind: "agent", session: thing }, { kind: "plugin", plugin: THINGS_PLUGIN });
		}
		this.#defaults(tx, thing, thing, item, args.defaultGrants ?? item.value.defaultGrants, args.defaults);
		touched.workspaces.add(thing);
		touched.presence.add(thing);
		touched.lines.add(parent);
		return null;
	}

	/**
	 * Cuts workspace `workspace`'s line (not Nycode's) and keeps its removal due (`Removing`): from this commit on its
	 * subtree gives nothing; the rest is `clear`ed in the background. Answers its path text (`undefined`: no such line).
	 */
	async cut(tx: Tx, touched: Touched, workspace: string): Promise<string | undefined> {
		const line = await tx.get(this.#t.workspaces, { workspace });
		if (line === undefined) return undefined;
		if (line.parent === "") throw invalid("args", "things: Nycode is never removed");
		tx.delete(this.#t.workspaces, { workspace });
		tx.put(this.#t.removing, { workspace, pathText: line.pathText });
		touched.workspaces.add(workspace);
		touched.presence.add(workspace);
		touched.lines.add(line.parent);
		return line.pathText;
	}

	/**
	 * Clears workspace `workspace` (cut, or below a cut line): its own groups and invite links, its links (a thing
	 * linked nowhere else goes, with its delete hook), every grant, switch and member written there, the entries naming
	 * a leaf's agent elsewhere, its line and its thing (a source too: its kind's delete hook pending); its `Gone` row put
	 * (its kinds are told). Safe to repeat.
	 */
	async clear(tx: Tx, touched: Changes, workspace: string): Promise<void> {
		const t = this.#t;
		// Reads first: Chord refuses a `get` on a table after a `deleteWhere` on it in the same transaction.
		const row = await tx.get(t.things, { thing: workspace });
		const going = [];
		for await (const link of tx.rows(
			t.links,
			query(Links).where((l) => eq(l.workspace, workspace)),
		)) {
			if (await this.#linkedOnlyIn(tx, workspace, link.thing)) going.push(link);
		}
		// Its own groups and invite links; the cleanup's last step counts what is written here as gone.
		await this.#cleanup.retireWorkspace(tx, touched, workspace);
		for (const { thing, of } of going) await this.removeThing(tx, touched, thing, of);
		tx.deleteWhere(t.links, (l) => eq(l.workspace, workspace));
		tx.deleteWhere(t.grants, (g) => eq(g.workspace, workspace));
		tx.deleteWhere(t.switches, (w) => eq(w.workspace, workspace));
		tx.deleteWhere(t.workspaceMembers, (m) => eq(m.workspace, workspace));
		const agent = partyKey({ kind: "agent", session: workspace });
		// Its agent put in elsewhere goes too: who is present there changed (an open People list there follows).
		const agentIn = new Set<string>();
		await deleteTold(tx, t.workspaceMembers, WorkspaceMembers, (m) => eq(m.partyKey, agent), agentIn, "workspace");
		for (const other of agentIn) {
			touched.workspaces.add(other);
			touched.presence.add(other);
		}
		if (agentIn.size > 0) touched.members.add(agent);
		await deleteTold(tx, t.grants, Grants, (g) => eq(g.partyKey, agent), touched.workspaces, "workspace");
		// What other workspaces wrote about it: rows withholding its own thing below it are gone with the subtree, but
		// switches on its agent elsewhere (index `by_item`) are not, nor those on it and rows naming it as a thing
		// (`by_thing`: its removal as a thing below).
		const switched = new Set<string>();
		await deleteTold(tx, t.switches, Switches, (w) => eq(w.itemKey, agent), switched, "workspace");
		for (const other of switched) {
			touched.workspaces.add(other);
			// A switch on its agent was about who is present there.
			touched.presence.add(other);
		}
		tx.delete(t.workspaces, { workspace });
		if (row !== undefined) await this.removeThing(tx, touched, workspace, row.kind);
		tx.put(t.gone, { workspace });
		touched.workspaces.add(workspace);
		touched.presence.add(workspace);
	}

	/** The thing of `kind` that `by` made, if any (a plugin's one thing: `ensure`). */
	async one(tx: Tx, kind: string, by: Source): Promise<string | undefined> {
		const key = sourceKey(by);
		const mine = query(Things).where((r) => and(eq(r.madeByKey, key), eq(r.kind, kind)));
		return (await tx.page(this.#t.things, mine, 1)).items[0]?.thing;
	}

	/** `make`, unless `by` made a thing of `kind` meanwhile: answers the thing that stands. */
	async makeOne(
		tx: Tx,
		touched: Touched,
		args: { thing: string; kind: string; name: string; workspace: string; by: Source },
	): Promise<string> {
		const found = await this.one(tx, args.kind, args.by);
		if (found !== undefined) return found;
		await this.make(tx, touched, args);
		return args.thing;
	}

	/**
	 * Links `thing` into `workspace` with its kind's default grants (once; a kind of `workspaces: "one"` once at all),
	 * without those `defaults` removes (item 93). A workspace is placed by its parent, never linked.
	 */
	async link(
		tx: Tx,
		touched: Touched,
		{ workspace, thing, defaults }: { workspace: string; thing: string; defaults?: DefaultsChoice },
	): Promise<null> {
		const row = await tx.get(this.#t.things, { thing });
		if (row === undefined) throw invalid("args", `things: no thing ${thing}`);
		const item = this.#kind(row.kind);
		if (item.value.workspace !== "no")
			throw invalid("args", "things: a workspace is placed by its parent, never linked");
		await this.mustBeWorkspace(tx, workspace);
		if ((await tx.get(this.#t.links, { workspace, thing })) !== undefined) return null;
		const elsewhere = await tx.page(
			this.#t.links,
			query(Links).where((l) => eq(l.thing, thing)),
			1,
		);
		if (item.value.workspaces === "one" && elsewhere.items.length > 0) {
			throw invalid("args", `things: a ${row.kind} is linked in one workspace only`);
		}
		this.#linked(tx, workspace, thing, item, item.value.defaultGrants, defaults);
		touched.workspaces.add(workspace);
		return null;
	}

	/** Unlinks `thing` and what `workspace` wrote for it (R15); with its last link the thing goes. */
	async unlink(tx: Tx, touched: Changes, { workspace, thing }: { workspace: string; thing: string }): Promise<null> {
		const link = await tx.get(this.#t.links, { workspace, thing });
		if (link === undefined) return null;
		tx.deleteWhere(this.#t.grants, (g) => and(eq(g.workspace, workspace), eq(g.thing, thing)));
		tx.delete(this.#t.links, { workspace, thing });
		touched.workspaces.add(workspace);
		if (await this.#linkedOnlyIn(tx, workspace, thing)) await this.removeThing(tx, touched, thing, link.of);
		return null;
	}

	/** Whether `thing` is linked nowhere but in `workspace` (index `by_thing`): with that link it goes. */
	async #linkedOnlyIn(tx: Tx, workspace: string, thing: string): Promise<boolean> {
		const links = await tx.page(
			this.#t.links,
			query(Links).where((l) => eq(l.thing, thing)),
			2,
		);
		return links.items.every((other) => other.workspace === workspace);
	}

	/**
	 * Removes `thing`: its links, grants and switches wherever written, its row; its kind's `delete` hook is pending
	 * (`lifecycle.ts`), and runs after the commit.
	 */
	async removeThing(tx: Tx, touched: Changes, thing: string, kind: string): Promise<null> {
		const t = this.#t;
		const item = itemKey({ kind: "thing", thing });
		await deleteTold(tx, t.links, Links, (l) => eq(l.thing, thing), touched.workspaces, "workspace");
		await deleteTold(tx, t.grants, Grants, (g) => eq(g.thing, thing), touched.workspaces, "workspace");
		await deleteTold(tx, t.switches, Switches, (w) => eq(w.itemKey, item), touched.workspaces, "workspace");
		// A thing is a source (a share, a bot): what it wrote, the groups it manages and the persons it made go with it,
		// in this commit (the cleanup, people.md §7); its rows deleted above count as gone.
		touched.retiring.things.add(thing);
		await this.#cleanup.deleteEverythingFrom(tx, touched, sourceKey({ kind: "thing", thing }));
		tx.delete(this.#t.things, { thing });
		tx.put(this.#t.pending, { thing, kind });
		touched.retired.push({ thing, kind });
		return null;
	}

	/**
	 * Changes a thing's name and its own default view (`""`: the kind's); a workspace renamed is touched (the index
	 * keeps its name for the lists), nothing else.
	 */
	async configure(
		tx: Tx,
		touched: Touched,
		thing: string,
		name: string | undefined,
		view: string | undefined,
	): Promise<null> {
		if ((await tx.get(this.#t.things, { thing })) === undefined) throw invalid("args", `things: no thing ${thing}`);
		if (name !== undefined) touched.things.add(thing);
		if (name !== undefined && (await tx.get(this.#t.workspaces, { workspace: thing })) !== undefined)
			touched.workspaces.add(thing);
		tx.update(
			this.#t.things,
			{ thing },
			{ ...(name === undefined ? {} : { name }), ...(view === undefined ? {} : { view }) },
		);
		return null;
	}

	/** Sets or removes (`shown` left out) the switch for `item` in `workspace`. */
	async setSwitch(
		tx: Tx,
		touched: Touched,
		{ workspace, item, shown }: { workspace: string; item: Item; shown?: boolean },
	): Promise<null> {
		await this.mustBeWorkspace(tx, workspace);
		if (shown === undefined) tx.delete(this.#t.switches, { workspace, itemKey: itemKey(item) });
		else tx.put(this.#t.switches, { workspace, itemKey: itemKey(item), item, shown });
		touched.workspaces.add(workspace);
		if (item.kind === "party") touched.presence.add(workspace);
		return null;
	}

	/** Sets a workspace's defaults for things and people from above. */
	async setDefaults(
		tx: Tx,
		touched: Touched,
		{ workspace, showsThings, showsPeople }: { workspace: string; showsThings?: boolean; showsPeople?: boolean },
	): Promise<null> {
		await this.mustBeWorkspace(tx, workspace);
		tx.update(
			this.#t.workspaces,
			{ workspace },
			{
				...(showsThings === undefined ? {} : { showsThings }),
				...(showsPeople === undefined ? {} : { showsPeople }),
			},
		);
		touched.workspaces.add(workspace);
		if (showsPeople !== undefined) touched.presence.add(workspace);
		return null;
	}

	/**
	 * Writes `source`'s grant rows, each at its kind's ticks version now; one without `gives` is removed, whatever its
	 * tick. A written row's tick is one its kind has or `OPEN` (no other reserved tick, item 113); a giving one only
	 * where the thing is linked (R15), given only to whom it is for (R2).
	 */
	async setGrants(
		tx: Tx,
		touched: Touched,
		{ source, grants }: { source: Source; grants: GrantInput[] },
	): Promise<null> {
		const upgraded = new Set<string>();
		for (const { workspace, thing, party, tick, gives } of grants) {
			// A row is written only in a workspace that stands (none in a removed one); removing one needs no line.
			if (gives !== undefined) await this.mustBeWorkspace(tx, workspace);
			const link = await tx.get(this.#t.links, { workspace, thing });
			// A workspace's own grants are written at itself (item 88): there it is as linked.
			const own = thing === workspace;
			if (gives === true && link === undefined && !own) {
				throw invalid("args", `things: ${thing} is not linked in ${workspace}: ticks are given where it is`, {
					message: messages.message("belowLink"),
				});
			}
			const kind = link?.of ?? (await tx.get(this.#t.things, { thing }))?.kind;
			if (kind === undefined) throw invalid("args", `things: no thing ${thing}`);
			const info = this.#kind(kind).value;
			const forWhom = this.#forOf(info, own, tick);
			// A row is removed whatever its tick (one the kind lost too); written, its tick must be the kind's, `OPEN`, or
			// on a workspace's own grants a Make tick; one naming a kind no plugin registers now is kept and ignored
			// (decisions 82, 91, 114; main session, round 2).
			if (gives !== undefined && tick !== OPEN && forWhom === undefined && !this.#unknownMake(info, own, tick)) {
				throw invalid("args", `things: ${kind} has no tick ${tick}`);
			}
			// "No access" on a workspace's own thing takes a person, a group or one agent out (round 1); everyone here
			// and the agents leave a workspace through the people switches and defaults instead (round 2).
			if (own && tick === OPEN && gives === false && (party.kind === "everyone" || party.kind === "agents")) {
				throw invalid("args", `things: No access on ${workspace} is not for ${party.kind}`, {
					message: messages.message("noAccessForAll"),
				});
			}
			if (gives === true && forWhom !== undefined && !isFor(forWhom, audienceOf(party.kind))) {
				throw invalid("args", `things: ${tick} of ${kind} cannot be given to ${partyKey(party)}`, {
					message: messages.message("tickNotFor", tick, partyKey(party)),
				});
			}
			const key = { workspace, thing, partyKey: partyKey(party), tick, sourceKey: sourceKey(source) };
			// The source's older rows for the party, written back at the kind's ticks version first (item 105), so the
			// edit names the ticks as they read now; once per thing and party in one write (a Map key, built once).
			const at = `${workspace}\n${thing}\n${key.partyKey}`;
			if (!upgraded.has(at)) {
				upgraded.add(at);
				await this.#upgrade(tx, key, info);
			}
			if (gives === undefined) tx.delete(this.#t.grants, key);
			else this.#grant(tx, workspace, thing, party, source, tick, gives, info.ticksVersion);
			touched.workspaces.add(workspace);
			// "No access" on a workspace's own thing takes its party out of the workspace: a change of who is there.
			if (own && tick === OPEN) touched.presence.add(workspace);
		}
		return null;
	}

	/**
	 * Writes back the rows of `key`'s source for its party on its thing in its workspace that are at an older ticks
	 * version than `info`'s, planned from the rows as they are: the named ticks of one `gives` value and version migrate
	 * together (`ticksNow`; a group of reserved ticks only, `OPEN`, never calls the migration), reserved ticks stay as
	 * they are. Every converted row goes first, then the outputs are put at the version now; where a given and a
	 * withheld output meet at one tick it stays withheld, as the index reads them (a row's key has no `gives`, so only
	 * one can stand). Rows that cannot be read now (a migration that throws, a newer version) are left as they are. An
	 * output meeting a row of its tick that stays (at the version now, or one that cannot be read) is not put, unless
	 * it withholds what that row gives.
	 */
	async #upgrade(
		tx: Tx,
		key: { workspace: string; thing: string; partyKey: string; sourceKey: string },
		info: KindInfo,
	): Promise<void> {
		const { workspace, thing, partyKey: party, sourceKey: source } = key;
		const mine = query(Grants).where((g) =>
			and(eq(g.workspace, workspace), eq(g.thing, thing), eq(g.partyKey, party), eq(g.sourceKey, source)),
		);
		const rows = [];
		for await (const row of tx.rows(this.#t.grants, mine)) rows.push(row);
		const current = new Map(
			rows.filter((row) => row.ticksVersion === info.ticksVersion).map((row) => [row.tick, row]),
		);
		const older = new Map<string, typeof rows>();
		for (const row of rows) {
			if (row.ticksVersion === info.ticksVersion) continue;
			const key = `${row.gives}\n${row.ticksVersion}`;
			const group = older.get(key);
			if (group === undefined) older.set(key, [row]);
			else group.push(row);
		}
		const outputs = new Map<string, (typeof rows)[number]>();
		const unreadable = new Map<string, (typeof rows)[number]>();
		for (const group of older.values()) {
			const first = group[0]!;
			const named = group.filter(({ tick }) => !tick.startsWith(RESERVED)).map(({ tick }) => tick);
			let now: readonly string[];
			try {
				now = named.length === 0 ? [] : ticksNow(info, named, first.ticksVersion);
			} catch {
				for (const row of group) unreadable.set(row.tick, row);
				continue;
			}
			const reserved = group.filter(({ tick }) => tick.startsWith(RESERVED)).map(({ tick }) => tick);
			for (const row of group)
				tx.delete(this.#t.grants, { workspace, thing, partyKey: party, tick: row.tick, sourceKey: source });
			for (const tick of [...now, ...reserved]) {
				const before = outputs.get(tick);
				if (before === undefined || (before.gives && !first.gives))
					outputs.set(tick, { ...first, tick, ticksVersion: info.ticksVersion });
			}
		}
		for (const [tick, row] of outputs) {
			// A row of the tick there already (at the version now, or one that cannot be read) stays, unless the output
			// withholds what it gives: withheld wins, as the index reads them.
			const there = current.get(tick) ?? unreadable.get(tick);
			if (there !== undefined && (row.gives || !there.gives)) continue;
			tx.put(this.#t.grants, row);
		}
	}

	/**
	 * One checkbox (item 112): every row of `party`'s `tick` on `thing` written in `workspace`, whatever its source, goes;
	 * then `source`'s one row, if `gives` says one (checked as `setGrants` checks it).
	 */
	async setTick(
		tx: Tx,
		touched: Touched,
		args: { workspace: string; thing: string; party: Party; tick: string; gives?: boolean; source: Source },
	): Promise<null> {
		const { workspace, thing, party, tick, gives, source } = args;
		const key = partyKey(party);
		// Every source's rows of the party written back at the kind's ticks version first (item 105): a row written at
		// an older version under another name (`draw`, read now as `paint`) is the same cell, and goes with it.
		const kind =
			(await tx.get(this.#t.links, { workspace, thing }))?.of ?? (await tx.get(this.#t.things, { thing }))?.kind;
		const info = kind === undefined ? undefined : this.#kinds().get(kind)?.value;
		if (info !== undefined) {
			const theirs = query(Grants).where((g) =>
				and(eq(g.workspace, workspace), eq(g.thing, thing), eq(g.partyKey, key)),
			);
			const sources = new Set<string>();
			for await (const row of tx.rows(this.#t.grants, theirs))
				if (row.ticksVersion !== info.ticksVersion) sources.add(row.sourceKey);
			for (const sourceKey of sources) await this.#upgrade(tx, { workspace, thing, partyKey: key, sourceKey }, info);
		}
		tx.deleteWhere(this.#t.grants, (g) =>
			and(eq(g.workspace, workspace), eq(g.thing, thing), eq(g.partyKey, key), eq(g.tick, tick)),
		);
		touched.workspaces.add(workspace);
		if (thing === workspace && tick === OPEN) touched.presence.add(workspace);
		if (gives === undefined) return null;
		return this.setGrants(tx, touched, { source, grants: [{ workspace, thing, party, tick, gives }] });
	}

	/** Puts a person, a group or a session's agent into a workspace. */
	async putParty(
		tx: Tx,
		touched: Touched,
		{ workspace, party, source }: { workspace: string; party: Party; source: Source },
	): Promise<null> {
		if (party.kind === "everyone" || party.kind === "agents") {
			throw invalid("args", `things: ${party.kind} is no party one puts in`);
		}
		await this.mustBeWorkspace(tx, workspace);
		this.#member(tx, touched, workspace, party, source);
		return null;
	}

	/** The link of `thing` in `workspace`, with default grants `granted` (without those `defaults` removes). */
	#linked(
		tx: Tx,
		workspace: string,
		thing: string,
		item: TableItem<KindInfo>,
		granted: DefaultGrants,
		defaults: DefaultsChoice | undefined,
	): void {
		tx.put(this.#t.links, { workspace, thing, of: item.value.name });
		this.#defaults(tx, workspace, thing, item, granted, defaults);
	}

	/**
	 * Default grants `granted` of `item`'s kind on `thing` in `workspace` (source: the kind's plugin, item 93), each
	 * party's without the ticks `defaults` names (`OPEN` stands for a default of none); a removed tick the offer does
	 * not have is ignored, so what the person saw (the kind's declared defaults) and what is offered (its create hook's
	 * answer) may differ.
	 */
	#defaults(
		tx: Tx,
		workspace: string,
		thing: string,
		item: TableItem<KindInfo>,
		granted: DefaultGrants,
		defaults: DefaultsChoice | undefined,
	): void {
		const source: Source = { kind: "plugin", plugin: item.plugin };
		const parties = [
			[{ kind: "everyone" }, granted.everyone, defaults?.without.everyone],
			[{ kind: "agents" }, granted.agents, defaults?.without.agents],
		] as const;
		for (const [party, ticks, removed] of parties) {
			if (ticks === undefined) continue;
			const offered = ticks.length === 0 ? [OPEN] : ticks;
			const written = removed === undefined ? offered : offered.filter((tick) => !removed.includes(tick));
			for (const tick of written) {
				// What a workspace kind's defaults or its create hook's answer name is checked as a written grant is (93,
				// 114): a tick of the kind for that party, `OPEN`, or on a workspace's own thing a Make tick of a
				// registered kind its makers let that party make.
				const own = thing === workspace;
				const forWhom = this.#forOf(item.value, own, tick);
				const known = forWhom !== undefined || !this.#unknownMake(item.value, own, tick);
				if (tick !== OPEN && known && !isFor(forWhom, audienceOf(party.kind))) {
					throw invalid("args", `things: ${item.value.name}'s default ${tick} cannot be given to ${party.kind}`);
				}
				this.#grant(tx, workspace, thing, party, source, tick, true, item.value.ticksVersion);
			}
		}
	}

	/**
	 * Whether `tick` is a Make tick on a workspace's own thing that names a kind no plugin registers now: kept and
	 * ignored, never refused (decisions 82, 91, 114).
	 */
	#unknownMake(info: KindInfo, own: boolean, tick: string): boolean {
		const made = kindOfMakeTick(tick);
		return own && info.workspace !== "no" && made !== undefined && made !== "*" && !this.#kinds().has(made);
	}

	/**
	 * Whom `tick` is for on a thing of kind `info` (`own`: the workspace's own thing): a tick of the kind's, or on a
	 * workspace's own thing a Make tick, for whom its kind's makers let make (item 114); `undefined`: no such tick.
	 */
	#forOf(info: KindInfo, own: boolean, tick: string): TickFor | undefined {
		const made = kindOfMakeTick(tick);
		if (made === undefined) return info.ticks.find(({ name }) => name === tick)?.for;
		return own && info.workspace !== "no"
			? makeTickFor(made, (kind) => this.#kinds().get(kind)?.value.makers)
			: undefined;
	}

	/**
	 * Its maker's grant on a new thing (item 90): every tick of the kind for the maker's audience and `extra` (a
	 * workspace's `MAKE_ANY`), at `workspace`, the maker its source; none for a maker that is no party (a plugin).
	 */
	#giveMaker(
		tx: Tx,
		workspace: string,
		thing: string,
		item: TableItem<KindInfo>,
		by: Source,
		extra: readonly string[],
	): void {
		const maker = makerParty(by);
		if (maker === undefined) return;
		const ticks = item.value.ticks.filter((tick) => isFor(tick.for, audienceOf(maker.kind))).map((tick) => tick.name);
		this.#give(tx, workspace, thing, maker, by, [...ticks, ...extra], item.value.ticksVersion);
	}

	/**
	 * Puts `party` into `workspace` (`source` did), telling the index and the lists that read where the party is put in
	 * (a held Roots learns of a workspace made for its person).
	 */
	#member(tx: Tx, touched: Touched, workspace: string, party: Party, source: Source): void {
		touched.workspaces.add(workspace);
		touched.presence.add(workspace);
		touched.members.add(partyKey(party));
		tx.put(this.#t.workspaceMembers, {
			workspace,
			partyKey: partyKey(party),
			party,
			source,
			sourceKey: sourceKey(source),
		});
	}

	/** Gives `party` `ticks` (none: `OPEN`, item 113) on `thing` in `workspace`: one row each. */
	#give(
		tx: Tx,
		workspace: string,
		thing: string,
		party: Party,
		source: Source,
		ticks: readonly string[],
		ticksVersion: number,
	): void {
		for (const tick of ticks.length === 0 ? [OPEN] : ticks) {
			this.#grant(tx, workspace, thing, party, source, tick, true, ticksVersion);
		}
	}

	/** Puts one grant row, its tick written at the kind's ticks version `ticksVersion` (item 105). */
	#grant(
		tx: Tx,
		workspace: string,
		thing: string,
		party: Party,
		source: Source,
		tick: string,
		gives: boolean,
		ticksVersion: number,
	): void {
		tx.put(this.#t.grants, {
			workspace,
			thing,
			partyKey: partyKey(party),
			party,
			tick,
			gives,
			ticksVersion,
			source,
			sourceKey: sourceKey(source),
		});
	}

	/** Kind `kind` as registered; `invalid` for one no plugin registers. */
	#kind(kind: string): TableItem<KindInfo> {
		const item = this.#kinds().get(kind);
		if (item === undefined) throw invalid("args", `things: no kind ${kind}`);
		return item;
	}

	/** Throws (`invalid`) unless `workspace` exists, as `tx` sees it. */
	async mustBeWorkspace(tx: Tx, workspace: string): Promise<void> {
		if (!(await this.isWorkspace(tx, workspace))) throw invalid("args", `things: no workspace ${workspace}`);
	}

	/** Whether `workspace` exists, as `tx` sees it. */
	async isWorkspace(tx: Tx, workspace: string): Promise<boolean> {
		return (await tx.get(this.#t.workspaces, { workspace })) !== undefined;
	}

	/** Whether `party` has an entry of its own in `workspace`, of any source. */
	async isPutIn(tx: Tx, workspace: string, party: Party): Promise<boolean> {
		return (await tx.get(this.#t.workspaceMembers, { workspace, partyKey: partyKey(party) })) !== undefined;
	}

	/**
	 * Whether `by` may change `group`'s members: server code (a plugin, a thing, a provider) always; a person with the
	 * owner flag or the group's own tick (themself or a group of theirs named), on a group people manage only.
	 */
	async mayChange(tx: Tx, group: string, by: Source): Promise<boolean> {
		if (by.kind !== "person" && by.kind !== "agent") return true;
		const row = await tx.get(this.#t.groups, { group });
		if (row?.managedBy.kind !== "people" || by.kind === "agent") return false;
		if ((await tx.get(this.#t.persons, { person: by.person }))?.owner === 1) return true;
		const keys = [partyKey({ kind: "person", person: by.person })];
		const mine = query(GroupMembers).where((m) => eq(m.person, by.person));
		for await (const { group: of } of tx.rows(this.#t.groupMembers, mine))
			keys.push(partyKey({ kind: "group", group: of }));
		for (const key of keys)
			if ((await tx.get(this.#t.groupManagers, { group, partyKey: key })) !== undefined) return true;
		return false;
	}
}
