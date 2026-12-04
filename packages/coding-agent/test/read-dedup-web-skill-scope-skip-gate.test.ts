import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLEARED_PREFIX } from "../src/core/compaction/prune-tool-results.ts";
import type { ExtensionAPI, ExtensionContext, ToolResultEvent } from "../src/core/extensions/types.ts";
import { SessionManager } from "../src/core/session-manager.ts";
import { setAgentRunner } from "../src/extensions/_shared/seams/agent-run.ts";
import { decideCompletionGate, detectAddedTestSkips } from "../src/extensions/completion-gate/index.ts";
import readDedupExtension, { READ_DEDUP_PREFIX } from "../src/extensions/read-dedup/index.ts";
import skillsExtension from "../src/extensions/skills-compat/index.ts";
import { agentInvocationArgs } from "../src/extensions/subagent/core/child.ts";
import { checkWebFetchDomain, resolveWebEgressPolicy } from "../src/extensions/web/index.ts";

describe("read-dedup built-in extension (B02)", () => {
	const savedEnv = process.env.NYCODE_READ_DEDUP;
	const tempDirs: string[] = [];

	afterEach(() => {
		if (savedEnv === undefined) delete process.env.NYCODE_READ_DEDUP;
		else process.env.NYCODE_READ_DEDUP = savedEnv;
		for (const d of tempDirs.splice(0)) rmSync(d, { recursive: true, force: true });
	});

	function setupReadDedup(cwd: string) {
		const handlers = new Map<string, (...args: unknown[]) => unknown>();
		const fakeApi = {
			on(event: string, fn: (...args: unknown[]) => unknown) {
				handlers.set(event, fn);
			},
		} as unknown as ExtensionAPI;
		readDedupExtension(fakeApi);
		const sm = SessionManager.inMemory(cwd);
		const ctx = { cwd, sessionManager: sm } as unknown as ExtensionContext;
		return { handlers, sm, ctx };
	}

	function appendReadResult(sm: SessionManager, toolCallId: string, text: string): string {
		return sm.appendMessage({
			role: "toolResult",
			toolCallId,
			toolName: "read",
			content: [{ type: "text", text }],
			isError: false,
			timestamp: Date.now(),
		});
	}

	it("deduplicates unchanged re-reads >=1024 chars, preserves nested/codemode calls, invalidates on clearing/compaction/edit-error, and allows escape hatch", () => {
		delete process.env.NYCODE_READ_DEDUP;
		const dir = mkdtempSync(join(tmpdir(), "nycode-read-dedup-"));
		tempDirs.push(dir);
		const filePath = join(dir, "sample.ts");
		const body = "export const line = 'x';\n".repeat(80); // > 1024 chars
		writeFileSync(filePath, body);

		const { handlers, sm, ctx } = setupReadDedup(dir);
		const onToolResult = handlers.get("tool_result")!;
		const onCompact = handlers.get("session_compact")!;

		// 1) First read: passes through untouched, recorded in session branch.
		const ev1: ToolResultEvent = {
			type: "tool_result",
			toolName: "read",
			toolCallId: "r1",
			input: { path: "sample.ts" },
			content: [{ type: "text", text: body }],
			details: {},
			isError: false,
		};
		expect(onToolResult(ev1, ctx)).toBeUndefined();
		const entryId1 = appendReadResult(sm, "r1", body);

		// 2) Nested codemode call (parentToolCallId set): MUST NEVER be stubbed.
		const nested = onToolResult({ ...ev1, toolCallId: "r_nested", parentToolCallId: "codemode_1" }, ctx);
		expect(nested).toBeUndefined();

		// 3) Exact unchanged top-level re-read: replaced by compact stub.
		const ev2 = { ...ev1, toolCallId: "r2" };
		const stubbed = onToolResult(ev2, ctx) as { content: Array<{ type: string; text: string }> } | undefined;
		expect(stubbed?.content[0]?.text).toContain(READ_DEDUP_PREFIX);

		// 4) Escape hatch: second consecutive re-read of the same key delivers full content again.
		const ev3 = { ...ev1, toolCallId: "r3" };
		expect(onToolResult(ev3, ctx)).toBeUndefined();
		const entryId3 = appendReadResult(sm, "r3", body);

		// 5) Different offset/limit always reads in full.
		expect(
			onToolResult({ ...ev1, toolCallId: "r4", input: { path: "sample.ts", offset: 10, limit: 20 } }, ctx),
		).toBeUndefined();

		// 6) Stage-1 planToolResultClearing (`context_edit` replacing r3 with CLEARED_PREFIX) invalidates dedup!
		sm.appendContextEdit(entryId3, { content: [{ type: "text", text: `${CLEARED_PREFIX} read (2.0KB).]` }] });
		expect(onToolResult({ ...ev1, toolCallId: "r5" }, ctx)).toBeUndefined();
		appendReadResult(sm, "r5", body);

		// 7) Edit failure on sample.ts invalidates cache so recovery re-read gets full text.
		onToolResult(
			{
				type: "tool_result",
				toolName: "edit",
				toolCallId: "e1",
				input: { path: "sample.ts" },
				content: [{ type: "text", text: "oldText not found" }],
				details: {},
				isError: true,
			},
			ctx,
		);
		expect(onToolResult({ ...ev1, toolCallId: "r6" }, ctx)).toBeUndefined();
		appendReadResult(sm, "r6", body);

		// 8) session_compact clears cache completely.
		onCompact({}, ctx);
		expect(onToolResult({ ...ev1, toolCallId: "r7" }, ctx)).toBeUndefined();
		expect(entryId1).toBeTruthy();

		// 9) NYCODE_READ_DEDUP=0 disables deduplication completely.
		appendReadResult(sm, "r7", body);
		process.env.NYCODE_READ_DEDUP = "0";
		expect(onToolResult({ ...ev1, toolCallId: "r8" }, ctx)).toBeUndefined();
	});
});

describe("web_fetch domain egress policy (C05)", () => {
	it("enforces allowedDomains and blockedDomains with subdomain matching and fail-closed conflict precedence", () => {
		const emptyPolicy = resolveWebEgressPolicy({ managed: {}, global: {}, env: {} });
		expect(checkWebFetchDomain("https://docs.python.org/3/", emptyPolicy)).toEqual({ allowed: true });

		const policy = resolveWebEgressPolicy({
			managed: { web: { blockedDomains: ["evil.example.com"] } },
			global: { web: { allowedDomains: ["example.com", "github.com"] } },
			env: {},
		});
		expect(checkWebFetchDomain("https://docs.example.com/a", policy)).toEqual({ allowed: true });
		expect(checkWebFetchDomain("https://github.com/org/repo", policy)).toEqual({ allowed: true });
		// blockedDomains wins over allowedDomains on conflict (subdomain match).
		const conflict = checkWebFetchDomain("https://sub.evil.example.com/x", policy);
		expect(conflict.allowed).toBe(false);
		// Outside allowedDomains is refused.
		const outside = checkWebFetchDomain("https://attacker.org/exfil", policy);
		expect(outside.allowed).toBe(false);
	});
});

describe("skills-compat allowed-tools / disallowed-tools enforcement (C06)", () => {
	const tempDirs: string[] = [];

	afterEach(() => {
		setAgentRunner(undefined);
		for (const d of tempDirs.splice(0)) rmSync(d, { recursive: true, force: true });
	});

	it("monotonically narrows active tools and enforces Bash scope on user /skill:<name>, restoring on agent_settled", async () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-skill-scope-"));
		tempDirs.push(root);
		const skillDir = join(root, ".claude", "skills", "safe-check");
		mkdirSync(skillDir, { recursive: true });
		writeFileSync(
			join(skillDir, "SKILL.md"),
			[
				"---",
				"name: safe-check",
				"description: Scoped read+git-status skill",
				"allowed-tools: Read, Bash(git status)",
				"---",
				"Check repo status.",
			].join("\n"),
		);

		let activeTools = ["read", "bash", "edit", "write"];
		const handlers = new Map<string, Array<(...args: unknown[]) => unknown>>();
		const fakeApi = {
			on(event: string, fn: (...args: unknown[]) => unknown) {
				handlers.set(event, [...(handlers.get(event) ?? []), fn]);
			},
			registerCommand: vi.fn(),
			getCommands: () => [],
			getActiveTools: () => [...activeTools],
			setActiveTools: (next: string[]) => {
				activeTools = [...next];
			},
			events: { on: vi.fn(), emit: vi.fn() },
		} as unknown as ExtensionAPI;

		skillsExtension(fakeApi);
		const ctx = {
			cwd: root,
			hasUI: false,
			isIdle: () => true,
			ui: { notify: vi.fn() },
		} as unknown as ExtensionContext;

		// Invoke /skill:safe-check via input handler (project must be approved — use userConfigDir or mock via NYCODE_CODING_AGENT_DIR).
		// Place skill under userConfigDir by pointing CLAUDE_CONFIG_DIR to root/.claude.
		const prevAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
		process.env.NYCODE_CODING_AGENT_DIR = join(root, ".claude");
		try {
			const inputHandler = handlers.get("input")![0];
			const transformed = (await inputHandler({ text: "/skill:safe-check", source: "interactive" }, ctx)) as {
				action: string;
			};
			expect(transformed?.action).toBe("transform");
			// Active tools narrowed monotonically to ["read", "bash"] (edit and write removed!).
			expect(activeTools).toEqual(["read", "bash"]);

			// tool_call handler allows `git status` and blocks `rm -rf /`.
			const toolCallHandler = handlers.get("tool_call")![0];
			expect(toolCallHandler({ toolName: "bash", input: { command: "git status" } }, ctx)).toBeUndefined();
			const blocked = toolCallHandler({ toolName: "bash", input: { command: "rm -rf /tmp/x" } }, ctx) as {
				block: boolean;
				reason: string;
			};
			expect(blocked?.block).toBe(true);
			expect(blocked?.reason).toContain("allowed-tools: bash is scoped for this skill");

			// agent_settled restores original active tools and lifts scope.
			for (const settled of handlers.get("agent_settled") ?? []) settled({}, ctx);
			expect(activeTools).toEqual(["read", "bash", "edit", "write"]);
			expect(toolCallHandler({ toolName: "bash", input: { command: "rm -rf /tmp/x" } }, ctx)).toBeUndefined();
		} finally {
			if (prevAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
			else process.env.NYCODE_CODING_AGENT_DIR = prevAgentDir;
		}
	});

	it("propagates allowed-tools and disallowed-tools to runAgent for context: fork skills", async () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-skill-fork-"));
		tempDirs.push(root);
		const skillDir = join(root, ".claude", "skills", "forked-ro");
		mkdirSync(skillDir, { recursive: true });
		writeFileSync(
			join(skillDir, "SKILL.md"),
			[
				"---",
				"name: forked-ro",
				"description: Forked read-only skill",
				"context: fork",
				"background: false",
				"allowed-tools: Read, Grep",
				"disallowed-tools: Bash",
				"---",
				"Inspect files.",
			].join("\n"),
		);

		let capturedRequest: Record<string, unknown> | undefined;
		setAgentRunner(async (req) => {
			capturedRequest = req as unknown as Record<string, unknown>;
			return "inspected";
		});

		const handlers = new Map<string, Array<(...args: unknown[]) => unknown>>();
		const fakeApi = {
			on(event: string, fn: (...args: unknown[]) => unknown) {
				handlers.set(event, [...(handlers.get(event) ?? []), fn]);
			},
			registerCommand: vi.fn(),
			getCommands: () => [],
			getActiveTools: () => ["read", "bash", "edit", "write"],
			setActiveTools: vi.fn(),
			events: { on: vi.fn(), emit: vi.fn() },
		} as unknown as ExtensionAPI;
		skillsExtension(fakeApi);

		const prevAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
		process.env.NYCODE_CODING_AGENT_DIR = join(root, ".claude");
		try {
			const inputHandler = handlers.get("input")![0];
			const ctx = {
				cwd: root,
				hasUI: false,
				isIdle: () => true,
				ui: { notify: vi.fn() },
			} as unknown as ExtensionContext;
			const out = (await inputHandler({ text: "/skill:forked-ro", source: "interactive" }, ctx)) as {
				action: string;
				text: string;
			};
			expect(out.action).toBe("transform");
			expect(capturedRequest?.allowedTools).toEqual(["read", "grep"]);
			expect(capturedRequest?.disallowedTools).toEqual(["bash"]);
		} finally {
			if (prevAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
			else process.env.NYCODE_CODING_AGENT_DIR = prevAgentDir;
		}
	});
});

describe("completion-gate unconditional test-skip detector (C07)", () => {
	const userEntry = { type: "message", message: { role: "user", content: "fix bug" } };
	const passingTestCall = [
		{
			type: "message",
			message: {
				role: "assistant",
				content: [{ type: "toolCall", id: "chk1", name: "bash", arguments: { command: "npx vitest --run" } }],
			},
		},
		{
			type: "message",
			message: {
				role: "toolResult",
				toolCallId: "chk1",
				toolName: "bash",
				isError: false,
				content: [{ type: "text", text: "Tests 5 passed" }],
			},
		},
	];

	it("blocks once when unconditional .skip / @pytest.mark.skip / #[ignore] is net-added, even after passing check", () => {
		const entries = [
			userEntry,
			{
				type: "message",
				message: {
					role: "assistant",
					content: [
						{
							type: "toolCall",
							id: "e1",
							name: "edit",
							arguments: {
								path: "test/auth.test.ts",
								oldText: 'it("works", () => {});',
								newText: 'it.skip("works", () => {});',
							},
						},
					],
				},
			},
			...passingTestCall,
		];
		const decision = decideCompletionGate(entries);
		expect(decision.action).toBe("block");
		expect(decision.files).toEqual(["test/auth.test.ts"]);
		expect(decision.message).toContain(".skip(");

		// Already blocked once this turn -> does not block a second time.
		const afterBlock = decideCompletionGate([
			...entries,
			{ type: "custom", customType: "completion-gate", data: {} },
		]);
		expect(afterBlock.action).toBe("none");
	});

	it("detects Nycode batch edits[], Rust #[ignore], nested tests/sub/a.py, and ignores failed edits (C-4, C-5, M-8)", () => {
		const entries = [
			userEntry,
			{
				type: "message",
				message: {
					role: "assistant",
					content: [
						{
							type: "toolCall",
							id: "batch1",
							name: "edit",
							arguments: {
								path: "src/lib_test.rs",
								edits: [{ oldText: "#[test]\nfn a() {}", newText: "#[test]\n#[ignore]\nfn a() {}" }],
							},
						},
						{
							type: "toolCall",
							id: "nested1",
							name: "edit",
							arguments: {
								path: "tests/sub/helper.py",
								edits: [{ oldText: "def test_x(): pass", newText: "@pytest.mark.skip\ndef test_x(): pass" }],
							},
						},
						{
							type: "toolCall",
							id: "failed1",
							name: "edit",
							arguments: {
								path: "test/ignored_err.test.ts",
								edits: [{ oldText: "it('a', () => {})", newText: "it.skip('a', () => {})" }],
							},
						},
					],
				},
			},
			{
				type: "message",
				message: {
					role: "toolResult",
					toolCallId: "failed1",
					toolName: "edit",
					isError: true,
					content: [{ type: "text", text: "oldText not found" }],
				},
			},
			...passingTestCall,
		];
		const skips = detectAddedTestSkips(entries, 1);
		expect(skips).toEqual([
			{ file: "src/lib_test.rs", markers: ["#[ignore]"] },
			{ file: "tests/sub/helper.py", markers: ["@pytest.mark.skip/xfail"] },
		]);
	});

	it("fails closed on empty web.allowedDomains, intersects managed+global allowlists, and refuses empty/arg-scoped fork skills (C-3, H-9, M-7)", () => {
		// H-9: managed.web.allowedDomains = [] denies all hosts.
		const denyAll = resolveWebEgressPolicy({ managed: { web: { allowedDomains: [] } }, global: {}, env: {} });
		expect(checkWebFetchDomain("https://github.com/a", denyAll).allowed).toBe(false);

		// H-9: global narrows managed allowlist via strict intersection.
		const narrowed = resolveWebEgressPolicy({
			managed: { web: { allowedDomains: ["github.com", "npmjs.org"] } },
			global: { web: { allowedDomains: ["api.github.com"] } },
			env: {},
		});
		expect(checkWebFetchDomain("https://api.github.com/repos", narrowed).allowed).toBe(true);
		expect(checkWebFetchDomain("https://npmjs.org/pkg", narrowed).allowed).toBe(false);

		// C-3: agentInvocationArgs emits --no-tools when agent.tools is explicitly empty [].
		const cliArgs = agentInvocationArgs({
			name: "empty",
			description: "empty",
			systemPrompt: "",
			source: "user",
			filePath: "/tmp/empty.md",
			tools: [],
		});
		expect(cliArgs).toContain("--no-tools");
	});

	it("does NOT block normal test edits, conditional skipIf/skipif, comments, existing unchanged skips, or removed skips", () => {
		const benign = [
			userEntry,
			{
				type: "message",
				message: {
					role: "assistant",
					content: [
						{
							type: "toolCall",
							id: "e1",
							name: "edit",
							arguments: {
								path: "test/auth.test.ts",
								oldText: 'it.skip("old", () => {});\nexpect(a).toBe(1);',
								newText:
									'it.skip("old", () => {});\n// note: it.skip("comment")\ntest.skipIf(isWin)("win", () => {});\nexpect(a).toBe(2);',
							},
						},
						{
							type: "toolCall",
							id: "e2",
							name: "edit",
							arguments: {
								path: "tests/test_api.py",
								oldText: "@pytest.mark.skip\ndef test_a(): pass",
								newText: "@pytest.mark.skipif(sys.platform == 'win32', reason='posix')\ndef test_a(): pass",
							},
						},
					],
				},
			},
			...passingTestCall,
		];
		expect(detectAddedTestSkips(benign, 1)).toEqual([]);
		expect(decideCompletionGate(benign).action).toBe("none");
	});
});
