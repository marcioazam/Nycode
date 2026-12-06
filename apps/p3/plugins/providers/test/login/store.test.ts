// The logins' store (`store.ts`): ordinary statements on its tables, on the types' catalogs and on the model settings'
// overrides search the key, never scan or sort; the one-time plaintext migration scans the login table. A credential
// is created once and replaced only with one of its own provider; a plaintext login migrates on reload, its retired
// SQLite pages erased, the cleanup waiting out a reader that pins the plaintext WAL; the device id is made once and
// kept across a reload. A refresh's behavior is `refresh.test.ts`'s.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { describe, it } from "node:test";
import { NodeSqliteDatabase } from "@nycode/chord/sqlite/node";
import {
	BACKGROUND_CONTEXT as context,
	createHost,
	openStore,
	type P3Principal,
	Server,
	sqliteBackend,
} from "@nycode/p3/v1";
import { FAUX_PROVIDER } from "../../../../test/plugins/faux-login/contract.ts";
import { eventually } from "../../../../test/until.ts";
import thingsServer from "../../../things/server.ts";
import { CatalogStore, LoginStore, ModelSettingsStore } from "../../contract.server.ts";
import { providerFacets } from "../hosts.ts";
import { CREDENTIAL, cutting, gated, OLD, served, valid } from "./store-fixture.ts";

describe("the store's statements", () => {
	// Its own host: the statements are recorded as SQLite prepares them.
	it("search the key, never scan or sort outside the one-time migration", async (t) => {
		const seen = new Set<string>();
		const database = new DatabaseSync(":memory:");
		const prepare = database.prepare.bind(database);
		database.prepare = (sql) => {
			const statement = prepare(sql);
			// This plugin's stores' tables (`providers.store`, `providers.catalog-store`, `providers.model-settings-store`).
			if (!/"providers\.[a-z-]*store:/.test(sql)) return statement;
			// Chord passes positional parameters only.
			const seeing =
				<R>(run: (...parameters: SQLInputValue[]) => R) =>
				(...parameters: SQLInputValue[]): R => {
					seen.add(sql);
					return run(...parameters);
				};
			return Object.assign(statement, {
				run: seeing(statement.run.bind(statement)),
				all: seeing(statement.all.bind(statement)),
				get: seeing(statement.get.bind(statement)),
				iterate: seeing(statement.iterate.bind(statement)),
			});
		};
		const stored = await openStore(sqliteBackend(new NodeSqliteDatabase(database)), context);
		const directory = await mkdtemp(join(tmpdir(), "p3-providers-store-"));
		const host = createHost<P3Principal>({
			address: Server(),
			principal: { kind: "server" },
			store: stored,
			onError: (error) => assert.fail(error.kind),
		});
		t.after(async () => {
			await host.close(context);
			await stored.close(context);
			await rm(directory, { recursive: true, force: true });
		});
		const facets = [
			{ name: "@earendil-works/p3-things", facet: thingsServer },
			...providerFacets(
				() => host,
				() => stored,
				() => join(directory, "data"),
			),
		];
		await host.load([...facets, gated().plugin, cutting().plugin], context);
		const store = await host.get(LoginStore, {}, context);
		await store.create({ thing: "t1", provider: FAUX_PROVIDER, credential: CREDENTIAL }, context);
		await store.replace({ thing: "t1", provider: FAUX_PROVIDER, credential: CREDENTIAL }, context);
		await store.create({ thing: "t2", provider: "gated", credential: valid("a") }, context);
		assert.equal((await store.logins.one.page({ thing: "t1" }, 1, context)).items.length, 1);
		await store.authorize({ thing: "t1" }, context);
		await store.authorize({ thing: "t2" }, context);
		await store.device({}, context);
		await store.remove({ thing: "t1" }, context);
		// The types' catalogs: a write and a read by provider (the login's models read it, `authorize`'s cut too).
		const catalogs = await host.get(CatalogStore, {}, context);
		await catalogs.write({ provider: "gated", entry: { models: [], lastModified: 0 }, at: 1 }, context);
		await catalogs.checked({ provider: "gated", at: 2 }, context);
		await catalogs.failed({ provider: "gated", at: 3 }, context);
		await catalogs.failed({ provider: "other", at: 3 }, context);
		assert.deepEqual(await catalogs.status({ provider: "gated" }, context), { checkedAt: 2, failedAt: 3 });
		assert.equal((await catalogs.catalogs.one.page({ provider: "gated" }, 1, context)).items.length, 1);
		// A new catalog's recut reads the provider's logins by its index.
		await store.create({ thing: "t3", provider: "cutting", credential: valid("c") }, context);
		await store.recut({ provider: "cutting" }, context);
		// The model settings things' overrides: a write, a read and a removal by the thing's id.
		const settings = await host.get(ModelSettingsStore, {}, context);
		await settings.set({ thing: "m1", overrides: [{ model: "x", hidden: true }] }, context);
		assert.equal((await settings.settings.one.page({ thing: "m1" }, 1, context)).items.length, 1);
		await settings.clear({ thing: "m1" }, context);
		assert.ok([...seen].some((sql) => sql.includes("providers.model-settings-store:")));
		assert.ok([...seen].some((sql) => sql.includes("providers.catalog-store:")));
		const lookups = [...seen].filter((sql) => /^(SELECT|UPDATE|DELETE)\b/.test(sql));
		assert.ok(lookups.length > 0);
		for (const sql of lookups) {
			// Version 3 reads the table once to find legacy plaintext rows; ordinary login paths remain keyed.
			if (sql.includes('FROM "providers.store:providers.logins"') && !sql.includes(" WHERE ")) continue;
			const plan = prepare(`EXPLAIN QUERY PLAN ${sql}`)
				.all(
					...sql
						.split("?")
						.slice(1)
						.map(() => 0),
				)
				.map((step) => String(step.detail));
			const bad = plan.filter((step) => /^SCAN /.test(step) || step.includes("TEMP B-TREE"));
			assert.deepEqual(bad, [], `${sql}: ${plan.join(" | ")}`);
		}
	});
});

describe("storing a credential", () => {
	it("creates a login's once; replaces it only with one of the same provider, never one gone", async (t) => {
		const { plugin } = gated();
		const host = await served(t, [plugin]);
		const store = await host.store();
		await store.create({ thing: "t", provider: "gated", credential: OLD }, context);
		const sealed = host.stored("t");
		assert.equal(sealed.credential, "null");
		assert.equal(typeof sealed.secret, "string");
		await assert.rejects(store.create({ thing: "t", provider: "gated", credential: OLD }, context));
		// A held worker keeps the provider's request code: another provider's credential would reach it.
		await assert.rejects(store.replace({ thing: "t", provider: FAUX_PROVIDER, credential: CREDENTIAL }, context));
		await store.replace({ thing: "t", provider: "gated", credential: valid("again") }, context);
		await store.remove({ thing: "t" }, context);
		await assert.rejects(store.replace({ thing: "t", provider: "gated", credential: valid("late") }, context));
	});

	it("migrates a plaintext login on reload without another sign-in and erases its retired SQLite pages", async (t) => {
		const { plugin } = gated();
		const host = await served(t, [plugin]);
		const marker = "MIGRATION-PRIVATE-MARKER-7ecb5f59";
		await (await host.store()).create({ thing: "t", provider: "gated", credential: valid(marker) }, context);
		await host.makePlaintext("t", valid(marker));
		assert.equal(host.stored("t").secret, null);
		await host.reload();
		await eventually(
			() => host.stored("t"),
			(row) => row.credential === "null" && typeof row.secret === "string" && !host.migrationPending(),
		);
		assert.deepEqual(host.errors, []);
		assert.equal((await (await host.store()).authorize({ thing: "t" }, context)).auth.apiKey, marker);
		for (const suffix of ["", "-wal", "-shm"]) {
			try {
				assert.ok(
					!readFileSync(`${host.path}${suffix}`).includes(Buffer.from(marker)),
					`marker remained in ${suffix}`,
				);
			} catch (error) {
				if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
			}
		}
	});

	it("keeps cleanup pending while a reader pins the plaintext WAL and finishes when the reader closes", async (t) => {
		const { plugin } = gated();
		const host = await served(t, [plugin]);
		const marker = "MIGRATION-BUSY-CHECKPOINT-3f2504e0";
		await (await host.store()).create({ thing: "t", provider: "gated", credential: valid(marker) }, context);
		await host.makePlaintext("t", valid(marker));
		const wal = `${host.path}-wal`;
		assert.ok(readFileSync(wal).includes(marker));

		const reader = new DatabaseSync(host.path, { readOnly: true });
		let token: string;
		try {
			reader.exec("BEGIN");
			const select = 'SELECT credential FROM "providers.store:providers.logins" WHERE thing = ?';
			assert.ok(String(reader.prepare(select).get("t")?.credential).includes(marker));
			await host.reload();
			const row = await eventually(
				() => host.stored("t"),
				(row) => typeof row.secret === "string" && (host.errors.length > 0 || !host.migrationPending()),
			);
			assert.ok(host.migrationPending(), "cleanup finished despite a reader pinning the plaintext WAL");
			assert.equal(host.errors[0]?.kind, "routine_failed");
			assert.ok(readFileSync(wal).includes(marker));
			assert.equal(row.credential, "null");
			token = String(row.secret);
		} finally {
			reader.close();
		}

		await eventually(
			() => host.migrationPending(),
			(pending) => !pending,
		);
		assert.equal(host.stored("t").secret, token, "cleanup did not migrate the login a second time");
		assert.equal((await (await host.store()).authorize({ thing: "t" }, context)).auth.apiKey, marker);
		assert.ok(!readFileSync(host.path).includes(marker));
		assert.ok(!readFileSync(wal).includes(marker));
	});
});

describe("the device id", () => {
	it("is made once and the same ever after, a reload too", async (t) => {
		const host = await served(t);
		const id = await (await host.store()).device({}, context);
		assert.equal(await (await host.store()).device({}, context), id);
		await host.reload();
		assert.equal(await (await host.store()).device({}, context), id);
	});
});
