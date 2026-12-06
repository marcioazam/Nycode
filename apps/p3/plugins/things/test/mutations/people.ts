// The mutations against the people domain files (people, Me, the picker, the invites, the groups).

import type { Mutation } from "./mutations.ts";

export const PEOPLE: readonly Mutation[] = [
	// ---- the start's reads in its transaction (ERNDL-1190 landed) ----
	{
		name: "every start makes another owner",
		file: "people/people.ts",
		find: "		if (owners.items.length > 0) return null;\n",
		put: "",
	},
	{
		name: "Me reads no owner flag",
		file: "people/me.ts",
		find: "owner: rows[0]?.owner ?? false,",
		put: "owner: false,",
	},
	{
		name: "OwnerAccess answers anyone about anyone",
		file: "people/me.ts",
		find: 'if (principal.kind === "person" && callerKey(principal) !== caller) {',
		put: "if (false) {",
	},
	{
		name: "the owner's person is named Owner, never after the machine's user",
		file: "people/people.ts",
		find: 'const name = user === "" ? "Owner" :',
		put: 'const name = true ? "Owner" :',
	},
	// ---- the picker's check where the party and the caller meet ----
	{
		name: "the picker's check misses a party put in below where the caller is",
		file: "people/picker.ts",
		find: "if (entry.pathText.startsWith(root.pathText)) meets.add(entry.workspace);",
		put: "if (false) meets.add(entry.workspace);",
	},
	{
		name: "the picker's check misses a party put in above where the caller is",
		file: "people/picker.ts",
		find: "else if (root.pathText.startsWith(entry.pathText)) meets.add(root.workspace);",
		put: "",
	},
	{
		name: "the picker's check ignores the workspace it is used in",
		file: "people/picker.ts",
		find: "if (workspace !== undefined && (await offered(workspace, [], caller, context)).has(key)) return true;",
		put: "",
	},
	// ---- invite links at redemption ----
	{
		name: "a link's maker's Manage people is not checked at redemption",
		file: "people/invites.ts",
		find: 'return answer?.ticks.includes("managePeople") === true;',
		put: "return true;",
	},
	{
		name: "a link's group tick is not checked at redemption",
		file: "people/invites.ts",
		find: 'if (row.group !== "" && !(await this.#places.mayChange(tx, row.group, row.by))) return null;',
		put: "",
	},
	{
		name: "a group not present where the caller is present counts",
		file: "people/group.ts",
		find: "if (present && access.present.has(target)) return true;",
		put: "if (present) return true;",
	},
	{
		name: "expired links are not swept at a new link",
		file: "people/invites.ts",
		find: "\t\tawait this.sweep(tx, now);\n",
		put: "",
	},
	// ---- people (ERNDL-1144) ----
	{
		name: "the picker offers only the workspace it is used in",
		file: "people/picker.ts",
		find: "for (const { workspace, pathText } of await linesOf(q, await keysOf(q, caller, context), context)) {",
		put: "for (const { workspace, pathText } of [] as { workspace: string; pathText: string }[]) {",
	},
	{
		name: "a member of a group gets its calls",
		file: "people/group.ts",
		find: 'if ((manager || owner) && managedBy.kind === "people") return MANAGES;',
		put: 'if (managedBy.kind === "people") return MANAGES;',
	},
	{
		name: "a group a share manages gives its manager calls",
		file: "people/group.ts",
		find: 'if ((manager || owner) && managedBy.kind === "people") return MANAGES;',
		put: "if (manager || owner) return MANAGES;",
	},
	{
		name: "addMember skips the picker",
		file: "people/group.ts",
		find: "await store.addToGroup({ group, person, source: by, caller: callerOf(principal) }, ctx);",
		put: "await store.addToGroup({ group, person, source: by }, ctx);",
	},
	{
		name: "removeMember takes a provider's row too",
		file: "people/people.ts",
		find: 'if (row.source.kind !== "identity" && row.source.kind !== "thing") {',
		put: "if (true) {",
	},
	{
		name: "a guest's link puts them in as a member",
		file: "people/invites.ts",
		find: 'if (row.as === "member") {',
		put: "if (true) {",
	},
	{
		name: "a link for one use is used again",
		file: "people/invites.ts",
		find: "if (!row.several) tx.delete(this.#t.invites, { invite });",
		put: "",
	},
	{
		name: "an expired link is redeemed",
		file: "people/invites.ts",
		find: "const gone = row.expires <= now || !(await this.#places.isWorkspace(tx, workspace));",
		put: "const gone = !(await this.#places.isWorkspace(tx, workspace));",
	},
	{
		name: "a link's secret is not checked",
		file: "people/invites.ts",
		find: "if (row === undefined || !matchesHash(link.slice(invite.length + 1), row.hash)) return null;",
		put: "if (row === undefined) return null;",
	},
	{
		name: "the picker offers nothing below where the caller is put in",
		file: "people/picker.ts",
		find: "for (const below of await readAll(q.workspaces.under, { pathPrefix: pathText }, context)) {",
		put: "for (const below of [] as { workspace: string }[]) {",
	},
	{
		name: "the owner's picker is the caller's presence only",
		file: "people/picker.ts",
		find: 'if (caller.kind === "person" && (await isOwner(q, caller.person, context))) return everyone(q, context);',
		put: "",
	},
	{
		name: "a redeemed link replaces an entry there already",
		file: "people/invites.ts",
		find: "if (!(await this.#places.isPutIn(tx, workspace, party)))",
		put: "if (true)",
	},
	{
		name: "a link's group is taken without its own tick",
		file: "people/invites.ts",
		find: "if (!(await this.#places.mayChange(tx, args.group, args.by))) {",
		put: "if (false) {",
	},
	{
		name: "a group is held only by its members and managers",
		file: "people/group.ts",
		find: "return manager || owner || membership.rows.length > 0 || here ? SEES : DENIED;",
		put: "return manager || owner || membership.rows.length > 0 ? SEES : DENIED;",
	},
];
