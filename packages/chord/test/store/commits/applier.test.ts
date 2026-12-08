// Tests of the applier (slice 6a §13): recorded writes applied as recorded, checked against the store's own records:
// table names and columns by the name rules, indexes, rows against their recorded columns (NULL cells, defaults kept
// as stored, booleans, json(...) cells as JSON text) and documents with their ids kept.

import { describe, expect, it } from "vitest";
import { openNodeSqliteDatabase } from "../../../src/sqlite/node.ts";
import { Step } from "../../../src/store/commit-step/step.ts";
import { IdAllocator } from "../../../src/store/commits/allocator.ts";
import { applyWrite } from "../../../src/store/commits/applier.ts";
import type { StoreWrite } from "../../../src/store/commits/writes.ts";
import { rejection } from "../../support/observation.ts";

const TABLE = "app.store:edits";

const table: StoreWrite = {
	kind: "table",
	table: TABLE,
	version: 2,
	state: "ready",
	columns: {
		id: { type: "str" },
		done: { type: "bool", default: false },
		note: { type: "str", optional: true },
		meta: { type: "json", optional: true, version: 1, fingerprint: "f" },
	},
	key: ["id"],
	fingerprint: "t",
};

/** Applies `writes` in one transaction of a fresh database; resolves with the rows of the table. */
async function applied(...writes: StoreWrite[]): Promise<unknown[]> {
	const db = await openNodeSqliteDatabase(":memory:");
	try {
		return await db.transaction(async (executor) => {
			const step = new Step(executor, 1, new IdAllocator(2), new Map());
			for (const write of writes) await applyWrite(step, write, "test");
			return executor.all(`SELECT * FROM "${TABLE}"`);
		});
	} finally {
		await db.close();
	}
}

describe("applied writes", () => {
	it("a table and its rows as recorded: NULL for absent opt cells, booleans as 0 and 1, json(...) as text", async () => {
		const rows = await applied(table, {
			kind: "put",
			table: TABLE,
			row: { id: "a", done: true, meta: { x: [1] } },
			version: 1,
			columns: { meta: 1 },
		});
		expect(rows).toEqual([{ id: "a", done: 1, note: null, meta: '{"x":[1]}', meta$v: 1, $v: 1 }]);
	});

	it.each<[string, StoreWrite[], string]>([
		[
			"a put for a table not recorded",
			[{ kind: "put", table: TABLE, row: {}, version: 1, columns: {} }],
			"is not recorded",
		],
		[
			"a key over an opt column",
			[{ ...table, key: ["note"] } as StoreWrite],
			'"note" is not a non-opt str or int column',
		],
		[
			"a json column without a fingerprint",
			[{ ...table, columns: { id: { type: "str" }, meta: { type: "json", version: 1 } } } as StoreWrite],
			"a json(...) column has a version and a fingerprint",
		],
		[
			"two host columns",
			[
				{
					...table,
					columns: { id: { type: "str" }, a: { type: "str", host: "session" }, b: { type: "str", host: "user" } },
				} as StoreWrite,
			],
			"more than one host column",
		],
		[
			"a host column that is opt",
			[
				{
					...table,
					columns: { id: { type: "str" }, a: { type: "str", host: "session", optional: true } },
				} as StoreWrite,
			],
			"a host column is a non-opt str column without a default",
		],
		[
			"a host column of an int type",
			[{ ...table, columns: { id: { type: "str" }, a: { type: "int", host: "session" } } } as StoreWrite],
			"a host column is a non-opt str column without a default",
		],
		[
			"a host kind that is no name",
			[{ ...table, columns: { id: { type: "str" }, a: { type: "str", host: "Session" } } } as StoreWrite],
			"expected lowercase",
		],
		[
			"a default of another type",
			[{ ...table, columns: { id: { type: "str" }, n: { type: "int", default: "x" } } } as StoreWrite],
			"is not a int value",
		],
		[
			"an index over an unknown column",
			[table, { kind: "index", table: TABLE, name: "by_x", columns: ["x"] }],
			'"x" is not a non-opt str or int column',
		],
		[
			"an index twice",
			[
				table,
				{ kind: "index", table: TABLE, name: "by_id", columns: ["id"] },
				{ kind: "index", table: TABLE, name: "by_id", columns: ["id"] },
			],
			"not a new index name",
		],
		[
			"a version for a cell the row lacks",
			[table, { kind: "put", table: TABLE, row: { id: "a", done: false }, version: 1, columns: { meta: 1 } }],
			"no json(...) cell of the row",
		],
		[
			"a json cell that is no JSON",
			[
				table,
				{
					kind: "put",
					table: TABLE,
					row: { id: "a", done: false, meta: 1n as never },
					version: 1,
					columns: { meta: 1 },
				},
			],
			"not JSON",
		],
	])("refuses %s", async (_, writes, message) => {
		expect(await rejection(applied(...writes))).toMatchObject({
			code: "invalid",
			message: expect.stringContaining(message),
		});
	});
});

describe("columns named like Object.prototype members", () => {
	// `as const`: a literal property named `constructor` gets no contextual type from the index signature.
	const scalar = {
		kind: "table",
		table: TABLE,
		version: 1,
		state: "ready",
		columns: { id: { type: "str" }, constructor: { type: "str", optional: true } },
		key: ["id"],
		fingerprint: "t",
	} as const as StoreWrite;
	const jsonTable = {
		kind: "table",
		table: TABLE,
		version: 1,
		state: "ready",
		columns: { id: { type: "str" }, constructor: { type: "json", optional: true, version: 1, fingerprint: "f" } },
		key: ["id"],
		fingerprint: "t",
	} as const as StoreWrite;

	// U07-CH21-004: an absent opt cell read off the prototype chain is no value.
	it("applies a put without an opt column named like an Object.prototype member as NULL", async () => {
		const rows = await applied(scalar, { kind: "put", table: TABLE, row: { id: "a" }, version: 1, columns: {} });
		expect(rows).toEqual([{ id: "a", constructor: null, $v: 1 }]);
	});

	// U07-CH21-004: the version of a json cell named like an Object.prototype member is own or absent.
	it("checks the recorded version of a json cell as an own field of the write", async () => {
		const put = { kind: "put", table: TABLE, row: { id: "a", constructor: { x: 1 } }, version: 1 } as const;
		expect(await rejection(applied(jsonTable, { ...put, columns: {} }))).toMatchObject({
			code: "invalid",
			message: expect.stringContaining("no readable version"),
		});
		const rows = await applied(jsonTable, { ...put, columns: { constructor: 1 } });
		expect(rows).toEqual([{ id: "a", constructor: '{"x":1}', constructor$v: 1, $v: 1 }]);
	});

	// U07-CH21-004: a clear carries no version stamp; the column's own version is none of the prototype's business.
	it("applies an update clearing a json column named like an Object.prototype member", async () => {
		const rows = await applied(
			jsonTable,
			{
				kind: "put",
				table: TABLE,
				row: { id: "a", constructor: { x: 1 } },
				version: 1,
				columns: { constructor: 1 },
			},
			{
				kind: "update",
				table: TABLE,
				key: { id: "a" },
				set: { constructor: null },
				columns: {},
				count: 1,
			},
		);
		expect(rows).toEqual([{ id: "a", constructor: null, constructor$v: null, $v: 1 }]);
	});

	// U07-CH21-003: a condition over a column the table lacks is malformed, even named like a prototype member.
	it("refuses a condition over a column named like an Object.prototype member the table lacks", async () => {
		const write: StoreWrite = {
			kind: "updateWhere",
			table: TABLE,
			where: { eq: ["constructor", "x"] },
			set: { note: "x" },
			columns: {},
			count: 0,
		};
		expect(await rejection(applied(table, write))).toMatchObject({
			code: "invalid",
			message: expect.stringContaining("malformed condition"),
		});
	});
});

// U07-CH21-004: a `{json: ...}` expression carries canonical JSON only.
describe("json expressions in recorded sets", () => {
	it("refuses a json expression of undefined, a cycle or a BigInt", async () => {
		const update = (value: unknown): StoreWrite => ({
			kind: "update",
			table: TABLE,
			key: { id: "a" },
			set: { note: { json: value } as never },
			columns: {},
			count: 1,
		});
		const cycle: { self?: unknown } = {};
		cycle.self = cycle;
		for (const write of [update(undefined), update(cycle), update({ a: 1n })]) {
			expect(await rejection(applied(table, write))).toMatchObject({
				code: "invalid",
				message: expect.stringContaining("malformed expression"),
			});
		}
	});

	it("applies a json expression of canonical JSON", async () => {
		const rows = await applied(
			table,
			{ kind: "put", table: TABLE, row: { id: "a", done: false }, version: 1, columns: {} },
			{
				kind: "update",
				table: TABLE,
				key: { id: "a" },
				set: { note: { json: null } as never, done: true },
				columns: {},
				count: 1,
			},
		);
		expect(rows).toEqual([{ id: "a", done: 1, note: "null", meta: null, meta$v: null, $v: 1 }]);
	});
});
