// Every named query of the things store (`ThingsStore`'s `queries` members, `store.ts`): each with the index its
// condition and order search, the key's reads and joins beside it.

import { and, eq, inArray, type P4Principal, prefix, query, type StoreSelf } from "@earendil-works/p4/v1";
import { managedByOf } from "../contract.ts";
import { GroupColumns, GroupMembers, Groups, PersonColumns, Persons } from "../people/people.ts";
import {
	HOME,
	HomeMark,
	Links,
	Secrets,
	Switches,
	type Tables,
	ThingColumns,
	Things,
	TickRows,
	WorkspaceMembers,
	Workspaces,
} from "./tables.ts";

/** Every named query of the store, each with the index its condition and order search. */
export function namedQueries(self: StoreSelf<P4Principal>, t: Tables) {
	return {
		things: self.queries(
			t.things,
			{
				map: ({ thing, kind, name, view, madeBy, madeAt, linkCount }) => ({
					thing,
					kind,
					name,
					view,
					madeBy,
					madeAt,
					linkCount,
				}),
			},
			{
				// The key.
				one: ({ thing }: { thing: string }) => query(Things).where((r) => eq(r.thing, thing)),
				// The key, IN: the things of a list (their kinds and names).
				ofIds: ({ things }: { things: string[] }) => query(Things).where((r) => inArray(r.thing, things)),
				// Index `by_maker`: what a source made of a kind (a one thing: `OneThing`).
				ofMaker: ({ sourceKey, kind }: { sourceKey: string; kind: string }) =>
					query(Things).where((r) => and(eq(r.madeByKey, sourceKey), eq(r.kind, kind))),
			},
		),
		workspaces: self.queries(
			t.workspaces,
			{
				// A workspace's own line: its kind and name are its own (a workspace is no thing).
				map: ({ workspace, kind, name, view, parent, showsThings, showsPeople, path, pathText, archivedAt }) => ({
					workspace,
					kind,
					name,
					view,
					parent,
					showsThings,
					showsPeople,
					path,
					pathText,
					archivedAt,
				}),
			},
			{
				// The key.
				one: ({ workspace }: { workspace: string }) => query(Workspaces).where((w) => eq(w.workspace, workspace)),
				// The key, IN: the lines of a set of workspaces (`Things.archivedOf`'s, and their paths' ancestors).
				ofIds: ({ workspaces }: { workspaces: string[] }) =>
					query(Workspaces).where((w) => inArray(w.workspace, workspaces)),
				// Index `children`: `parent` fixed, in the order of the key.
				children: ({ parent }: { parent: string }) =>
					query(Workspaces)
						.where((w) => eq(w.parent, parent))
						.orderBy((w) => w.workspace, "asc"),
				// Index `under`: the workspaces whose path text starts with `pathPrefix` (a subtree), in its order.
				under: ({ pathPrefix }: { pathPrefix: string }) =>
					query(Workspaces)
						.where((w) => prefix(w.pathText, pathPrefix))
						.orderBy((w) => w.pathText, "asc"),
			},
		),
		links: self.queries(
			t.links,
			{
				// The joined set is `ThingColumns` (the thing's facts that decide no access, decision 176): a link's
				// thing exists.
				map: ({ workspace, thing, of }, partner) => ({
					workspace,
					thing,
					kind: of,
					name: partner.name as string,
					linkCount: partner.linkCount as number,
				}),
			},
			{
				// The key: whether a thing is linked in a workspace.
				one: ({ workspace, thing }: { workspace: string; thing: string }) =>
					query(Links)
						.where((l) => and(eq(l.workspace, workspace), eq(l.thing, thing)))
						.join(ThingColumns, (l) => ({ thing: l.thing })),
				// The key's prefix; each joined with its thing by key.
				here: ({ workspace }: { workspace: string }) =>
					query(Links)
						.where((l) => eq(l.workspace, workspace))
						.join(ThingColumns, (l) => ({ thing: l.thing })),
				// Index `by_thing`: where a thing is linked.
				where: ({ thing }: { thing: string }) =>
					query(Links)
						.where((l) => eq(l.thing, thing))
						.join(ThingColumns, (l) => ({ thing: l.thing })),
			},
		),
		secrets: self.queries(
			t.secrets,
			{
				map: ({ tokenHash, thing, vault, vaultKind, reference }) => ({
					tokenHash,
					thing,
					vault,
					vaultKind,
					reference,
				}),
			},
			{
				one: ({ tokenHash, thing }: { tokenHash: string; thing: string }) =>
					query(Secrets).where((row) => and(eq(row.tokenHash, tokenHash), eq(row.thing, thing))),
				ofThing: ({ thing }: { thing: string }) =>
					query(Secrets)
						.where((row) => eq(row.thing, thing))
						.orderBy((row) => row.tokenHash, "asc"),
			},
		),
		workspaceMembers: self.queries(
			t.workspaceMembers,
			{ map: ({ workspace, party, source }) => ({ workspace, party, source }) },
			{
				// The key's prefix.
				here: ({ workspace }: { workspace: string }) =>
					query(WorkspaceMembers).where((m) => eq(m.workspace, workspace)),
				// Index `archived_party`, in its order: where a party is put in, the live rows first.
				where: ({ partyKey }: { partyKey: string }) =>
					query(WorkspaceMembers)
						.where((m) => eq(m.partyKey, partyKey))
						.orderBy((m) => m.archivedAt, "asc"),
			},
		),
		switches: self.queries(
			t.switches,
			{ map: ({ workspace, item, shown }) => ({ workspace, item, shown }) },
			{
				// The key's prefix.
				here: ({ workspace }: { workspace: string }) => query(Switches).where((w) => eq(w.workspace, workspace)),
			},
		),
		ticks: self.queries(
			t.ticks,
			{
				map: ({ workspace, thing, kind, party, source, tick, gives, version }) => ({
					workspace,
					thing,
					kind,
					version,
					party,
					source,
					tick,
					gives,
				}),
			},
			{
				// The key's prefix: the rows written here, on things and on the workspace itself (item 88).
				here: ({ workspace }: { workspace: string }) => query(TickRows).where((g) => eq(g.workspace, workspace)),
			},
		),
		persons: self.queries(
			t.persons,
			{ map: ({ person, name, owner, madeBy }) => ({ person, name, owner: owner === 1, madeBy }) },
			{
				// The key.
				one: ({ person }: { person: string }) => query(Persons).where((p) => eq(p.person, person)),
				// Index `by_owner`: the persons with the owner flag.
				owners: (_args: Record<never, never>) => query(Persons).where((p) => eq(p.owner, 1)),
				// The key's order, whole: every person (the owner's picker, things-decisions 178).
				all: (_args: Record<never, never>) => query(Persons),
			},
		),
		personNames: self.queries(
			t.persons,
			{ map: ({ person, name }) => ({ person, name }), reads: ["person", "name"] },
			{
				// The key, IN: the persons of a list in one read (`People`: the notes' authors' names).
				ofIds: ({ persons }: { persons: string[] }) => query(Persons).where((p) => inArray(p.person, persons)),
			},
		),
		groups: self.queries(
			t.groups,
			{ map: ({ group, name, managedBy, outside }) => ({ group, name, managedBy, outside }) },
			{
				// The key.
				one: ({ group }: { group: string }) => query(Groups).where((g) => eq(g.group, group)),
				// The key, IN: the groups of a list.
				ofIds: ({ groups }: { groups: string[] }) => query(Groups).where((g) => inArray(g.group, groups)),
				// The key's order, whole: every group (the owner's picker, things-decisions 178).
				all: (_args: Record<never, never>) => query(Groups),
			},
		),
		groupMembersNamed: self.queries(
			t.groupMembers,
			{
				// What `Group.members` shows, as is (the joined set is `PersonColumns`: its `name` is a string).
				map: ({ person, source }, partner) => ({ id: person, name: partner.name as string, source }),
			},
			{
				// The key's prefix, in its order (person, then source); each joined with its person by key.
				ofGroup: ({ group }: { group: string }) =>
					query(GroupMembers)
						.where((m) => eq(m.group, group))
						.join(PersonColumns, (m) => ({ person: m.person })),
			},
		),
		personGroups: self.queries(
			t.groupMembers,
			{
				// What `Person.groups` shows (the joined set is `GroupColumns`: its `name` and `managedByKey` are strings).
				map: ({ group, source }, partner) => ({
					id: group,
					name: partner.name as string,
					managedBy: managedByOf(partner.managedByKey as string),
					source,
				}),
			},
			{
				// Index `by_person`, then the key; each joined with its group by key.
				ofPerson: ({ person }: { person: string }) =>
					query(GroupMembers)
						.where((m) => eq(m.person, person))
						.join(GroupColumns, (m) => ({ group: m.group })),
			},
		),
		groupMembers: self.queries(
			t.groupMembers,
			{
				// The joined set is `GroupColumns`: its `outside` is a boolean.
				map: ({ group, person, source }, partner) => ({ group, person, source, outside: partner.outside === true }),
			},
			{
				// Index `by_person`, then the key; each joined with its group by key (a member of no group: none).
				ofPerson: ({ person }: { person: string }) =>
					query(GroupMembers)
						.where((m) => eq(m.person, person))
						.join(GroupColumns, (m) => ({ group: m.group })),
				// The key's prefix: one person's rows in one group (whether they are in it).
				of: ({ group, person }: { group: string; person: string }) =>
					query(GroupMembers)
						.where((m) => and(eq(m.group, group), eq(m.person, person)))
						.join(GroupColumns, (m) => ({ group: m.group })),
			},
		),
		home: self.queries(
			t.home,
			{ map: ({ app }) => ({ app }), reads: ["app"] },
			{
				// The key: the one row.
				one: (_args: Record<never, never>) => query(HomeMark).where((h) => eq(h.mark, HOME)),
			},
		),
	};
}
