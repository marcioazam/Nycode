// The things workspaces's slice of the mutation check (`../mutations.ts`; testing.md rule 9).

import type { Mutation } from "../../../../test/mutate.ts";

const T = "plugins/things";

/** The children, inert ancestors and paths to presence held through `Workspace` (ERNDL-1410). */
const WORKSPACE_OBJECT = `${T}/test/workspaces/workspace-object.test.ts`;

/** The mutations of the things workspaces, one per rule or fix. */
export const MUTATIONS: readonly Mutation[] = [
	{
		rule: "decision 173: the internal tick `make` is granted while `makes` offers anything",
		file: `${T}/workspaces/workspace-object.ts`,
		find: 'if (mine.makes !== undefined && mine.makes.length > 0) granted.push("make");',
		replace: "",
		tests: [`${T}/test/kinds/make/make.test.ts`, `${T}/test/kinds/make/held-make.test.ts`],
	},
	{
		rule: "target §8: `removeWorkspace` removes only a workspace right below",
		file: `${T}/workspaces/workspace-object.ts`,
		find: "if (!(await isChild(store, workspace, below, ctx))) throw notWorkspaceBelow(below, workspace);",
		replace: "",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "target §8: `unlinkThing` takes only a thing linked here",
		file: `${T}/workspaces/workspace-object.ts`,
		find: "\t\t\t\tunlinkThing: async ({ thing, expect }, ctx) => {\n\t\t\t\t\tif (!(await isLinked(store, workspace, thing, ctx))) throw notLinkedHere(thing, workspace);\n",
		replace: "\t\t\t\tunlinkThing: async ({ thing, expect }, ctx) => {\n",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "`renameThing` takes a thing linked here only (a workspace's own methods)",
		file: `${T}/workspaces/workspace-object.ts`,
		find: "\t\t\t\trenameThing: async ({ thing, name }, ctx) => {\n\t\t\t\t\tif (!(await isLinked(store, workspace, thing, ctx))) throw notLinkedHere(thing, workspace);\n",
		replace: "\t\t\t\trenameThing: async ({ thing, name }, ctx) => {\n",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "`setView` takes a thing linked here only (a workspace's own methods)",
		file: `${T}/workspaces/workspace-object.ts`,
		find: "\t\t\t\tsetView: async ({ thing, view }, ctx) => {\n\t\t\t\t\tif (!(await isLinked(store, workspace, thing, ctx))) throw notLinkedHere(thing, workspace);\n",
		replace: "\t\t\t\tsetView: async ({ thing, view }, ctx) => {\n",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "a restore asks its parent's archived folds after its commit (round 8)",
		file: `${T}/workspaces/archive.ts`,
		find: "\t\t// below them is open.\n\t\tchanges.archivedUnder.add(args.parent);\n",
		replace: "\t\t// below them is open.\n",
		tests: [`${T}/test/lists/archived-lists.test.ts`],
	},
	{
		rule: "a restore gives a row staying out the stamp of a workspace it names that stays archived",
		file: `${T}/workspaces/archive.ts`,
		find: '\t\t\t\tstays.push({ rows: rows.name, workspace, key, holder: liveAfter(workspace) ? "" : workspace });\n',
		replace: '\t\t\t\tstays.push({ rows: rows.name, workspace, key, holder: "" });\n',
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "a restore leaves out a row in a workspace coming back naming the agent of a session staying archived",
		file: `${T}/workspaces/archive.ts`,
		find: "\t\t\trows.move(tx, { workspaces: coming, values, without: held }, 0);\n",
		replace: "\t\t\trows.move(tx, { workspaces: coming, values }, 0);\n",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "a restore moves a group's rows by the workspaces and keys its reads matched, not every key in every workspace",
		file: `${T}/workspaces/archive.ts`,
		find: "\t\t\t\trows.move(tx, { workspaces: [...group.workspaces], values, keys: [...group.keys] }, stamp);\n",
		replace:
			"\t\t\t\tfor (const workspace of group.workspaces) rows.move(tx, { workspaces: [workspace], values, keys: [...group.keys] }, stamp);\n",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "a restore reads every line it needs before it writes",
		file: `${T}/workspaces/archive.ts`,
		find: "\t\tthis.#writeRestore(tx, await this.#restorePlan(tx, found));\n",
		replace:
			"\t\tthis.#writeRestore(tx, await this.#restorePlan(tx, found));\n\t\tawait this.#restorePlan(tx, found);\n",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "a restore's reads name the involved archives and the workspaces coming back once each, never their product",
		file: `${T}/workspaces/archive.ts`,
		find: "rows.agentsIn(tx, values, coming)",
		replace: "rows.agentsIn(tx, values, values.flatMap(() => coming))",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "an archive asks its parent's archived folds after its commit (round 8)",
		file: `${T}/workspaces/archive.ts`,
		find: '\t\tif (found.kind !== "archive") return ARCHIVED;\n\t\tchanges.archivedUnder.add(args.parent);\n',
		replace: '\t\tif (found.kind !== "archive") return ARCHIVED;\n',
		tests: [`${T}/test/lists/archived-lists.test.ts`],
	},
	{
		rule: "target §8: `archiveWorkspace` takes a workspace right below only",
		file: `${T}/workspaces/archive.ts`,
		find: 'if (found.kind !== "archive" || line === undefined || line.parent !== parent || parent === "") {',
		replace: 'if (found.kind !== "archive" || line === undefined || parent === "") {',
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "target §8: an archive of an archived workspace changes nothing",
		file: `${T}/workspaces/archive.ts`,
		find: 'if (found.kind === "archived" && found.parent === parent) return;',
		replace: "",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "target §8: an archive takes the workspace's whole live subtree",
		file: `${T}/workspaces/archive.ts`,
		find: 'for (const row of c.workspaces.index("under").get(line.pathText).values()) workspaces.push(row.workspace);',
		replace: "workspaces.push(line.workspace);",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target \u00a78: an archive takes the rows naming its sessions' agents elsewhere",
		file: `${T}/workspaces/archive.ts`,
		find: "tx.updateWhere(t.workspaceMembers, (m) => and(inArray(m.partyKey, agents), eq(m.archivedAt, 0)), set);",
		replace: "",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target §8: a thing goes with its last live link only",
		file: `${T}/workspaces/archive.ts`,
		find: "if (!linkedOutside(c, thing, inside)) things.push(thing);",
		replace: "things.push(thing);",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target §8: an archive takes the marks on what it takes",
		file: `${T}/workspaces/archive.ts`,
		find: "tx.updateWhere(t.marks, (m) => and(inArray(m.row, rows), eq(m.archivedAt, 0)), set);",
		replace: "",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target \u00a78: a restore takes back only the rows its archive took (another archive's keep their value)",
		file: `${T}/workspaces/archive.ts`,
		find: "\tconst conditions = [inArray(workspace, which.workspaces), inArray(archivedAt, which.values)];",
		replace: "\tconst conditions = [inArray(workspace, which.workspaces)];",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target §8: a restore takes back only the lines its archive took",
		file: `${T}/workspaces/archive.ts`,
		find: ".where((w) => and(eq(w.archivedAt, found.value), prefix(w.pathText, found.pathText)))",
		replace: ".where((w) => and(gt(w.archivedAt, 0), prefix(w.pathText, found.pathText)))",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target \u00a78: a restore inside an archived workspace brings each one between back with what is at it",
		file: `${T}/workspaces/archive.ts`,
		find: "\t\tfor (const { workspace } of found.between) coming.push(workspace);\n",
		replace: "",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target §8: a restore goes through the nearest live workspace above",
		file: `${T}/workspaces/archive.ts`,
		find: "if (found.between.some(({ value }) => value === 0)) {",
		replace: "if (false) {",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "target §8: each archive has a value of its own, also when the clock went back",
		file: `${T}/workspaces/archive.ts`,
		find: "const value = Math.max(Date.now(), last + 1);",
		replace: "const value = Date.now();",
		tests: [`${T}/test/workspaces/archive.test.ts`],
	},
	{
		rule: "target §8: an archive waits for a make in its subtree to run `made`",
		file: `${T}/workspaces/archive.ts`,
		find: "if (found.making) {",
		replace: "if (false) {",
		tests: [`${T}/test/workspaces/workspace-object.test.ts`],
	},
	{
		rule: "decision 164: the agents' default ticks never name a management tick",
		file: `${T}/workspaces/workspace.ts`,
		find: `if (MANAGEMENT.has(tick)) throw new Error(\`\${name}.defaultTicks.agents: "\${tick}" goes to named parties only\`);`,
		replace: "",
		tests: [`${T}/test/workspaces/workspace.test.ts`],
	},
	{
		rule: "decision 164: the agents' default ticks never name a management tick (types)",
		file: `${T}/workspaces/workspace.ts`,
		find: "readonly agents?: readonly (Exclude<WorkspaceTick, ManagementTick> | MakeTick)[];",
		replace: "readonly agents?: readonly (WorkspaceTick | MakeTick)[];",
		tests: [`${T}/test/workspaces/workspace.test.ts`],
		types: true,
	},
	{
		rule: "ERNDL-1246 rebase: a make through `Workspace` keeps its maker (the person or the agent) as `madeBy`",
		file: `${T}/workspaces/workspace-object.ts`,
		find: "thing: await store.make(\n\t\t\t\t\t\t{ kind, workspace, name, input, by: actor,",
		replace: "thing: await store.make(\n\t\t\t\t\t\t{ kind, workspace, name, input, by: source,",
		tests: [`${T}/test/kinds/make/make.test.ts`],
	},
	{
		rule: "target §8: a workspace on a path to the caller's presence is held inert",
		file: `${T}/workspaces/workspace-object.ts`,
		find: "if (mine === undefined) return inert ? allow({ granted: [], workspace: id }) : DENIED;",
		replace: "if (mine === undefined) return DENIED;",
		tests: [WORKSPACE_OBJECT],
	},
	{
		rule: "target §8: `present` gives `makes`: an inert holder has none",
		file: `${T}/workspaces/workspace-object.ts`,
		find: "if (mine === undefined) return inert ? allow({ granted: [], workspace: id }) : DENIED;",
		replace:
			'if (mine === undefined) return inert ? allow({ granted: ["present"] as TickName<typeof Workspace>[], workspace: id }) : DENIED;',
		tests: [WORKSPACE_OBJECT],
	},
	{
		rule: "target §8: an inert hold's info has no facts",
		file: `${T}/workspaces/workspace-object.ts`,
		find: ": self.derive([line], ([info]) => inertInfo(workspace, info)),",
		replace: ": self.derive([line], ([info]) => presentInfo(workspace, info, undefined)),",
		tests: [WORKSPACE_OBJECT],
	},
];
