// The store's named queries, each with the index its condition and order search; split from `store.ts`: the
// serving (`store.ts`) opens them on the store's tables, the access index (`reader.ts`) reads through them, and
// the writes never do (they read the tables directly).

import { and, eq, inArray, type P3Principal, prefix, query, type StoreSelf } from "@nycode/p3/v1";
import { GroupColumns, GroupManagers, GroupMembers, Groups, PersonColumns, Persons } from "../people/people.ts";
import { Grants, Links, Switches, type Tables, ThingColumns, Things, WorkspaceMembers, Workspaces } from "./tables.ts";

/** Every named query of the store, each with the index its condition and order search. */
export function namedQueries(self: StoreSelf<P3Principal>, t: Tables) {
	return {
		things: self.queries(
			t.things,
			{
				map: ({ thing, kind, name, view, madeBy, madeAt }) => ({ thing, kind, name, view, madeBy, madeAt }),
			},
			{
				// The key.
				one: ({ thing }: { thing: string }) => query(Things).where((r) => eq(r.thing, thing)),
				// The key, IN: the things of a list (their kinds and names).
				ofIds: ({ things }: { things: string[] }) => query(Things).where((r) => inArray(r.thing, things)),
				// Index `by_maker`: what a source made of a kind (a seeded thing: `OneThing`).
				ofMaker: ({ sourceKey, kind }: { sourceKey: string; kind: string }) =>
					query(Things).where((r) => and(eq(r.madeByKey, sourceKey), eq(r.kind, kind))),
			},
		),
		workspaces: self.queries(
			t.workspaces,
			{
				// The joined set is `ThingColumns`: its `kind` and `name` are strings (a line whose thing is gone: "").
				map: ({ workspace, parent, showsThings, showsPeople, path, pathText }, partner) => ({
					workspace,
					kind: (partner.kind as string | undefined) ?? "",
					name: (partner.name as string | undefined) ?? "",
					parent,
					showsThings,
					showsPeople,
					path,
					pathText,
				}),
			},
			{
				// The key; joined with its thing by key (its kind and name).
				one: ({ workspace }: { workspace: string }) =>
					query(Workspaces)
						.where((w) => eq(w.workspace, workspace))
						.join(ThingColumns, (w) => ({ thing: w.workspace })),
				// Index `children`: `parent` fixed, in the order of the key.
				children: ({ parent }: { parent: string }) =>
					query(Workspaces)
						.where((w) => eq(w.parent, parent))
						.orderBy((w) => w.workspace, "asc")
						.join(ThingColumns, (w) => ({ thing: w.workspace })),
				// Index `under`: the workspaces whose path text starts with `pathPrefix` (a subtree), in its order.
				under: ({ pathPrefix }: { pathPrefix: string }) =>
					query(Workspaces)
						.where((w) => prefix(w.pathText, pathPrefix))
						.orderBy((w) => w.pathText, "asc")
						.join(ThingColumns, (w) => ({ thing: w.workspace })),
			},
		),
		links: self.queries(
			t.links,
			{ map: ({ workspace, thing, of }) => ({ workspace, thing, of }) },
			{
				// The key's prefix.
				here: ({ workspace }: { workspace: string }) => query(Links).where((l) => eq(l.workspace, workspace)),
				// Index `by_thing`: where a thing is linked.
				where: ({ thing }: { thing: string }) => query(Links).where((l) => eq(l.thing, thing)),
			},
		),
		workspaceMembers: self.queries(
			t.workspaceMembers,
			{ map: ({ workspace, party, source }) => ({ workspace, party, source }) },
			{
				// The key's prefix.
				here: ({ workspace }: { workspace: string }) =>
					query(WorkspaceMembers).where((m) => eq(m.workspace, workspace)),
				// Index `by_party`: where a party is put in (a caller's roots).
				where: ({ partyKey }: { partyKey: string }) =>
					query(WorkspaceMembers).where((m) => eq(m.partyKey, partyKey)),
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
		grants: self.queries(
			t.grants,
			{
				map: ({ workspace, thing, party, source, tick, gives, ticksVersion }, partner) => ({
					workspace,
					thing,
					// The joined set is `ThingColumns`: its `kind` is a string.
					kind: partner.kind as string,
					ticksVersion,
					party,
					source,
					tick,
					gives,
				}),
			},
			{
				// The key's prefix; each joined with its thing by key (its kind).
				here: ({ workspace }: { workspace: string }) =>
					query(Grants)
						.where((g) => eq(g.workspace, workspace))
						.join(ThingColumns, (g) => ({ thing: g.thing })),
			},
		),
		persons: self.queries(
			t.persons,
			{ map: ({ person, name, owner, madeBy }) => ({ person, name, owner: owner === 1, madeBy }) },
			{
				// The key.
				one: ({ person }: { person: string }) => query(Persons).where((p) => eq(p.person, person)),
				// The key, IN: the persons of a list (the notes plugin reads its notes' authors' names with it).
				ofIds: ({ persons }: { persons: string[] }) => query(Persons).where((p) => inArray(p.person, persons)),
				// Index `by_owner`: the persons with the owner flag (the owner link signs in as the first).
				owners: (_args: Record<never, never>) => query(Persons).where((p) => eq(p.owner, 1)),
				// The key: every person (the owner's picker).
				all: (_args: Record<never, never>) => query(Persons),
			},
		),
		groups: self.queries(
			t.groups,
			{ map: ({ group, name, managedBy, outside }) => ({ group, name, managedBy, outside }) },
			{
				// The key.
				one: ({ group }: { group: string }) => query(Groups).where((g) => eq(g.group, group)),
				// The key, IN: the groups of a list (their names: the picker's, a caller's roots').
				ofIds: ({ groups }: { groups: string[] }) => query(Groups).where((g) => inArray(g.group, groups)),
				// The key: every group (the owner's picker).
				all: (_args: Record<never, never>) => query(Groups),
			},
		),
		groupManagers: self.queries(
			t.groupManagers,
			{ map: ({ group, party }) => ({ group, party }) },
			{
				// The key's prefix.
				of: ({ group }: { group: string }) => query(GroupManagers).where((m) => eq(m.group, group)),
				// The key, IN: which of `partyKeys` (a caller's person and groups) have the group's own tick.
				among: ({ group, partyKeys }: { group: string; partyKeys: string[] }) =>
					query(GroupManagers)
						.where((m) => and(eq(m.group, group), inArray(m.partyKey, partyKeys)))
						.orderBy((m) => m.partyKey, "asc"),
			},
		),
		groupMembersNamed: self.queries(
			t.groupMembers,
			{
				// The joined set is `PersonColumns`: its `name` is a string.
				map: ({ group, person, source }, partner) => ({ group, person, source, name: partner.name as string }),
			},
			{
				// The key's prefix; each joined with its person by key.
				ofGroup: ({ group }: { group: string }) =>
					query(GroupMembers)
						.where((m) => eq(m.group, group))
						.join(PersonColumns, (m) => ({ person: m.person })),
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
	};
}
