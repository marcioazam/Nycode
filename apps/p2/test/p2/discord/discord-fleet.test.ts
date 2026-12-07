// Regression tests for S05R0-005: Fleet discord.json saves are serialized and never collide on a shared temp path.
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { Bot } from "../../../plugins/discord/bots/bot.ts";
import { Fleet } from "../../../plugins/discord/bots/fleet.ts";
import type { BotStatus } from "../../../plugins/discord/contract.ts";

describe("discord fleet", () => {
	it("serializes concurrent discord.json saves without temp-file collisions or lost bots", async (t) => {
		const dir = await mkdtemp(join(tmpdir(), "p2-discord-fleet-"));
		t.after(() => rm(dir, { recursive: true, force: true }));
		t.mock.method(Bot.prototype, "connect", async function (this: Bot, token: string): Promise<BotStatus> {
			const app = token.split(":")[0] ?? token;
			const status: BotStatus = {
				state: "connected",
				user: `Bot-${app}`,
				applicationId: `app-${app}`,
				inviteUrl: `https://discord.example/invite/${app}`,
				guilds: [],
			};
			this.status = status;
			return status;
		});
		t.mock.method(Bot.prototype, "close", async () => {});

		const fleet = await Fleet.open(dir);
		t.after(() => fleet.close());

		// Concurrent additions mutate #file.bots and save at once: none may fail with ENOENT or drop a bot.
		const tokens = Array.from({ length: 12 }, (_, index) => `tok-${index}`);
		const ids = await Promise.all(tokens.map((token) => fleet.add(token)));
		assert.equal(new Set(ids).size, tokens.length);

		const saved = JSON.parse(await readFile(join(dir, "discord.json"), "utf8")) as {
			bots: Record<string, { token: string; addedAt: number }>;
		};
		assert.deepEqual(Object.keys(saved.bots).sort(), [...ids].sort());
		for (const [index, id] of ids.entries()) assert.equal(saved.bots[id]?.token, tokens[index]);

		// Concurrent remove, setToken, and add converge to the exact in-memory state on disk.
		const [removedA, removedB, updated] = ids;
		assert(removedA && removedB && updated);
		const [addedId] = await Promise.all([
			fleet.add("tok-extra"),
			fleet.remove(removedA),
			fleet.remove(removedB),
			fleet.setToken(updated, "tok-2:v2"),
		]);
		assert.ok(addedId);
		const after = JSON.parse(await readFile(join(dir, "discord.json"), "utf8")) as {
			bots: Record<string, { token: string; addedAt: number }>;
		};
		assert.deepEqual(
			Object.keys(after.bots).sort(),
			fleet
				.views()
				.map((view) => view.id)
				.sort(),
		);
		assert.equal(after.bots[removedA], undefined);
		assert.equal(after.bots[removedB], undefined);
		assert.equal(after.bots[addedId]?.token, "tok-extra");
		assert.equal(after.bots[updated]?.token, "tok-2:v2");

		const leftover = (await readdir(dir)).filter((name) => name.endsWith(".tmp"));
		assert.deepEqual(leftover, [], "no temporary save files left behind");
	});

	it("rejects duplicate bot additions when two concurrent add calls use the same token", async (t) => {
		const dir = await mkdtemp(join(tmpdir(), "p2-discord-fleet-dup-"));
		t.after(() => rm(dir, { recursive: true, force: true }));
		let connects = 0;
		const releases: (() => void)[] = [];
		t.mock.method(Bot.prototype, "connect", async function (this: Bot, _token: string): Promise<BotStatus> {
			connects++;
			await new Promise<void>((resolve) => releases.push(resolve));
			const status: BotStatus = {
				state: "connected",
				user: "Bot-Same",
				applicationId: "app-same",
				inviteUrl: "https://discord.example/invite/same",
				guilds: [],
			};
			this.status = status;
			return status;
		});
		t.mock.method(Bot.prototype, "close", async () => {});

		const fleet = await Fleet.open(dir);
		t.after(() => fleet.close());

		const first = fleet.add("same-token");
		const second = fleet.add("same-token");
		const settled = Promise.allSettled([first, second]);
		// Wait until the first connect starts, then release all in-flight connects together.
		await new Promise((resolve) => setTimeout(resolve, 10));
		for (const release of releases.splice(0)) release();

		const results = await settled;
		const fulfilled = results.filter((result) => result.status === "fulfilled");
		const rejected = results.filter((result) => result.status === "rejected");
		assert.equal(fulfilled.length, 1, "exactly one concurrent add should succeed");
		assert.equal(rejected.length, 1, "the second concurrent add should reject");
		assert.match(String(rejected[0]?.reason), /added already/i);
		assert.equal(fleet.views().length, 1);
		// Also check whether both opened simultaneous Discord logins for the same token:
		assert.equal(connects, 1, "concurrent add with the same token should not open two simultaneous logins");
	});
});
