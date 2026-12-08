// Rows as consumers of older `Catalog` versions read them (the accepts table of the server's catalog).
import type { AcceptsTable } from "@p2/app/v1";
import type { Catalog, Session } from "../contract.ts";

/** A row as `Catalog` v4 consumers read it: branches without their `parent`. */
function sessionV5(row: Session) {
	return { ...row, branches: row.branches.map(({ conversation, label }) => ({ conversation, label })) };
}

/** A row as `Catalog` v3 consumers read it: a null branch label is the session title, no `parent`. */
function sessionV4(row: Session) {
	return {
		...row,
		branches: row.branches.map(({ conversation, label }) => ({ conversation, label: label ?? row.title })),
	};
}

/** A row as `Catalog` v2 consumers read it: before `/tree`, without `main` and `branches`. */
function sessionV3({ main: _main, branches: _branches, ...row }: Session) {
	return row;
}

/** Catalog consumers built before its current version (a server plugin not reloaded yet) read rows mapped back. */
export const CATALOG_ACCEPTS: AcceptsTable<typeof Catalog> = {
	2: {
		state: { sessions: (rows) => rows.map(sessionV3) },
		methods: {
			get: { result: sessionV3 },
			create: { result: sessionV3 },
			// Older arguments are a subset of the current ones.
			update: { args: (old) => old, result: sessionV3 },
		},
	},
	3: {
		state: { sessions: (rows) => rows.map(sessionV4) },
		methods: {
			get: { result: sessionV4 },
			create: { result: sessionV4 },
			update: { args: (old) => old, result: sessionV4 },
		},
	},
	4: {
		state: { sessions: (rows) => rows.map(sessionV5) },
		methods: {
			get: { result: sessionV5 },
			create: { result: sessionV5 },
			update: { args: (old) => old, result: sessionV5 },
		},
	},
};
