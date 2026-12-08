// Mutation tests for packages/coding-agent/src/core/permissions/guard/modes/decide.ts.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
	currentMode,
	decideMode,
	type Mode,
	type ModeCall,
} from "../../../../../../src/core/permissions/guard/modes/decide.ts";

const root = join(tmpdir(), `guard-modes-decide-mutation-${process.pid}`);
const proj = join(root, "proj");
const outside = join(root, "outside");

beforeEach(() => {
	rmSync(root, { recursive: true, force: true });
	mkdirSync(proj, { recursive: true });
	writeFileSync(join(proj, "file.txt"), "x");
	mkdirSync(outside, { recursive: true });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

const noDeny = () => false;

function call(overrides: Partial<ModeCall>): ModeCall {
	return {
		mode: "default",
		tool: "Bash",
		input: { command: "ls" },
		cwd: proj,
		project: proj,
		asks: [],
		readDenied: noDeny,
		bypass: false,
		...overrides,
	};
}

describe("currentMode", () => {
	it.each([
		{ name: "undefined", raw: undefined, expected: undefined },
		{ name: "empty", raw: "", expected: undefined },
		{ name: "whitespace", raw: "   ", expected: undefined },
		{ name: "default", raw: "default", expected: "default" },
		{ name: "manual alias", raw: "manual", expected: "default" },
		{ name: "ask alias", raw: "ask", expected: "default" },
		{ name: "acceptEdits", raw: "acceptEdits", expected: "acceptEdits" },
		{ name: "acceptEdits lowercase", raw: "acceptedits", expected: "acceptEdits" },
		{ name: "auto", raw: "auto", expected: "auto" },
		{ name: "plan", raw: "plan", expected: "plan" },
		{ name: "dontAsk", raw: "dontAsk", expected: "dontAsk" },
		{ name: "dont-ask alias", raw: "dont-ask", expected: "dontAsk" },
		{ name: "bypassPermissions", raw: "bypassPermissions", expected: "bypassPermissions" },
		{ name: "case and padding", raw: "  PLAN ", expected: "plan" },
		{ name: "unknown fails closed", raw: "yolo", expected: "default" },
	])("$name", ({ raw, expected }) => {
		expect(currentMode(raw)).toBe(expected);
	});
});

describe("decideMode bypass and plan", () => {
	it("allows everything under bypass", () => {
		expect(decideMode(call({ bypass: true, asks: ["x"] }))).toBeUndefined();
		expect(decideMode(call({ bypass: true, mode: "dontAsk", tool: "Mystery" }))).toBeUndefined();
	});

	it("treats bypassPermissions as default", () => {
		expect(decideMode(call({ mode: "bypassPermissions", asks: ["x"] }))?.[0]).toBe("ask");
		expect(decideMode(call({ mode: "bypassPermissions" }))).toBeUndefined();
	});

	it("plan asks only when there are asks", () => {
		expect(decideMode(call({ mode: "plan", asks: ["x"] }))?.[0]).toBe("ask");
		expect(decideMode(call({ mode: "plan" }))).toBeUndefined();
	});
});

describe("decideMode edit tools", () => {
	const edit = (mode: Mode, file_path: unknown, asks: string[] = []) =>
		decideMode(call({ mode, tool: "Edit", input: { file_path }, asks }));

	it("acceptEdits allows an in-scope edit without asks", () => {
		expect(edit("acceptEdits", join(proj, "file.txt"))).toBeUndefined();
		expect(edit("auto", join(proj, "file.txt"))).toBeUndefined();
	});

	it("acceptEdits also accepts the path field and Write and MultiEdit", () => {
		expect(
			decideMode(call({ mode: "acceptEdits", tool: "Write", input: { path: join(proj, "file.txt") } })),
		).toBeUndefined();
		expect(
			decideMode(call({ mode: "acceptEdits", tool: "MultiEdit", input: { file_path: join(proj, "file.txt") } })),
		).toBeUndefined();
	});

	it("acceptEdits asks for an out-of-scope, missing-string or protected target", () => {
		expect(edit("acceptEdits", join(outside, "x"))?.[0]).toBe("ask");
		expect(edit("acceptEdits", 42)?.[0]).toBe("ask");
		expect(edit("acceptEdits", join(proj, ".git", "config"))?.[0]).toBe("ask");
	});

	it("acceptEdits asks when asks remain", () => {
		expect(edit("acceptEdits", join(proj, "file.txt"), ["x"])?.[0]).toBe("ask");
	});

	it("default mode always asks for edits", () => {
		expect(edit("default", join(proj, "file.txt"))?.[0]).toBe("ask");
		expect(edit("plan", join(proj, "file.txt"), ["x"])?.[0]).toBe("ask");
	});

	it("dontAsk denies edits", () => {
		expect(edit("dontAsk", join(proj, "file.txt"))?.[0]).toBe("deny");
	});
});

describe("decideMode bash", () => {
	const bash = (mode: Mode, command: unknown, asks: string[] = []) =>
		decideMode(call({ mode, input: { command }, asks }));

	it("allows a proven readonly command in every mode without asks", () => {
		for (const mode of ["default", "acceptEdits", "auto", "dontAsk"] as Mode[]) {
			expect(bash(mode, "ls")).toBeUndefined();
			expect(bash(mode, "cat file.txt | sort")).toBeUndefined();
		}
	});

	it("asks for a command that is not proven safe", () => {
		expect(bash("default", "npm test")?.[0]).toBe("ask");
		expect(bash("auto", "npm test")?.[0]).toBe("ask");
		expect(bash("dontAsk", "npm test")?.[0]).toBe("deny");
	});

	it("denies in dontAsk even without extra reasons", () => {
		expect(bash("dontAsk", "npm test")?.[0]).toBe("deny");
	});

	it("keeps the asks when a proven command still has them", () => {
		expect(bash("default", "ls", ["algum motivo"])?.[0]).toBe("ask");
	});

	it("treats a non-string command as not proven", () => {
		expect(bash("default", 42)?.[0]).toBe("ask");
	});

	it("acceptEdits proves a single edit command", () => {
		expect(bash("acceptEdits", "touch newfile")).toBeUndefined();
		expect(bash("default", "touch newfile")?.[0]).toBe("ask");
		expect(bash("auto", "touch newfile")?.[0]).toBe("ask");
		expect(bash("dontAsk", "touch newfile")?.[0]).toBe("deny");
	});

	it("acceptEdits waives the recursive-rm ask for a proven edit", () => {
		mkdirSync(join(proj, "sub"), { recursive: true });
		expect(bash("acceptEdits", "rm -r sub", ["rm recursivo"])).toBeUndefined();
		expect(bash("acceptEdits", "rm -r sub", ["rm recursivo", "outro motivo"])?.[0]).toBe("ask");
		expect(bash("default", "rm -r sub", ["rm recursivo"])?.[0]).toBe("ask");
	});

	it("acceptEdits does not prove a recursive rm without the rm-recursivo reason alone", () => {
		mkdirSync(join(proj, "sub"), { recursive: true });
		expect(bash("acceptEdits", "rm -r sub")).toBeUndefined();
	});
});

describe("decideMode powershell", () => {
	it("always asks or denies", () => {
		expect(decideMode(call({ tool: "PowerShell", input: { command: "ls" } }))?.[0]).toBe("ask");
		expect(decideMode(call({ mode: "dontAsk", tool: "PowerShell", input: {} }))?.[0]).toBe("deny");
		expect(decideMode(call({ mode: "acceptEdits", tool: "PowerShell", input: {} }))?.[0]).toBe("ask");
	});
});

describe("decideMode dontAsk tools", () => {
	it.each([
		{ name: "Read", tool: "Read" },
		{ name: "Grep", tool: "Grep" },
		{ name: "Glob", tool: "Glob" },
		{ name: "Find", tool: "Find" },
		{ name: "LS", tool: "LS" },
		{ name: "ls", tool: "ls" },
		{ name: "run", tool: "run" },
	])("dontAsk allows $tool without asks", ({ tool }) => {
		expect(decideMode(call({ mode: "dontAsk", tool, input: {} }))).toBeUndefined();
	});

	it("dontAsk denies any asks first", () => {
		expect(decideMode(call({ mode: "dontAsk", tool: "Read", input: {}, asks: ["x"] }))?.[0]).toBe("deny");
	});

	it("dontAsk denies unknown tools", () => {
		expect(decideMode(call({ mode: "dontAsk", tool: "Mystery", input: {} }))?.[0]).toBe("deny");
	});

	it("dontAsk allows a read-only mcp tool and denies a write one", () => {
		expect(decideMode(call({ mode: "dontAsk", tool: "mcp__x__y", input: {}, mcpReadOnly: true }))).toBeUndefined();
		expect(decideMode(call({ mode: "dontAsk", tool: "mcp__x__y", input: {} }))?.[0]).toBe("deny");
		expect(decideMode(call({ mode: "dontAsk", tool: "mcp__x__y", input: {}, mcpReadOnly: false }))?.[0]).toBe("deny");
	});
});

describe("decideMode default fallthrough", () => {
	it("asks only when there are asks", () => {
		expect(decideMode(call({ tool: "Mystery", input: {}, asks: ["x"] }))?.[0]).toBe("ask");
		expect(decideMode(call({ tool: "Mystery", input: {} }))).toBeUndefined();
		expect(decideMode(call({ mode: "auto", tool: "Mystery", input: {}, asks: ["x"] }))?.[0]).toBe("ask");
	});

	it("deduplicates repeated reasons into one ask", () => {
		const r = decideMode(call({ tool: "Mystery", input: {}, asks: ["dedupme", "dedupme", "other"] }));
		expect(r?.[0]).toBe("ask");
		expect(r?.[1].split("dedupme").length).toBe(2);
	});
});

describe("decideMode scope widening and excludes", () => {
	it("acceptEdits allows an edit inside an additional directory", () => {
		writeFileSync(join(outside, "out.txt"), "x");
		const r = decideMode(
			call({
				mode: "acceptEdits",
				tool: "Edit",
				input: { file_path: join(outside, "out.txt") },
				additionalDirectories: [outside],
			}),
		);
		expect(r).toBeUndefined();
	});

	it("acceptEdits asks for an edit matched by workingDirectoriesExclude", () => {
		const r = decideMode(
			call({
				mode: "acceptEdits",
				tool: "Edit",
				input: { file_path: join(proj, "file.txt") },
				workingDirectoriesExclude: ["file.txt"],
			}),
		);
		expect(r?.[0]).toBe("ask");
	});

	it("an empty exclude list does not exclude", () => {
		const r = decideMode(
			call({
				mode: "acceptEdits",
				tool: "Edit",
				input: { file_path: join(proj, "file.txt") },
				workingDirectoriesExclude: [],
			}),
		);
		expect(r).toBeUndefined();
	});

	it("the bash analysis also uses the additional directories", () => {
		writeFileSync(join(outside, "out.txt"), "x");
		const base = call({ mode: "acceptEdits", input: { command: "touch x" } });
		expect(decideMode({ ...base, input: { command: `touch ${join(outside, "x")}` } })?.[0]).toBe("ask");
		expect(
			decideMode({ ...base, input: { command: `touch ${join(outside, "x")}` }, additionalDirectories: [outside] }),
		).toBeUndefined();
	});
});

describe("decideMode distinguishing edges", () => {
	it("default mode asks for Write and MultiEdit too, not only Edit", () => {
		expect(decideMode(call({ tool: "Write", input: { file_path: join(proj, "file.txt") } }))?.[0]).toBe("ask");
		expect(decideMode(call({ tool: "MultiEdit", input: { file_path: join(proj, "file.txt") } }))?.[0]).toBe("ask");
	});

	it("plan mode allows an edit without asks through the early return", () => {
		expect(
			decideMode(call({ mode: "plan", tool: "Edit", input: { file_path: join(proj, "file.txt") } })),
		).toBeUndefined();
	});

	it("the recursive-rm waiver does not apply to a readonly command", () => {
		expect(decideMode(call({ mode: "acceptEdits", input: { command: "ls" }, asks: ["rm recursivo"] }))?.[0]).toBe(
			"ask",
		);
		expect(decideMode(call({ mode: "auto", input: { command: "ls" }, asks: ["rm recursivo"] }))?.[0]).toBe("ask");
	});
});

describe("decideMode mcp prefix precision", () => {
	it("does not treat a non-mcp tool as mcp even with the readonly hint", () => {
		expect(decideMode(call({ mode: "dontAsk", tool: "Mystery", input: {}, mcpReadOnly: true }))?.[0]).toBe("deny");
		expect(decideMode(call({ mode: "dontAsk", tool: "mcp__x__y", input: {}, mcpReadOnly: true }))).toBeUndefined();
	});
});
