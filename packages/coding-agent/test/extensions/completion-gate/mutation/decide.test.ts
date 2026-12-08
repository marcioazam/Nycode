// Mutation tests targeting src/extensions/completion-gate/index.ts: decideCompletionGate pass/fail evidence rules.
import { describe, expect, it } from "vitest";
import { decideCompletionGate } from "../../../../src/extensions/completion-gate/index.ts";

type Entry = Record<string, unknown>;
let n = 0;
const id = () => `e${++n}`;
const user = (): Entry => ({ type: "message", id: id(), message: { role: "user", content: "go" } });
const say = (text = "done"): Entry => ({
	type: "message",
	id: id(),
	message: { role: "assistant", content: [{ type: "text", text }] },
});
const call = (name: string, args: Record<string, unknown>, callId = `c${n + 1}`): Entry => ({
	type: "message",
	id: id(),
	message: { role: "assistant", content: [{ type: "toolCall", id: callId, name, arguments: args }] },
});
const result = (callId: string, isError: boolean, text: string): Entry => ({
	type: "message",
	id: id(),
	message: { role: "toolResult", toolCallId: callId, isError, content: [{ type: "text", text }] },
});
const edit = (path: string): Entry => call("edit", { path, edits: [] });
const write = (path: string): Entry => call("write", { path, content: "x" });
const bash = (command: string, callId: string, opts: { isError?: boolean; out?: string } = {}): Entry[] => [
	call("bash", { command }, callId),
	result(callId, opts.isError ?? false, opts.out ?? "ok"),
];
const action = (entries: Entry[], cwd?: string) => decideCompletionGate(entries, cwd).action;

describe("decideCompletionGate edits", () => {
	it("write of a code file counts as an edit", () => {
		expect(action([user(), write("a.ts"), say()])).toBe("block");
	});

	it("editing non-code extensions does not count", () => {
		for (const f of ["a.md", "a.json", "a.txt", "a.yaml", "a.toml", "a.css", "a.html", "Makefile"]) {
			expect(action([user(), edit(f), say()]), f).toBe("none");
		}
	});

	it("editing code extensions counts", () => {
		for (const f of [
			"a.py",
			"a.ts",
			"a.tsx",
			"a.js",
			"a.mjs",
			"a.go",
			"a.rs",
			"a.java",
			"a.rb",
			"a.c",
			"a.h",
			"a.cpp",
			"a.sh",
			"a.sql",
			"a.tf",
			"a.vue",
			"a.zig",
			"a.PY",
		]) {
			expect(action([user(), edit(f), say()]), f).toBe("block");
		}
	});

	it("a scratch file in the temp directory does not count", () => {
		expect(action([user(), edit("/tmp/scratch-test-xyz.ts"), say()], "/some/project")).toBe("none");
	});

	it("a temp-looking path inside the cwd counts", () => {
		expect(action([user(), edit("tmp/a.ts"), say()], "/tmp")).toBe("block");
	});

	it("edits before the last user message do not count", () => {
		expect(action([edit("a.ts"), user(), say()])).toBe("none");
	});

	it("an edit before and a check after the user message pass", () => {
		expect(action([edit("a.ts"), user(), ...bash("vitest run", "b1"), say()])).toBe("none");
	});
});

describe("decideCompletionGate check outcomes", () => {
	it("a check with isError does not pass", () => {
		expect(action([user(), edit("a.ts"), ...bash("vitest run", "b1", { isError: true }), say()])).toBe("block");
	});

	it("a standalone EXIT= non-zero line does not pass", () => {
		expect(action([user(), edit("a.ts"), ...bash("vitest run", "b1", { out: "some output\nEXIT=1\n" }), say()])).toBe(
			"block",
		);
		expect(action([user(), edit("a.ts"), ...bash("vitest run", "b1", { out: "EXIT=0\n" }), say()])).toBe("none");
	});

	it("a non-zero EXIT inside text is fine when the command is not masked", () => {
		expect(action([user(), edit("a.ts"), ...bash("vitest run", "b1", { out: "tried EXIT=2 once" }), say()])).toBe(
			"none",
		);
	});

	it("a masked command with a failure marker in the output does not pass", () => {
		expect(
			action([user(), edit("a.ts"), ...bash("vitest run || true", "b1", { out: "3 failed tests\n" }), say()]),
		).toBe("block");
	});

	it("a masked command with a clean output passes", () => {
		expect(action([user(), edit("a.ts"), ...bash("vitest run || true", "b1", { out: "all good\n" }), say()])).toBe(
			"none",
		);
	});

	it("a pipe without pipefail is masked", () => {
		expect(
			action([user(), edit("a.ts"), ...bash("vitest run | tail -5", "b1", { out: "error TS2345\n" }), say()]),
		).toBe("block");
		expect(
			action([
				user(),
				edit("a.ts"),
				...bash("set -o pipefail; vitest run | tail -5", "b1", { out: "error TS2345\n" }),
				say(),
			]),
		).toBe("none");
	});

	it("failure markers: common runners", () => {
		for (const out of [
			"1 failed\n",
			"2 errors found\n",
			"error TS1234 x\n",
			"test result: FAILED\n",
			"npm ERR! x\n",
		]) {
			expect(action([user(), edit("a.ts"), ...bash("vitest || true", "b1", { out }), say()]), out).toBe("block");
		}
	});

	it("zero-count summaries are not failures", () => {
		for (const out of ["0 failed\n", "# fail 0\n", "Found 0 errors\n"]) {
			expect(action([user(), edit("a.ts"), ...bash("vitest || true", "b1", { out }), say()]), out).toBe("none");
		}
	});

	it("$? in the command masks the exit status", () => {
		expect(action([user(), edit("a.ts"), ...bash("vitest; echo $?", "b1", { out: "1 failed\n" }), say()])).toBe(
			"block",
		);
	});
});

describe("decideCompletionGate gate-runner", () => {
	const gateCall = (callId: string): Entry => call("subagent", { agent: "gate-runner" }, callId);

	it("a passing gate-runner report counts", () => {
		const entries = [
			user(),
			edit("a.ts"),
			gateCall("g1"),
			result("g1", false, "status: complete\nall checks passed, exit 0 everywhere"),
			say(),
		];
		expect(action(entries)).toBe("none");
	});

	it("a gate-runner report with a non-zero exit does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			gateCall("g1"),
			result("g1", false, "check lint exit: 1 in 3s\nstatus: complete"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("an empty or stub gate-runner output does not count", () => {
		for (const out of ["", "(no output)", "Started background run xyz"]) {
			const entries = [user(), edit("a.ts"), gateCall("g1"), result("g1", false, out), say()];
			expect(action(entries), JSON.stringify(out)).toBe("block");
		}
	});

	it("a first line with a bad status does not count", () => {
		for (const first of ["incomplete: ran out", "blocked: scope", "cancelled", "failed"]) {
			const entries = [user(), edit("a.ts"), gateCall("g1"), result("g1", false, `${first}\nexit 0`), say()];
			expect(action(entries), first).toBe("block");
		}
	});

	it("a timed-out or failed agent line does not count", () => {
		const entries = [user(), edit("a.ts"), gateCall("g1"), result("g1", false, "Agent failed: boom\nexit 0"), say()];
		expect(action(entries)).toBe("block");
		const entries2 = [user(), edit("a.ts"), gateCall("g1"), result("g1", false, "run timed out\nexit 0"), say()];
		expect(action(entries2)).toBe("block");
	});

	it("a partial output marker does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			gateCall("g1"),
			result("g1", false, "[Output is partial: x]\nexit 0"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a subagent of another agent is not a check", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "explore" }, "g1"),
			result("g1", false, "done"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a tasks array with a gate-runner counts as a check call", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { tasks: [{ agent: "gate-runner", task: "x" }] }, "g1"),
			result("g1", false, "status: complete"),
			say(),
		];
		expect(action(entries)).toBe("none");
	});

	it("a bash check call without a matching result stays unpassed", () => {
		expect(action([user(), edit("a.ts"), call("bash", { command: "vitest" }, "b1"), say()])).toBe("block");
	});
});

describe("decideCompletionGate turn shape", () => {
	it("blocks at most once per turn", () => {
		const entries = [user(), edit("a.ts"), { type: "custom", customType: "completion-gate", data: {} }, say()];
		expect(action(entries)).toBe("none");
	});

	it("plan mode disables the gate", () => {
		const entries = [
			user(),
			{ type: "custom", customType: "plan-mode", data: { enabled: true } },
			edit("a.ts"),
			say(),
		];
		expect(action(entries)).toBe("none");
	});

	it("plan mode disabled again re-enables the gate", () => {
		const entries = [
			user(),
			{ type: "custom", customType: "plan-mode", data: { enabled: false } },
			edit("a.ts"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("lists at most the last five edited files", () => {
		const entries = [user(), ...["a.ts", "b.ts", "c.ts", "d.ts", "e.ts", "f.ts"].map(edit), say()];
		const d = decideCompletionGate(entries);
		expect(d.action).toBe("block");
		if (d.action === "block") expect(d.files).toEqual(["b.ts", "c.ts", "d.ts", "e.ts", "f.ts"]);
	});

	it("file paths come from path or file_path arguments", () => {
		expect(action([user(), call("edit", { file_path: "z.ts" }), say()])).toBe("block");
		const d = decideCompletionGate([user(), call("edit", { file_path: "z.ts" }), say()]);
		if (d.action === "block") expect(d.files).toEqual(["z.ts"]);
	});
});

describe("decideCompletionGate background gate-runner", () => {
	const launch = (callId: string): Entry[] => [
		call("subagent", { agent: "gate-runner" }, callId),
		result(callId, false, "Started background run abc123"),
	];
	const bgDone = (agent: string, state: string, body: string): Entry => ({
		type: "custom_message",
		customType: "subagent-background",
		content: `Background subagent run abc123 (${agent}) ${state} after 4 turns.\n\n${body}`,
	});

	it("a background gate-runner launched this turn that finishes green counts", () => {
		const entries = [user(), edit("a.ts"), ...launch("g1"), bgDone("gate-runner", "done", "status: complete"), say()];
		expect(action(entries)).toBe("none");
	});

	it("a background completion without a launch this turn does not count", () => {
		const entries = [user(), edit("a.ts"), bgDone("gate-runner", "done", "status: complete"), say()];
		expect(action(entries)).toBe("block");
	});

	it("a background completion of another agent does not count", () => {
		const entries = [user(), edit("a.ts"), ...launch("g1"), bgDone("explore", "done", "status: complete"), say()];
		expect(action(entries)).toBe("block");
	});

	it("a non-done state does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			...launch("g1"),
			bgDone("gate-runner", "failed", "status: complete"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a red body in the background report does not count", () => {
		const entries = [user(), edit("a.ts"), ...launch("g1"), bgDone("gate-runner", "done", "check x exit: 2"), say()];
		expect(action(entries)).toBe("block");
	});
});

describe("decideCompletionGate mutation targeting", () => {
	it("an edit and a check in the same assistant entry: the check is not after the edit", () => {
		const both: Entry = {
			type: "message",
			id: id(),
			message: {
				role: "assistant",
				content: [
					{ type: "toolCall", id: "e1", name: "edit", arguments: { path: "a.ts" } },
					{ type: "toolCall", id: "b1", name: "bash", arguments: { command: "vitest" } },
				],
			},
		};
		const entries = [user(), both, result("b1", false, "ok"), say()];
		expect(action(entries)).toBe("block");
	});

	it("a check call before the edit in the same entry does not pass", () => {
		const both: Entry = {
			type: "message",
			id: id(),
			message: {
				role: "assistant",
				content: [
					{ type: "toolCall", id: "b1", name: "bash", arguments: { command: "vitest" } },
					{ type: "toolCall", id: "e1", name: "edit", arguments: { path: "a.ts" } },
				],
			},
		};
		const entries = [user(), both, result("b1", false, "ok"), say()];
		expect(action(entries)).toBe("block");
	});

	it("undefined holes in the entries array are skipped", () => {
		const entries = [user(), undefined as unknown as Entry, edit("a.ts"), undefined as unknown as Entry, say()];
		expect(action(entries)).toBe("block");
		const okEntries = [user(), edit("a.ts"), undefined as unknown as Entry, ...bash("vitest", "b1"), say()];
		expect(action(okEntries)).toBe("none");
	});

	it("a tool result with array-of-text content is read", () => {
		const r: Entry = {
			type: "message",
			id: id(),
			message: {
				role: "toolResult",
				toolCallId: "b1",
				isError: false,
				content: [
					{ type: "text", text: "part one " },
					{ type: "text", text: "part two" },
				],
			},
		};
		const entries = [user(), edit("a.ts"), call("bash", { command: "vitest" }, "b1"), r, say()];
		expect(action(entries)).toBe("none");
	});

	it("a tool result with string content is read", () => {
		const r: Entry = {
			type: "message",
			id: id(),
			message: { role: "toolResult", toolCallId: "b1", isError: false, content: "plain string ok" },
		};
		const entries = [user(), edit("a.ts"), call("bash", { command: "vitest || true" }, "b1"), r, say()];
		expect(action(entries)).toBe("none");
	});

	it("a tool result whose content has non-text blocks reads as empty", () => {
		const r: Entry = {
			type: "message",
			id: id(),
			message: {
				role: "toolResult",
				toolCallId: "g1",
				isError: false,
				content: [{ type: "image", data: "x" }],
			},
		};
		const entries = [user(), edit("a.ts"), call("subagent", { agent: "gate-runner" }, "g1"), r, say()];
		expect(action(entries)).toBe("block");
	});

	it("tool calls of a user message do not count", () => {
		const weirdUser: Entry = {
			type: "message",
			id: id(),
			message: {
				role: "user",
				content: [{ type: "toolCall", id: "e1", name: "edit", arguments: { path: "a.ts" } }],
			},
		};
		expect(action([weirdUser, say()])).toBe("none");
	});
});

describe("decideCompletionGate failure evidence targeting", () => {
	it("a bare EXIT=2 in a gate-runner report does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "checks done\nEXIT=2\nstatus: complete"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a JSON exit field in a gate-runner report does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, 'results {"exit": 3} end'),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a green gate-runner report counts", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, 'results {"exit": 0} end'),
			say(),
		];
		expect(action(entries)).toBe("none");
	});

	it("a background body with a launch stub inside does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "Started background run abc123"),
			{
				type: "custom_message",
				customType: "subagent-background",
				content: "Background subagent run abc123 (gate-runner) done after 2 turns.\n\nStarted background run zzz",
			},
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a background body with a partial marker does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "Started background run abc123"),
			{
				type: "custom_message",
				customType: "subagent-background",
				content: "Background subagent run abc123 (gate-runner) done after 2 turns.\n\n[Output is partial: x] ok",
			},
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a details-only background completion of the gate-runner counts", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "Started background run abc123"),
			{
				type: "custom_message",
				customType: "subagent-background",
				content: "status: complete, everything green",
				details: { agent: "gate-runner" },
			},
			say(),
		];
		expect(action(entries)).toBe("none");
	});
});

describe("decideCompletionGate entry-type discrimination", () => {
	it("a custom entry of another type does not read as plan-mode", () => {
		const entries = [user(), { type: "custom", customType: "other", data: { enabled: true } }, edit("a.ts"), say()];
		expect(action(entries)).toBe("block");
	});

	it("a non-custom entry with plan-mode-looking data does not disable the gate", () => {
		const entries = [
			user(),
			{ type: "custom_message", customType: "plan-mode", data: { enabled: true } },
			edit("a.ts"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a custom entry of another type does not count as the once-per-turn mark", () => {
		const entries = [user(), edit("a.ts"), { type: "custom", customType: "other", data: {} }, say()];
		expect(action(entries)).toBe("block");
	});

	it("a read call with a code path is not an edit", () => {
		expect(action([user(), call("read", { path: "a.ts" }), say()])).toBe("none");
	});

	it("a custom_message of another type is not a background completion", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "Started background run abc123"),
			{
				type: "custom_message",
				customType: "other",
				content: "Background subagent run abc123 (gate-runner) done after 2 turns.\n\nstatus: complete",
			},
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a details-only background completion of another agent does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "Started background run abc123"),
			{
				type: "custom_message",
				customType: "subagent-background",
				content: "status: complete",
				details: { agent: "explore" },
			},
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a background completion failing the gate checks does not count even with a launch", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "Started background run abc123"),
			{
				type: "custom_message",
				customType: "subagent-background",
				content: "Background subagent run abc123 (gate-runner) done after 2 turns.\n\n\n",
			},
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a lowercase exit=2 line in a gate-runner report does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "check lint exit=2 in 3s\nstatus: complete"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a first line with leading spaces is trimmed before the status check", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "incomplete: ran out of turns\nexit: 0"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("an exit_code field in a gate-runner report does not count", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { agent: "gate-runner" }, "g1"),
			result("g1", false, "lint exit_code: 2\nstatus: complete"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a custom_message with the completion-gate customType is not the once-per-turn mark", () => {
		const entries = [user(), edit("a.ts"), { type: "custom_message", customType: "completion-gate" }, say()];
		expect(action(entries)).toBe("block");
	});

	it("a tasks array without a gate-runner is not a check", () => {
		const entries = [
			user(),
			edit("a.ts"),
			call("subagent", { tasks: [{ agent: "explore", task: "x" }] }, "g1"),
			result("g1", false, "status: complete"),
			say(),
		];
		expect(action(entries)).toBe("block");
	});

	it("a gate-runner result without content is red, not a crash", () => {
		const r: Entry = {
			type: "message",
			id: id(),
			message: { role: "toolResult", toolCallId: "g1", isError: false },
		};
		const entries = [user(), edit("a.ts"), call("subagent", { agent: "gate-runner" }, "g1"), r, say()];
		expect(action(entries)).toBe("block");
	});

	it("a text block without string text is not gate output", () => {
		const r: Entry = {
			type: "message",
			id: id(),
			message: {
				role: "toolResult",
				toolCallId: "g1",
				isError: false,
				content: [{ type: "text", text: 1 }],
			},
		};
		const entries = [user(), edit("a.ts"), call("subagent", { agent: "gate-runner" }, "g1"), r, say()];
		expect(action(entries)).toBe("block");
	});

	it("failure text split across content blocks stays split", () => {
		const r: Entry = {
			type: "message",
			id: id(),
			message: {
				role: "toolResult",
				toolCallId: "b1",
				isError: false,
				content: [
					{ type: "text", text: "1 fail" },
					{ type: "text", text: "ed" },
				],
			},
		};
		const entries = [user(), edit("a.ts"), call("bash", { command: "vitest || true" }, "b1"), r, say()];
		expect(action(entries)).toBe("none");
	});

	it("without a user message an edit at entry zero still counts", () => {
		expect(action([edit("a.ts"), say()])).toBe("block");
	});

	it("a scratch file in /var/tmp does not count", () => {
		expect(action([user(), edit("/var/tmp/scratch-test-xyz.ts"), say()], "/some/project")).toBe("none");
	});
});
