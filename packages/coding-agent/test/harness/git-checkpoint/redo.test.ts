import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { YES_REMOVE_FILES } from "../../../src/extensions/git-checkpoint/checkpoints.ts";
import { makeRoot, startSession } from "./session-helper.ts";

const area = makeRoot();
let seq = 0;
const start = (name = `redo-${++seq}`) => startSession({ ...area, name });

afterEach(() => vi.unstubAllEnvs());
afterAll(() => area.dispose());

describe("/redo", () => {
	it("restores the files a code rewind overwrote", async () => {
		const s = await start();
		s.write("a.txt", "orig");
		await s.run("u1", () => s.edit("a.txt", "v1"));
		await s.run("u2", () => s.edit("a.txt", "v2"));

		await s.rewind(1, "code");
		expect(s.read("a.txt")).toBe("orig");

		await s.redo();
		expect(s.read("a.txt")).toBe("v2");
		expect(s.notes.at(-1)?.[0]).toContain("Refeito");
	});

	it("is one level: a second /redo has nothing to do", async () => {
		const s = await start();
		s.write("a.txt", "orig");
		await s.run("u1", () => s.edit("a.txt", "v1"));
		await s.run("u2");
		await s.rewind(1, "code");
		await s.redo();
		s.write("a.txt", "later");

		await s.redo();
		expect(s.notes.at(-1)).toEqual(["Nada para refazer", "info"]);
		expect(s.read("a.txt")).toBe("later");
	});

	it("says so when no rewind happened", async () => {
		const s = await start();
		await s.redo();
		expect(s.notes.at(-1)).toEqual(["Nada para refazer", "info"]);
	});

	it("navigates back to the leaf the conversation rewind left", async () => {
		const s = await start();
		await s.run("u1");
		await s.run("u2");
		s.state.leaf = "assistant-9";

		await s.rewind(1, "conversation");
		expect(s.navigated).toEqual(["u1"]);

		await s.redo();
		expect(s.navigated).toEqual(["u1", "assistant-9"]);
		expect(s.state.leaf).toBe("assistant-9");
	});

	it("is discarded when a new checkpoint is recorded", async () => {
		const s = await start();
		s.write("a.txt", "orig");
		await s.run("u1", () => s.edit("a.txt", "v1"));
		await s.run("u2", () => s.edit("a.txt", "v2"));
		await s.rewind(1, "code");

		await s.run("u3");
		await s.redo();
		expect(s.notes.at(-1)).toEqual(["Nada para refazer", "info"]);
		expect(s.read("a.txt")).toBe("orig");
	});

	it("removes a file the rewind recreated only after the user confirms", async () => {
		const confirmed = await start();
		confirmed.write("b.txt", "b0");
		await confirmed.run("u1", () => confirmed.edit("b.txt", "b1"));
		confirmed.remove("b.txt");
		await confirmed.run("u2");
		await confirmed.rewind(1, "code");
		expect(confirmed.read("b.txt")).toBe("b0");

		confirmed.answers.push(YES_REMOVE_FILES);
		await confirmed.redo();
		expect(confirmed.exists("b.txt")).toBe(false);
		expect(confirmed.prompts.at(-1)).toContain("b.txt");

		const declined = await start();
		declined.write("b.txt", "b0");
		await declined.run("u1", () => declined.edit("b.txt", "b1"));
		declined.remove("b.txt");
		await declined.run("u2");
		await declined.rewind(1, "code");
		await declined.redo(); // default answer is the last option: keep
		expect(declined.read("b.txt")).toBe("b0");
	});
});
