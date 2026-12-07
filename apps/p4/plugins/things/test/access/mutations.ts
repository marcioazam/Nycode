// The things access's slice of the mutation check (`../mutations.ts`; testing.md rule 9).

import type { Mutation } from "../../../../test/mutate.ts";

const T = "plugins/things";

/** The components' browser tests of their phone or desktop form: run with `P4_BROWSER_TESTS=1`. */
const FORM = {
	settings: `${T}/test/page/components/settings-view.test.ts`,
	whoMay: `${T}/test/access/share-and-ticks.test.ts`,
	what: `${T}/test/page/components/what-is-here.test.ts`,
	who: `${T}/test/page/components/who-is-here.test.ts`,
};

/** The mutations of the things access, one per rule or fix. */
export const MUTATIONS: readonly Mutation[] = [
	{
		rule: "target §22: the server is denied a thing that is gone",
		file: `${T}/access/admission.ts`,
		find: "if (found === undefined || found.kind !== contract.name) return DENIED;",
		replace: 'if (found === undefined) return allowed({ name: "" } as Static<typeof ThingRow>);',
		tests: [`${T}/test/access/admission.test.ts`],
	},
	{
		rule: "a thing held under another kind's contract is denied",
		file: `${T}/access/admission.ts`,
		find: 'if (answer === undefined || answer.kind !== contract.name) return { kind: "denied", decision: DENIED };',
		replace: 'if (answer === undefined) return { kind: "denied", decision: DENIED };',
		tests: [`${T}/test/access/admission.test.ts`],
	},
	{
		rule: "Who may offers no given under the Agents' veto",
		file: `${T}/access/who-may-lines.ts`,
		find: ": agents && without.vetoed.has(tick)",
		replace: ": false",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "Who may offers only none and withheld below the link",
		file: `${T}/access/who-may-lines.ts`,
		find: 'const noGiven = !table.linked\n\t\t? messages.message("belowLink")\n\t\t:',
		replace: "const noGiven =",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "Who may offers a click only to a Manage ticks holder",
		file: `${T}/access/who-may-lines.ts`,
		find: 'if (!table.manages) return { next: [], reason: messages.message("whoMayNeedsManage") };',
		replace: "",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "an owner's Manage ticks on a workspace are locked in Who may",
		file: `${T}/access/who-may-lines.ts`,
		find: 'table.own && tick === "manageTicks" && line.party.kind === "person" && isOwner(table, line.party.person);',
		replace: "false;",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a Guests group's Who may line is read-only",
		file: `${T}/access/who-may-lines.ts`,
		find: 'if (placed === "guests") return { next: [], reason: messages.message("guestsNoCells") };',
		replace: "",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a cell's others leaves its own row out",
		file: `${T}/access/who-may-lines.ts`,
		find: "manual === undefined ? effective : inEffect(table, effectOf(table, without, line), line, tableColumn);",
		replace: "effective;",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a guest's Who may shows the fixed lines and their own only",
		file: `${T}/access/who-may-lines.ts`,
		find: "\tif (!seesPeopleThere(table)) {\n\t\tconst own",
		replace: "\tif (false) {\n\t\tconst own",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a Manage ticks holder holds the Who may of a thing available here they aren't let in on",
		file: `${T}/access/who-may-lines.ts`,
		find: "if (!manages && !own && r.rules.answer(workspace, thing, asker) === undefined) return undefined;",
		replace: "if (!own && r.rules.answer(workspace, thing, asker) === undefined) return undefined;",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "Who may has a line for each party a row of the thing names",
		file: `${T}/access/who-may-lines.ts`,
		find: "\tname(rows);\n",
		replace: "\n",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "an inherited cell names its route: Everyone here",
		file: `${T}/access/who-may-lines.ts`,
		find: 'if (counted.parties.includes(EVERYONE) && via(EVERYONE)) return messages.message("whoMayEveryone");',
		replace: "",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a person's and an agent's acts by hand are manual, no source's to take back",
		file: `${T}/access/callers.ts`,
		find: 'return principal.kind === "server" ? THINGS : MANUAL;',
		replace:
			'return principal.kind === "server" ? THINGS : principal.kind === "person" ? { kind: "person", person: principal.id } : MANUAL;',
		tests: [
			`${T}/test/workspaces/workspace-object.test.ts`,
			`${T}/test/people/objects/group-object.test.ts`,
			`${T}/test/store/writes/cleanup.test.ts`,
		],
	},
	{
		rule: "a cell's own ✕ leaves its party's other rows of that tick no route",
		file: `${T}/access/who-may-lines.ts`,
		find: "const withheld = table.manual.get(line.key)?.get(tick)?.gives === false;",
		replace: "const withheld = false;",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a switch turns a cell only where its write changes the effect",
		file: `${T}/access/who-may-lines.ts`,
		find: "return effective !== on && offer.next.includes(value) && after(value) === on;",
		replace: "return effective !== on && offer.next.includes(value);",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a tick in effect through another tick names that tick as its route",
		file: `${T}/access/who-may-lines.ts`,
		find: '\t\t\treturn messages.message("whoMayTick", given);\n',
		replace: "\t\t\treturn undefined;\n",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a retired Make grant offers only its removal",
		file: `${T}/access/who-may-lines.ts`,
		find: '\tif (grant.kind === "retired")\n\t\treturn { next: local === "none" ? [] : ["none"], reason: messages.message("makeRetired") };\n',
		replace: "",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a Who may cell finds its manual row by party and tick, not in every row",
		file: `${T}/access/who-may-lines.ts`,
		find: "const manual = table.manual.get(line.key)?.get(tick);",
		replace:
			'const manual = table.r.rules.ticksAt(table.source.workspace, table.source.thing).find((row) => row.party === line.key && row.tick === tick && row.source.kind === "manual");',
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a Who may line is patched over the table its list's last computation prepared",
		file: `${T}/access/who-may-lines.ts`,
		find: "\t\t\tconst party = partyIn(table, key);\n\t\t\treturn party === undefined ? undefined : lineOf(table, key, party);",
		replace:
			"\t\t\tconst again = tableOf(r, source)!;\n\t\t\tconst party = partyIn(again, key);\n\t\t\treturn party === undefined ? undefined : lineOf(again, key, party);",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a Who may cell reads anew only its party's rows of its own tick",
		file: `${T}/access/who-may-lines.ts`,
		find: "const rows = table.rows.get(line.key)?.get(tick) ?? NO_ROWS;",
		replace: "const rows = [...(table.rows.get(line.key)?.values() ?? [])].flat();",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "a simulated write changes only its own tick of its party",
		file: `${T}/access/who-may-lines.ts`,
		find: "\treturn new WithEntry(map, key, after.size === 0 ? undefined : after);",
		replace: "\treturn new WithEntry(map, key, partial);",
		tests: [`${T}/test/access/who-may-lines.test.ts`],
	},
	{
		rule: "ERNDL-1311 polish: Who may draws cards on a phone, the table on a desktop",
		file: `${T}/access/share-and-ticks.tsx`,
		find: '(layout ?? (narrow ? "cards" : "table"))',
		replace: '(layout ?? "table")',
		tests: [FORM.whoMay],
		fails: '[data-things-who-may=\\"cards\\"] [data-things-line=\\"everyone\\"]',
	},
	{
		rule: "ERNDL-1311 polish: Who may's Make grants open in a sheet on a phone",
		file: `${T}/access/share-and-ticks.tsx`,
		find: "if (narrow || sheet.isOpen(MAKE_SHEET))",
		replace: "if (sheet.isOpen(MAKE_SHEET))",
		tests: [FORM.whoMay],
		fails: '[data-sheet-frame=\\"drawer\\"] [data-things-make-grant=\\"@make:*\\"]',
	},
	{
		rule: "ERNDL-1311 polish: an open Make sheet stays a sheet as the viewport widens",
		file: `${T}/access/share-and-ticks.tsx`,
		find: "if (narrow || sheet.isOpen(MAKE_SHEET))",
		replace: "if (narrow)",
		tests: [FORM.whoMay],
		fails: '[data-sheet-frame=\\"modal\\"] [data-things-make-grant=\\"@make:*\\"]',
	},
];
