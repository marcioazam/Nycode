// The share store (`plugins/sharing/links/store.ts`, `Shares`' tables in the server's Chord store): one guest holds grants to
// several sessions, removal and link resets end one grant each, people and emails follow the grants.

import assert from "node:assert/strict";
import { test } from "node:test";
import { constant, openStore, sqliteBackend } from "@nycode/chord";
import { openNodeSqliteDatabase } from "@nycode/chord/sqlite/node";
import { BACKGROUND_CONTEXT as context, query, Session } from "@p2/app/v1";
import { Shares } from "../../../plugins/sharing/contract.ts";
import {
	emailGrantsOf,
	GrantRows,
	GuestRows,
	LinkRows,
	openEmails,
	peopleOf,
	ShareStore,
	type ShareTables,
	sortedLinks,
} from "../../../plugins/sharing/links/store.ts";
import { normalizeEmail } from "../../../plugins/sharing/server.ts";
import { createHost, defineFacet } from "../../../src/runtime/chord.ts";
import { HOST } from "../../../src/runtime/principals.ts";

/** A `ShareStore` on an in-memory server store, with reads of its links, people and email grants. */
async function shareStore() {
	const store = await openStore(sqliteBackend(await openNodeSqliteDatabase(":memory:")), context);
	const host = createHost({ principal: HOST, store, onError: (error) => assert.fail(String(error)) });
	let found:
		| {
				db: ShareStore;
				tables: ShareTables;
				read: () => Promise<{
					links: ReturnType<typeof sortedLinks>;
					people: ReturnType<typeof peopleOf>;
					emails: ReturnType<typeof emailGrantsOf>;
				}>;
		  }
		| undefined;
	const refused = () => Promise.reject(new Error("not in this test"));
	await host.load(
		[
			{
				name: "p2.shares-test",
				facet: defineFacet((h) =>
					h.serve(Shares, (_params, self) => {
						const links = self.table(LinkRows);
						const guests = self.table(GuestRows);
						const grants = self.table(GrantRows);
						const all = async <T>(items: AsyncIterable<T>) => {
							const list: T[] = [];
							for await (const item of items) list.push(item);
							return list;
						};
						const tables: ShareTables = { links, guests, grants, tx: (fn, inner) => self.tx(fn, inner) };
						found = {
							db: new ShareStore(tables),
							tables,
							read: async () => {
								const guestRows = new Map(
									(await all(guests.rows(query(GuestRows), context))).map((row) => [row.id, row]),
								);
								const grantRows = await all(grants.rows(query(GrantRows), context));
								return {
									links: sortedLinks(await all(links.rows(query(LinkRows), context))),
									people: peopleOf(grantRows, guestRows),
									emails: emailGrantsOf(grantRows, guestRows),
								};
							},
						};
						return {
							links: constant([]),
							emails: constant([]),
							people: constant([]),
							admissions: constant([]),
							invites: constant(false),
							authenticate: refused,
							authenticateEmail: refused,
							authenticateAdmission: refused,
							grant: refused,
							active: refused,
							invited: refused,
							link: refused,
							share: refused,
							remove: refused,
							join: refused,
							joinAdmission: refused,
							invite: refused,
						};
					}),
				),
			},
		],
		context,
	);
	const ref = await host.get(Shares, {}, context);
	if (found === undefined) throw new Error("Shares did not activate");
	return {
		...found,
		close: async () => {
			ref.release();
			await host.close(context);
			await store.close(context);
		},
	};
}

test("a guest holds several sessions; removal and link resets end one grant each", async (t) => {
	const { db, read, close } = await shareStore();
	t.after(close);
	await db.link("s1", "view", false, context);
	await db.link("s2", "full", false, context);
	const [first, second] = (await read()).links;
	assert(first && second);

	const joined = await db.join(first, "Bob", undefined, context);
	assert(joined.cookie);
	const bob = await db.guestOfCookie(joined.cookie, context);
	assert(bob);
	assert.deepEqual(
		await db.join(second, "ignored", bob, context),
		{ guest: bob.id, changed: true },
		"the same browser gains s2",
	);
	assert.deepEqual((await db.grants(bob.id, context)).map(({ session, mode }) => [session, mode]).sort(), [
		["s1", "view"],
		["s2", "full"],
	]);
	assert.equal((await db.guest(bob.id, context))?.revision, 2);
	assert.deepEqual(await db.join(second, "ignored", await db.guest(bob.id, context), context), {
		guest: bob.id,
		changed: false,
	});

	const ann = await db.share("s1", "ann@example.com", "Ann@Example.com", "view", context);
	await db.share("s2", "ann@example.com", "Ann@Example.com", "full", context);
	assert.equal((await db.guestOfEmail("ann@example.com", context))?.id, ann.guest);
	assert.deepEqual(
		openEmails((await read()).emails, () => true),
		["ann@example.com"],
	);
	assert.deepEqual(
		openEmails((await read()).emails, (session) => session !== "s1" && session !== "s2"),
		[],
		"archived sessions report nobody",
	);
	assert.equal((await read()).people.length, 2);

	assert.equal(await db.remove("s1", ann.guest, context), true);
	assert.deepEqual(
		(await read()).people.map((person) => person.session),
		["s2"],
	);
	await db.share("s1", "ann@example.com", "Ann@Example.com", "view", context);
	assert.equal((await read()).people.length, 2, "sharing again gives a removed person access again");

	assert.deepEqual(await db.link("s1", "view", true, context), [bob.id]);
	assert.deepEqual(
		(await db.grants(bob.id, context)).map(({ session }) => session),
		["s2"],
		"a link reset ends only the grants made through it",
	);
	assert.equal(await db.linkByToken(first.token, context), undefined, "the old token ended");
});

test("guest names are made unique", async (t) => {
	const { db, read, close } = await shareStore();
	t.after(close);
	await db.link("s1", "view", false, context);
	const [link] = (await read()).links;
	assert(link);
	const names: string[] = [];
	for (let index = 0; index < 3; index++) {
		const joined = await db.join(link, " Alice ", undefined, context);
		names.push((await db.guest(joined.guest, context))?.name ?? "");
	}
	assert.deepEqual(names, ["Alice", "Alice (2)", "Alice (3)"]);
	await assert.rejects(db.join(link, "  ", undefined, context), /Choose a guest name/);
});

test("emails normalize as Radius normalizes them", () => {
	assert.equal(normalizeEmail(" Ann.Example@GoogleMail.com "), "annexample@gmail.com");
	assert.equal(normalizeEmail("Bob@Bücher.example"), "bob@xn--bcher-kva.example");
	assert.equal(normalizeEmail("not an address"), null);
});

test("bump, grants, link reset, and join handle more than 1,000 grants without truncation", async (t) => {
	const { db, tables, read, close } = await shareStore();
	t.after(close);

	await db.link("s-many", "view", false, context);
	const [viewLink] = (await read()).links;
	assert(viewLink);

	// 1,005 guests on one session: first 1,000 by email, last 5 through the view link (so they sort past row 1,000).
	const totalGuests = 1005;
	await tables.tx((tx) => {
		for (let i = 0; i < totalGuests; i++) {
			const id = `g${String(i).padStart(4, "0")}`;
			tx.put(tables.guests, { id, name: id, revision: 1, lastSeen: 0 });
			tx.put(tables.grants, {
				session: Session({ id: "s-many" }),
				guest: id,
				mode: "view",
				...(i >= 1000 ? { linkId: viewLink.id } : {}),
				removed: false,
				grantedAt: i,
			});
		}
		// One guest with 1,005 sessions.
		tx.put(tables.guests, { id: "heavy", name: "Heavy", revision: 1, lastSeen: 0 });
		for (let i = 0; i < totalGuests; i++) {
			tx.put(tables.grants, {
				session: Session({ id: `sess-${String(i).padStart(4, "0")}` }),
				guest: "heavy",
				mode: "view",
				removed: false,
				grantedAt: i,
			});
		}
	}, context);

	const bumped = await db.bump("s-many", context);
	assert.equal(bumped.length, totalGuests);
	assert.equal((await db.guest("g0000", context))?.revision, 2);
	assert.equal((await db.guest("g1004", context))?.revision, 2);

	const heavyGrants = await db.grants("heavy", context);
	assert.equal(heavyGrants.length, totalGuests);

	const ended = await db.link("s-many", "view", true, context);
	assert.deepEqual(ended.sort(), ["g1000", "g1001", "g1002", "g1003", "g1004"]);

	// Join enforces MAX_GUESTS_PER_LINK even when >1,000 non-link grants precede the link's 1,000 grants.
	await db.link("s-limit", "full", false, context);
	const fullLink = (await read()).links.find((l) => l.session === "s-limit");
	assert(fullLink);
	await tables.tx((tx) => {
		for (let i = 0; i < 1100; i++) {
			const id = `a${String(i).padStart(4, "0")}`;
			tx.put(tables.grants, {
				session: Session({ id: "s-limit" }),
				guest: id,
				mode: "view",
				removed: false,
				grantedAt: i,
			});
		}
		for (let i = 0; i < 1000; i++) {
			const id = `z${String(i).padStart(4, "0")}`;
			tx.put(tables.grants, {
				session: Session({ id: "s-limit" }),
				guest: id,
				mode: "full",
				linkId: fullLink.id,
				removed: false,
				grantedAt: i,
			});
		}
	}, context);
	await assert.rejects(db.join(fullLink, "Overflow", undefined, context), /Guest limit reached/);
});
