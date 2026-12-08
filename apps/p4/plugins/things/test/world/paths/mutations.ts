// The things world's paths's slice of the mutation check (`../../mutations.ts`; testing.md rule 9).

import type { Mutation } from "../../../../../test/mutate.ts";

const T = "plugins/things";

/** The children, inert ancestors and paths to presence held through `Workspace` (ERNDL-1410). */
const WORKSPACE_OBJECT = `${T}/test/workspaces/workspace-object.test.ts`;

/** The mutations of the things world's paths, one per rule or fix. */
export const MUTATIONS: readonly Mutation[] = [
	{
		rule: "a commit asks an archived children fold only for presence at or above it (round 8)",
		file: `${T}/world/paths/list-watches.ts`,
		find: "if (reaches(changes.presence, above(workspace))) for (const watch of watches) asked.add(watch);",
		replace: "for (const watch of watches) asked.add(watch);",
		tests: [`${T}/test/lists/archived-lists.test.ts`],
	},
	{
		rule: "target §14: the paths to presence are asked for their parties' member and switch rows",
		file: `${T}/world/paths/list-watches.ts`,
		find: "for (const party of changes.parties) for (const watch of this.#byParty.get(party) ?? []) asked.add(watch);",
		replace: "",
		tests: [WORKSPACE_OBJECT],
	},
	{
		rule: "target §14: the paths to presence are refiled by their person's groups",
		file: `${T}/world/paths/list-watches.ts`,
		find: "watch.parties = partiesOf(person);",
		replace: "",
		tests: [WORKSPACE_OBJECT],
	},
	{
		rule: "target §14: an archived children list is asked for its person's groups",
		file: `${T}/world/paths/list-watches.ts`,
		find: "for (const watch of this.#childrenOf.get(person) ?? []) asked.add(watch);",
		replace: "",
		tests: [`${T}/test/lists/archived-lists.test.ts`],
	},
	{
		rule: "target §8: the paths to presence are asked for a line moved, gone or made private",
		file: `${T}/world/paths/list-watches.ts`,
		find: "\t\t\tfor (const watch of this.#paths) asked.add(watch);\n",
		replace: "",
		tests: [WORKSPACE_OBJECT],
	},
	{
		rule: "target §14: an archived children list is asked for what decides access at or above it",
		file: `${T}/world/paths/list-watches.ts`,
		find: "if (reaches(changes.presence, above(workspace))) for (const watch of watches) asked.add(watch);",
		replace: "",
		tests: [`${T}/test/lists/archived-lists.test.ts`],
	},
	{
		rule: "ERNDL-1409 Locate's path rows say whether the caller is present at each",
		file: `${T}/world/paths/located.ts`,
		find: "present: at === here.workspace || r.rules.presentAt(at, here.who)",
		replace: "present: true",
		tests: [`${T}/test/world/paths/locate.test.ts`],
	},
	{
		rule: "ERNDL-1409 Locate's path rows run root first",
		file: `${T}/world/paths/located.ts`,
		find: "\trows.reverse();\n",
		replace: "",
		tests: [`${T}/test/world/paths/locate.test.ts`],
	},
	{
		rule: "ERNDL-1409 Locate's path rows go on past a presence gap to Nycode",
		file: `${T}/world/paths/located.ts`,
		find: "\t\tat = parent;",
		replace: '\t\tat = rows.at(-1)!.present ? parent : "";',
		tests: [`${T}/test/world/paths/locate.test.ts`],
	},
	{
		rule: "ERNDL-1409 Locate answers from `under` only when it is on the path",
		file: `${T}/world/paths/located.ts`,
		find: 'if (under !== "" && !rows.some(({ id, present }) => id === under && present)) return undefined;',
		replace: "",
		tests: [`${T}/test/world/paths/locate.test.ts`],
	},
	{
		rule: "ERNDL-1409 Locate answers from `under` only when the caller is present there",
		file: `${T}/world/paths/located.ts`,
		find: "id === under && present",
		replace: "id === under",
		tests: [`${T}/test/world/paths/locate.test.ts`],
	},
	{
		rule: "target §8: a path starts only where the asker is present",
		file: `${T}/world/paths/presence-paths.ts`,
		find: "if (set.has(workspace) || !this.#rules.presentThroughMember(workspace, who, party)) continue;",
		replace: "if (set.has(workspace)) continue;",
		tests: [WORKSPACE_OBJECT],
	},
	{
		rule: "the World's close ends the paths to presence's observers",
		file: `${T}/world/paths/presence-paths.ts`,
		find: '\t\t\tfor (const { observer } of entry.observers) observer.end({ kind: "failed", error });\n',
		replace: "",
		tests: [`${T}/test/world/paths/presence-paths.test.ts`],
	},
	{
		rule: "ERNDL-1273 r1 (M1): a person here through a group is located",
		file: `${T}/world/paths/located.ts`,
		find: 'const member = source.person === "" ? undefined',
		replace: 'const member = source.person !== "" || source.person === "" ? undefined',
		tests: [`${T}/test/world/paths/locate.test.ts`],
	},
];
