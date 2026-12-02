// Kimi audit finding 23, item 1 (experimental.todoHint): one `Next:` / `Several items` line on the text result of
// the `todo` tool after an action that changes status. Off by default: the result and the provider payload are
// then exactly what they were before.
import { fauxAssistantMessage, fauxToolCall, type JsonObject, type TranscriptContext } from "@nycode/ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import todoExtension from "../src/extensions/todo/index.ts";
import { createHarness, type Harness } from "./suite/harness.ts";

interface Entry {
	id: number;
	text: string;
	status: string;
}
interface Result {
	content: { type: "text"; text: string }[];
	details: { action: string; todos: Entry[]; nextId: number };
}

const NEXT = (id: number, text: string) => `Next: #${id} ${text}. Start it before working on it.`;
const SEVERAL = "Several items are in progress; keep one in progress at a time.";

afterEach(() => vi.unstubAllEnvs());

/** Boots the extension against a stub API; `entries` seeds the list through a persisted snapshot. */
function boot(experimental: Record<string, boolean>, todos: Entry[] = []) {
	let tool: any;
	const handlers = new Map<string, (...a: any[]) => any>();
	const entries = todos.length
		? [{ type: "custom", customType: "nycode:todo", data: { todos, nextId: todos.length + 1 } }]
		: [];
	const nycode: any = {
		events: { emit: () => {}, on: () => {} },
		getSettings: () => ({ experimental }),
		on: (name: string, handler: (...a: unknown[]) => unknown) => handlers.set(name, handler),
		registerCommand: () => {},
		registerTool: (t: unknown) => {
			tool = t;
		},
		appendEntry: () => {},
	};
	todoExtension(nycode);
	const ctx: any = { hasUI: false, cwd: process.cwd(), sessionManager: { getBranch: () => entries } };
	handlers.get("session_start")?.({}, ctx);
	return {
		run: (params: object): Promise<Result> => tool.execute("id", params, undefined, undefined, ctx),
	};
}

const text = (r: Result) => r.content[0].text;
const item = (id: number, status: string, t = `item ${id}`): Entry => ({ id, text: t, status });

describe("experimental.todoHint: result text", () => {
	it("on: open items and none in progress after complete name the next one", async () => {
		const b = boot({ todoHint: true }, [item(1, "in_progress", "alpha"), item(2, "pending", "beta")]);
		expect(text(await b.run({ action: "complete", id: 1 }))).toBe(`Completed #1: alpha\n${NEXT(2, "beta")}`);
	});

	it("on: fail, block and cancel of the item in progress hint the next open item", async () => {
		for (const action of ["fail", "block", "cancel"]) {
			const b = boot({ todoHint: true }, [item(1, "in_progress", "alpha"), item(2, "pending", "beta")]);
			expect(
				text(await b.run({ action, id: 1, reason: "r" }))
					.split("\n")
					.at(-1),
			).toBe(NEXT(2, "beta"));
		}
	});

	it("on: more than one item in progress asks for one at a time", async () => {
		const b = boot({ todoHint: true }, [item(1, "in_progress"), item(2, "in_progress"), item(3, "pending")]);
		expect(text(await b.run({ action: "block", id: 3, reason: "r" }))).toBe(
			`Marked #3 blocked: item 3 (r)\n${SEVERAL}`,
		);
	});

	it("on: completing the last open item adds no line", async () => {
		const b = boot({ todoHint: true }, [item(1, "completed"), item(2, "in_progress", "beta")]);
		expect(text(await b.run({ action: "complete", id: 2 }))).toBe("Completed #2: beta");
	});

	it("on: start leaves one item in progress, so no line", async () => {
		const b = boot({ todoHint: true }, [item(1, "pending"), item(2, "pending")]);
		expect(text(await b.run({ action: "start", id: 1 }))).toBe("Started #1: item 1");
	});

	it("on: add, list, delete, clear, confirm and errors add no line", async () => {
		const b = boot({ todoHint: true }, [item(1, "pending", "alpha")]);
		expect(text(await b.run({ action: "add", text: "beta" }))).toBe("Added todo #2: beta");
		expect(text(await b.run({ action: "list" }))).toBe("[ ] #1: alpha\n[ ] #2: beta");
		expect(text(await b.run({ action: "confirm" }))).toBe("Confirmed: the list is accurate as it is.");
		expect(text(await b.run({ action: "delete", id: 2 }))).toBe("Deleted #2: beta");
		expect(text(await b.run({ action: "complete", id: 9 }))).toBe("Error: #9 not found");
		expect(text(await b.run({ action: "clear" }))).toBe("Cleared 1 todos");
	});

	it("on: truncation never splits a surrogate pair", async () => {
		const long = `${"x".repeat(79)}😀tail`;
		const b = boot({ todoHint: true }, [item(1, "in_progress", "a"), item(2, "pending", long)]);
		const r = await b.run({ action: "complete", id: 1 });
		expect(text(r).split("\n")[1]).toBe(NEXT(2, `${"x".repeat(79)}😀`));
	});

	it("on: truncates the item text to 80 characters and keeps details unchanged", async () => {
		const long = "x".repeat(200);
		const b = boot({ todoHint: true }, [item(1, "in_progress", "a"), item(2, "pending", long)]);
		const r = await b.run({ action: "complete", id: 1 });
		expect(text(r).split("\n")[1]).toBe(NEXT(2, "x".repeat(80)));
		const off = boot({}, [item(1, "in_progress", "a"), item(2, "pending", long)]);
		expect((await off.run({ action: "complete", id: 1 })).details).toEqual(r.details);
	});

	it("on through the NYCODE_EXP_TODO_HINT variable", async () => {
		vi.stubEnv("NYCODE_EXP_TODO_HINT", "1");
		const b = boot({}, [item(1, "in_progress", "alpha"), item(2, "pending", "beta")]);
		expect(text(await b.run({ action: "complete", id: 1 }))).toContain(NEXT(2, "beta"));
	});

	it("off (default and explicit): the text is what it always was", async () => {
		for (const experimental of [{}, { todoHint: false }] as Record<string, boolean>[]) {
			const a = boot(experimental, [item(1, "in_progress", "alpha"), item(2, "pending", "beta")]);
			expect(text(await a.run({ action: "complete", id: 1 }))).toBe("Completed #1: alpha");
			const s = boot(experimental, [item(1, "in_progress"), item(2, "in_progress"), item(3, "pending")]);
			expect(text(await s.run({ action: "block", id: 3, reason: "r" }))).toBe("Marked #3 blocked: item 3 (r)");
		}
	});
});

describe("experimental.todoHint: provider payload", () => {
	const harnesses: Harness[] = [];
	afterEach(() => {
		while (harnesses.length > 0) harnesses.pop()?.cleanup();
	});

	const call = (params: JsonObject) => fauxAssistantMessage([fauxToolCall("todo", params)], { stopReason: "toolUse" });

	/** Runs a todo session on the faux provider and returns the last request exactly as the provider got it. */
	async function lastRequest(experimental: Record<string, boolean>): Promise<string> {
		const captured: TranscriptContext[] = [];
		const harness = await createHarness({
			initialActiveToolNames: ["todo"],
			extensionFactories: [todoExtension],
			settings: { experimental },
		});
		harnesses.push(harness);
		harness.setResponses([
			call({ action: "add", text: "alpha" }),
			call({ action: "add", text: "beta" }),
			call({ action: "start", id: 1 }),
			call({ action: "complete", id: 1 }),
			(ctx) => {
				captured.push(structuredClone(ctx));
				return fauxAssistantMessage("done");
			},
		]);
		await harness.session.prompt("plan it");
		expect(captured).toHaveLength(1);
		// Ids, timestamps, durations, api names and the temp dir differ per run; the rest is what the provider receives.
		const volatile = new Set(["id", "toolCallId", "timestamp", "durationMs", "api", "usage"]);
		return JSON.stringify(captured[0], (key, value) => (volatile.has(key) ? undefined : value)).replaceAll(
			harness.tempDir,
			"<tmp>",
		);
	}

	it("off: the request is identical with the key absent or false, and has no hint text", async () => {
		const absent = await lastRequest({});
		expect(await lastRequest({ todoHint: false })).toBe(absent);
		expect(absent).toContain("Completed #1: alpha");
		expect(absent).not.toContain("Start it before working on it");
	});

	it("on: the request differs from the off one only by the hint line", async () => {
		const off = await lastRequest({});
		const on = await lastRequest({ todoHint: true });
		expect(on).toContain(NEXT(2, "beta"));
		expect(on.replace(`\\n${NEXT(2, "beta")}`, "")).toBe(off);
	});
});
