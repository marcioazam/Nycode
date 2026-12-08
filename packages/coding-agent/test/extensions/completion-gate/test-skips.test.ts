// Completion gate: net-added unconditional test-skip markers block once (port of #537 C07).
import { describe, expect, it } from "vitest";
import { decideCompletionGate } from "../../../src/extensions/completion-gate/index.ts";
import { detectAddedTestSkips, isTestFilePath } from "../../../src/extensions/completion-gate/test-skips.ts";

type Entry = Record<string, unknown>;
let n = 0;
const user = (): Entry => ({ type: "message", id: `e${++n}`, message: { role: "user", content: "do it" } });
const call = (name: string, args: Record<string, unknown>, callId: string): Entry => ({
	type: "message",
	id: `e${++n}`,
	message: { role: "assistant", content: [{ type: "toolCall", id: callId, name, arguments: args }] },
});
const result = (callId: string, toolName: string, isError = false): Entry => ({
	type: "message",
	id: `e${++n}`,
	message: { role: "toolResult", toolCallId: callId, toolName, isError, content: [{ type: "text", text: "ok" }] },
});
const passingCheck = (callId: string): Entry[] => [
	call("bash", { command: "npm test" }, callId),
	result(callId, "bash"),
];

describe("detectAddedTestSkips", () => {
	it("recognizes test files and leaves fixtures and snapshots out", () => {
		expect(isTestFilePath("src/a.test.ts")).toBe(true);
		expect(isTestFilePath("pkg/tests/sub/a.py")).toBe(true);
		expect(isTestFilePath("test_x.py")).toBe(true);
		expect(isTestFilePath("foo_test.go")).toBe(true);
		expect(isTestFilePath("C:\\repo\\a.spec.js")).toBe(true);
		expect(isTestFilePath("src/a.ts")).toBe(false);
		expect(isTestFilePath("test/fixtures/a.test.ts")).toBe(false);
		expect(isTestFilePath("test/__snapshots__/a.test.ts.snap")).toBe(false);
	});

	it("reports each unconditional marker family", () => {
		const cases: Array<[string, string, string]> = [
			["a.test.ts", 'it.skip("x", () => {})', ".skip("],
			["a.test.ts", 'describe.only("x", () => {})', ".only("],
			["a.test.ts", 'xdescribe("x", () => {})', "xit/xtest/xdescribe"],
			["test_a.py", "@pytest.mark.skip(reason='later')", "@pytest.mark.skip/xfail"],
			["test_a.py", "    pytest.skip('later')", "pytest.skip("],
			["test_a.py", "@unittest.skip('later')", "@unittest.skip"],
			["a_test.go", '\tt.Skip("later")', "t.Skip("],
			["tests/a.rs", "#[ignore]", "#[ignore]"],
			["src/test/ATest.java", "@Disabled", "@Disabled/@Ignore"],
		];
		for (const [path, content, label] of cases) {
			expect(detectAddedTestSkips([{ name: "write", path, args: { content } }])).toEqual([
				{ file: path, markers: [label] },
			]);
		}
	});

	it("ignores conditional forms, comments, non-test files and unchanged or removed skips", () => {
		const none = [
			{ name: "write" as const, path: "a.test.ts", args: { content: 'it.skipIf(win)("x", () => {})\n// it.skip(' } },
			{
				name: "write" as const,
				path: "test_a.py",
				args: { content: "@pytest.mark.skipif(sys.platform == 'win32')" },
			},
			{ name: "write" as const, path: "test_a.py", args: { content: "@unittest.skipUnless(HAS_X, 'x')" } },
			{ name: "write" as const, path: "src/a.ts", args: { content: 'it.skip("x")' } },
			{
				name: "edit" as const,
				path: "a.test.ts",
				args: { oldText: 'it.skip("x", () => {})', newText: 'it.skip("x", () => { return 1; })' },
			},
			{ name: "edit" as const, path: "b.test.ts", args: { oldText: 'it.skip("y", f)', newText: 'it("y", f)' } },
		];
		expect(detectAddedTestSkips(none)).toEqual([]);
	});

	it("reads batched edits[] and Claude-style old_string/new_string", () => {
		expect(
			detectAddedTestSkips([
				{
					name: "edit",
					path: "a.test.ts",
					args: { edits: [null, { oldText: "it('a', () => {})", newText: "it.skip('a', () => {})" }] },
				},
				{
					name: "edit",
					path: "test_b.py",
					args: { old_string: "def test_b():", new_string: "@pytest.mark.xfail\ndef test_b():" },
				},
			]),
		).toEqual([
			{ file: "a.test.ts", markers: [".skip("] },
			{ file: "test_b.py", markers: ["@pytest.mark.skip/xfail"] },
		]);
	});
});

describe("completion gate with added skips", () => {
	it("blocks once even after a passing check, naming the file and marker", () => {
		const d = decideCompletionGate([
			user(),
			call("edit", { path: "a.test.ts", edits: [{ oldText: "it('a'", newText: "it.skip('a'" }] }, "c1"),
			result("c1", "edit"),
			...passingCheck("b1"),
		]);
		expect(d.action).toBe("block");
		if (d.action !== "block") return;
		expect(d.files).toEqual(["a.test.ts"]);
		expect(d.message).toContain("a.test.ts (.skip()");
		expect(d.message).toContain("once per turn");
	});

	it("ignores a failed edit, a skip added before the last user message, and an already-blocked turn", () => {
		const skipEdit = (id: string): Entry =>
			call("edit", { path: "a.test.ts", edits: [{ oldText: "it('a'", newText: "it.skip('a'" }] }, id);
		expect(
			decideCompletionGate([user(), skipEdit("c1"), result("c1", "edit", true), ...passingCheck("b1")]).action,
		).toBe("none");
		expect(decideCompletionGate([skipEdit("c2"), result("c2", "edit"), user(), ...passingCheck("b2")]).action).toBe(
			"none",
		);
		expect(
			decideCompletionGate([
				user(),
				skipEdit("c3"),
				result("c3", "edit"),
				{ type: "custom", id: "g", customType: "completion-gate", data: {} },
			]).action,
		).toBe("none");
	});

	it("stays out of plan mode", () => {
		expect(
			decideCompletionGate([
				{ type: "custom", id: "p", customType: "plan-mode", data: { enabled: true } },
				user(),
				call("write", { path: "a.test.ts", content: "it.only('a', f)" }, "c1"),
			]).action,
		).toBe("none");
	});
});
