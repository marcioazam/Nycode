// The mutations against the workspace domain files (the workspace object).

import type { Mutation } from "./mutations.ts";

export const WORKSPACE: readonly Mutation[] = [
	{
		name: "linking needs no Link where the thing is linked now (R9)",
		file: "workspace/workspace-object.ts",
		find: '\tif (principal.kind === "server") return;\n\tconst caller',
		put: "\treturn;\n\tconst caller",
	},
	{
		name: "hide accepts a thing linked here",
		file: "workspace/workspace-object.ts",
		find: "if ((await linkedIn(store, hidden, ctx)).includes(workspace)) {",
		put: "if ((await linkedIn(store, hidden, ctx)).includes(workspace) && false) {",
	},
	{
		name: "make does not check makes",
		file: "workspace/workspace-object.ts",
		find: "\t\t\t\t\tif (!admitted.makes.includes(kind)) {",
		put: "\t\t\t\t\tif (false) {",
	},
];
