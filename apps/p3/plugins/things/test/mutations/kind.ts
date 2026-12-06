// The mutations against the kind domain files (kind.ts, one.ts).

import type { Mutation } from "./mutations.ts";

export const KIND: readonly Mutation[] = [
	{
		name: "OneThing names a plugin-made thing of a kind that asks for none",
		file: "kind/one.ts",
		find: 'table.get(kind)?.value.one === undefined ? "" : (page.rows[0]?.thing ?? "")',
		put: 'page.rows[0]?.thing ?? ""',
	},
	// ---- kinds ----
	{
		name: "a tick may give a tick that gives of its own",
		file: "kind/kind.ts",
		find: "if (!members.has(gives) && !flags.has(gives))",
		put: "if (!members.has(gives) && declaration.ticks[gives] === undefined)",
	},
	{
		name: "a ticks version above 1 without migrateTicks is accepted",
		file: "kind/kind.ts",
		find: "\tif ((declaration.ticksVersion ?? 1) > 1 && declaration.migrateTicks === undefined) {",
		put: "\tif (false as boolean) {",
	},
];
