// The things world's rules's slice of the mutation check (`../../mutations.ts`; testing.md rule 9).

import type { Mutation } from "../../../../../test/mutate.ts";

const T = "plugins/things";

/** The children, inert ancestors and paths to presence held through `Workspace` (ERNDL-1410). */
const WORKSPACE_OBJECT = `${T}/test/workspaces/workspace-object.test.ts`;

/** The mutations of the things world's rules, one per rule or fix. */
export const MUTATIONS: readonly Mutation[] = [
	{
		rule: "ERNDL-1247: a tick given by name reaches a guest",
		file: `${T}/world/rules/rules.ts`,
		find: "\tif (guests && !self) parties.push(person);\n",
		replace: "",
		tests: [
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
			`${T}/test/world/rules/rules.test.ts`,
		],
	},
	{
		rule: "1247 §9: the Agents party counts as itself everywhere",
		file: `${T}/world/rules/access-rules.ts`,
		find: '\t\t\tcase "agents":\n\t\t\t\treturn THE_AGENTS;',
		replace: '\t\t\tcase "agents":\n\t\t\t\treturn NOBODY;',
		tests: [
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "ERNDL-1247: a ✕ on the Agents row vetoes the tick for every agent route",
		file: `${T}/world/rules/rules.ts`,
		find: "if (taken?.has(tick) !== true && !(counted.agent && given.vetoed.has(tick))) union.add(tick);",
		replace: "if (taken?.has(tick) !== true) union.add(tick);",
		tests: [
			`${T}/test/world/rules/rules.test.ts`,
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "ERNDL-1247: the Agents row's ✕ is gathered where it is written, here and below the link",
		file: `${T}/world/rules/rules.ts`,
		find: "if (party === AGENTS && !(vetoed ?? given.vetoed).has(tick)) {",
		replace: "if (false) {",
		tests: [
			`${T}/test/world/rules/rules.test.ts`,
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "ERNDL-1247: the owner's route is withheld like anyone's",
		file: `${T}/world/rules/rules.ts`,
		find: "const ticks = taken === undefined ? ownerTicks(kind, kinds) : ownerTicks(kind, kinds).filter((t) => !taken.has(t));",
		replace: "const ticks = ownerTicks(kind, kinds);",
		tests: [
			`${T}/test/world/rules/rules.test.ts`,
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "ERNDL-1247: an owner's Manage ticks on a workspace are never withheld",
		file: `${T}/world/rules/rules.ts`,
		find: "all.filter((tick) => tick === MANAGE_TICKS || !taken.has(tick));",
		replace: "all.filter((tick) => !taken.has(tick));",
		tests: [`${T}/test/world/rules/rules.test.ts`],
	},
	{
		rule: "ERNDL-1247: a Guests group's ticks are live: its kind's guests defaults Everyone has here",
		file: `${T}/world/rules/rules.ts`,
		find: "\tif (counted.guests) {",
		replace: "\tif (false) {",
		tests: [
			`${T}/test/world/rules/rules.test.ts`,
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "item 106: a tick withheld from a named party by every route",
		file: `${T}/world/rules/rules.ts`,
		find: "const taken = counted.named === undefined ? undefined : given.takenFromNamed.get(counted.named);",
		replace: "const taken = undefined as ReadonlySet<string> | undefined;",
		tests: [`${T}/test/world/rules/rules.test.ts`],
	},
	{
		rule: "a tick counts only for whom it is for",
		file: `${T}/world/rules/rules.ts`,
		find: 'return forWhom === "all" || forWhom === audience;',
		replace: "return forWhom !== undefined;",
		tests: [
			`${T}/test/world/rules/rules.test.ts`,
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "decision 146: an answer needs one tick",
		file: `${T}/world/rules/rules.ts`,
		find: "if (union.size === 0) return undefined;",
		replace: "",
		tests: [`${T}/test/world/rules/rules.test.ts`],
	},
	{
		rule: "target §3: the owner gets nothing of a kind with no people tick",
		file: `${T}/world/rules/rules.ts`,
		find: "return ticks.length === 0 ? undefined : answer(kind, kinds, ticks, depth, facts);",
		replace: "return answer(kind, kinds, ticks, depth, facts);",
		tests: [`${T}/test/world/rules/rules.test.ts`],
	},
	{
		rule: "decision 75: a nearest kind's farther things drop",
		file: `${T}/world/rules/rules.ts`,
		find: "if (nearest.size === 0) return;",
		replace: "return;",
		tests: [
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "presence lets into a workspace: zero ticks on its own thing",
		file: `${T}/world/rules/rules.ts`,
		find: "if (counted.parties.length === 0) return undefined;",
		replace: "if (counted.parties.length === 0 || own.ticks.size === 0) return undefined;",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "a people-managed group is changed by the owners",
		file: `${T}/world/rules/access-rules.ts`,
		find: 'case "people":\n\t\t\t\treturn who.entries?.owner === true;',
		replace: 'case "people":\n\t\t\t\treturn false;',
		tests: [`${T}/test/people/objects/group-object.test.ts`],
	},
	{
		rule: "a group's presence is looked for where its lines and the caller's meet: the deeper of each pair",
		file: `${T}/world/rules/access-rules.ts`,
		find: "if (entry.pathText.startsWith(root.pathText)) meets.add(entry.workspace);",
		replace: "if (entry.pathText.startsWith(root.pathText)) meets.add(root.workspace);",
		tests: [`${T}/test/people/objects/group-object.test.ts`, `${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "a Guests group doesn't make its member see people",
		file: `${T}/world/rules/access-rules.ts`,
		find: "...entries!.groups.filter(({ outside }) => !outside).map(({ party }) => party),",
		replace: "...entries!.groups.map(({ party }) => party),",
		tests: [`${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "whether a caller sees people at a workspace is read by key, its entries never computed",
		file: `${T}/world/rules/access-rules.ts`,
		find: 'case "person":\n\t\t\t\treturn this.#countsAt(workspace, true, [',
		replace:
			'case "person":\n\t\t\t\treturn this.accessOf(workspace) !== undefined && this.#countsAt(workspace, true, [',
		tests: [`${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "a group view followed where a commit touched its presence keeps the managing workspace among what it looked at",
		file: `${T}/world/rules/access-rules.ts`,
		find: "looked.add(workspace);",
		replace: "",
		tests: [`${T}/test/people/objects/group-object.test.ts`],
	},
	{
		rule: "decision 183: a view's makes are computed again only when its Make rows changed",
		file: `${T}/world/rules/access-rules.ts`,
		find: "basis.make === own.make &&",
		replace: "false &&",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "a check computes its target's path only, never what is below",
		file: `${T}/world/rules/access-rules.ts`,
		find: "\t\tconst access = computed?.access ?? GONE;\n",
		replace:
			'\t\tfor (const child of reads.workspaces.index("children").get(id).values())\n\t\t\tentriesOf(reads, child.workspace, kinds, reported, context);\n\t\tconst access = computed?.access ?? GONE;\n',
		tests: [`${T}/test/world/rules/access-rules.test.ts`],
	},
	{
		rule: "a check reads no line below its target's path",
		file: `${T}/world/rules/access-rules.ts`,
		find: "\t\tconst access = computed?.access ?? GONE;\n",
		replace:
			'\t\tfor (const child of reads.workspaces.index("children").get(id).values())\n\t\t\treads.workspaces.get({ workspace: child.workspace });\n\t\tconst access = computed?.access ?? GONE;\n',
		tests: [`${T}/test/world/rules/access-rules.test.ts`],
	},
	{
		rule: "the manager check reads only the ticks at the managing workspace",
		file: `${T}/world/rules/access-rules.ts`,
		find: 'return this.#ownTicks(access.own, line, who, counted, guests)?.ticks.includes("managePeople") === true;',
		replace: 'return this.ownAnswer(workspace, access, who, counted)?.ticks.includes("managePeople") === true;',
		tests: [`${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "every answer carries every tick its ticks give, for every caller",
		file: `${T}/world/rules/rules.ts`,
		find: "const closed = [...effectiveTicks(kind, ticks, kinds)].sort();",
		replace: "const closed = [...ticks].sort();",
		tests: [
			`${T}/test/access/who-may-lines.test.ts`,
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "a guest's ticks are capped by what Everyone has in effect, the ticks Everyone's ticks give included",
		file: `${T}/world/rules/rules.ts`,
		find: "const everyone = effectiveTicks(given.kind, given.ticks.get(EVERYONE) ?? NO_NAMES_SET, kinds);",
		replace: "const everyone = given.ticks.get(EVERYONE) ?? NO_NAMES_SET;",
		tests: [
			`${T}/test/access/who-may-lines.test.ts`,
			`${T}/test/world/access/world-reference.test.ts`,
			`${T}/test/world/access/world-mechanics.test.ts`,
			`${T}/test/world/access/world-agents.test.ts`,
		],
	},
	{
		rule: "what a party may do includes every tick its ticks give",
		file: `${T}/world/rules/rules.ts`,
		find: "\tfor (const tick of [...effective]) for (const given of kinds.givenBy(kind, tick)) effective.add(given);\n",
		replace: "",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a party come down from above to the caller's topmost places is offered",
		file: `${T}/world/rules/access-rules.ts`,
		find: "for (const root of roots) if (this.#countsAt(root.workspace, false, [key])) return true;",
		replace: "",
		tests: [`${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "a party put in where the caller sees people is offered",
		file: `${T}/world/rules/access-rules.ts`,
		find: "\t\t\tif (this.seesPeopleAt(line.workspace, who)) return true;\n",
		replace: "",
		tests: [`${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "a party come down below a private put-in to one of the caller's places is offered",
		file: `${T}/world/rules/access-rules.ts`,
		find: "\t\t\t\tif (this.#countsAt(place.workspace, false, [key])) return true;\n",
		replace: "",
		tests: [`${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "a party's put-ins are read one at a time, the first that offers it ending the walk",
		file: `${T}/world/rules/access-rules.ts`,
		find: "for (const line of this.#linesOf([key])) {",
		replace: "for (const line of [...this.#linesOf([key])]) {",
		tests: [`${T}/test/people/picker/picker.test.ts`],
	},
	{
		rule: "target §8: a member row is its own seed: a hidden person's own key there doesn't count",
		file: `${T}/world/rules/access-rules.ts`,
		find: "return this.#countsAt(workspace, person, person ? [who.personKey!, party] : [party]);",
		replace: "return this.#countsAt(workspace, false, [party]);",
		tests: [`${T}/test/world/paths/presence-paths.test.ts`, WORKSPACE_OBJECT],
	},
	{
		rule: "ERNDL-1273 r3: the server sees a group's members, in Group and through Locate (one rule)",
		file: `${T}/world/rules/access-rules.ts`,
		find: 'if (who.asker.kind === "server") return "change";',
		replace: "",
		tests: [`${T}/test/world/paths/locate.test.ts`, `${T}/test/people/objects/group-object.test.ts`],
	},
	{
		rule: "ERNDL-1273 r4: Locate's route counts each workspace once (the manager check reads the counts met carries)",
		file: `${T}/world/rules/access-rules.ts`,
		find: "(counts?.get(workspace) ?? this.counted(access, who))",
		replace: "this.counted(access, who)",
		tests: [`${T}/test/world/paths/locate.test.ts`],
	},
];
