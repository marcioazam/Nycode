// K11 (C-F8-11): the permission gate that agent-session calls before every tool call: the engine switch, the ask
// confirmation, bypass, and the hooks the native engine replaces.
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionContext } from "../../../src/core/extensions/types.ts";
import {
	bumpPermissionEpoch,
	permissionStateToken,
	setBypassState,
} from "../../../src/core/permissions/bypass-state.ts";
import { type GateHost, gateToolCall, setPermissionPromptsEnabled } from "../../../src/core/permissions/gate.ts";
import { InMemorySettingsStorage, SettingsManager } from "../../../src/core/settings-manager.ts";

const { initialAgentDir, initialBypass } = vi.hoisted(() => ({
	initialAgentDir: process.env.NYCODE_CODING_AGENT_DIR,
	initialBypass: process.env.NYCODE_BYPASS_PERMISSIONS,
}));

let agentDir: string;

beforeEach(() => {
	agentDir = mkdtempSync(join(tmpdir(), "gate-agent-"));
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
});

/** A session with the global settings.json `engine`; `projectEngine` is what the project's settings.json says. */
function host(
	engine: string,
	ui: { hasUI: boolean; confirm?: () => Promise<boolean> },
	projectEngine?: string,
): GateHost {
	writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ permissions: { engine } }));
	const ctx = {
		cwd: "/tmp/gate-project",
		hasUI: ui.hasUI,
		ui: { confirm: ui.confirm },
	} as unknown as ExtensionContext;
	const storage = new InMemorySettingsStorage();
	storage.withLock("project", () => JSON.stringify({ permissions: { engine: projectEngine } }));
	// The gate takes no settings manager: a project's merged settings cannot reach the engine choice.
	return {
		settings: SettingsManager.fromStorage(storage),
		runner: { createContext: () => ctx },
	} as unknown as GateHost;
}

afterEach(() => {
	setPermissionPromptsEnabled(true);
	rmSync(agentDir, { recursive: true });
	if (initialAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
	else process.env.NYCODE_CODING_AGENT_DIR = initialAgentDir;
	if (initialBypass === undefined) delete process.env.NYCODE_BYPASS_PERMISSIONS;
	else process.env.NYCODE_BYPASS_PERMISSIONS = initialBypass;
});

describe("gateToolCall", () => {
	it('refuses the removed "script" engine by name instead of crashing or running unguarded', async () => {
		const result = await gateToolCall("bash", { command: "ls" }, host("script", { hasUI: false }));
		expect(result).toEqual({ block: true, reason: expect.stringContaining('"script" was removed') });
		const dangerous = await gateToolCall("bash", { command: "rm -rf /" }, host("script", { hasUI: false }));
		expect(dangerous).toMatchObject({ block: true });
	});

	// (b) C-F8-13: permissions.engine is global-only, like permissions.bypass.
	it("ignores a project's permissions.engine: a bogus one changes nothing, a native one does not rescue a bad global", async () => {
		const bogus = host("native", { hasUI: false }, "bogus");
		expect(await gateToolCall("bash", { command: "ls" }, bogus)).toBeUndefined();
		expect(await gateToolCall("bash", { command: "rm -rf /" }, bogus)).toMatchObject({ block: true });
		const rescued = host("script", { hasUI: false }, "native");
		expect(await gateToolCall("bash", { command: "ls" }, rescued)).toMatchObject({ block: true });
	});

	it("denies every call for an unknown engine, even a harmless one", async () => {
		const result = await gateToolCall("bash", { command: "ls" }, host("wasm", { hasUI: true }));
		expect(result).toEqual({ block: true, reason: expect.stringContaining('"wasm" is not known') });
	});

	it("blocks what the guard denies", async () => {
		const result = await gateToolCall("bash", { command: "rm -rf /" }, host("native", { hasUI: true }));
		expect(result).toEqual({ block: true, reason: expect.stringContaining("Bloqueado pelo guard") });
	});

	it("denies reading a secret and keeps denying under bypass", async () => {
		setBypassState(true);
		const result = await gateToolCall("read", { path: "~/.ssh/id_rsa" }, host("native", { hasUI: true }));
		expect(result?.block).toBe(true);
	});

	it("lets safe calls and tools the guard does not judge through", async () => {
		const native = host("native", { hasUI: false });
		expect(await gateToolCall("bash", { command: "ls" }, native)).toBeUndefined();
		expect(await gateToolCall("grep", { pattern: "x" }, native)).toBeUndefined();
	});

	it("asks the user and runs the call on approval", async () => {
		const confirm = vi.fn(async () => true);
		const result = await gateToolCall("bash", { command: "sudo ls" }, host("native", { hasUI: true, confirm }));
		expect(result).toBeUndefined();
		expect(confirm).toHaveBeenCalledWith("Allow bash?", expect.stringContaining("privilégio"));
	});

	it("ends the run when the user declines", async () => {
		const confirm = async () => false;
		const result = await gateToolCall("bash", { command: "sudo ls" }, host("native", { hasUI: true, confirm }));
		expect(result).toMatchObject({ block: true, terminate: true });
	});

	it("blocks an ask when there is no UI to confirm it", async () => {
		const result = await gateToolCall("bash", { command: "sudo ls" }, host("native", { hasUI: false }));
		expect(result).toEqual({ block: true, reason: expect.stringContaining("Confirmação necessária") });
	});

	it("turns an ask into allow under bypass", async () => {
		setBypassState(true);
		expect(await gateToolCall("bash", { command: "sudo ls" }, host("native", { hasUI: false }))).toBeUndefined();
	});

	it("denies the call when the engine itself fails (C-F8-12)", async () => {
		// A NUL byte makes realpath throw, as it does in the guard.
		const result = await gateToolCall("read", { path: "/tmp/a\0b" }, host("native", { hasUI: true }));
		expect(result).toEqual({ block: true, reason: expect.stringContaining("permission engine failed") });
		const bash = await gateToolCall("bash", { command: 42 }, host("native", { hasUI: true }));
		expect(bash).toEqual({ block: true, reason: expect.stringContaining("permission engine failed") });
	});

	// F1 (C-F8-13): `run start` executes `bash -lc <command>`, so it is judged as Bash.
	it("judges a run start command as Bash", async () => {
		const native = host("native", { hasUI: false });
		const denied = await gateToolCall("run", { action: "start", command: "rm -rf /" }, native);
		expect(denied).toEqual({ block: true, reason: expect.stringContaining("Bloqueado pelo guard") });
		const asked = await gateToolCall("run", { action: "start", command: "sudo ls" }, native);
		expect(asked).toEqual({ block: true, reason: expect.stringContaining("Confirmação necessária") });
	});

	it("lets the run actions that carry no command through", async () => {
		const native = host("native", { hasUI: false });
		for (const input of [{ action: "list" }, { action: "tail", id: "r1" }, { action: "stop", id: "r1" }]) {
			expect(await gateToolCall("run", input, native)).toBeUndefined();
		}
		expect(await gateToolCall("run", { action: "start", command: "ls" }, native)).toBeUndefined();
	});

	// ohmypi audit review: the opt-in `debug` tool (NYCODE_DAP) starts a program; its launch is judged as Bash.
	it("judges a debug launch as the Bash command it starts", async () => {
		const native = host("native", { hasUI: false });
		const sudo = await gateToolCall(
			"debug",
			{ action: "launch", adapter: "lldb", program: "sudo", args: ["ls"] },
			native,
		);
		expect(sudo).toEqual({ block: true, reason: expect.stringContaining("Confirmação necessária") });
		expect(
			await gateToolCall("debug", { action: "launch", adapter: "python", program: "app.py" }, native),
		).toBeUndefined();
		expect(await gateToolCall("debug", { action: "stack" }, native)).toBeUndefined();
	});

	it("judges file tools by the Claude shape (absolute file_path)", async () => {
		const result = await gateToolCall("write", { path: "/etc/x", content: "" }, host("native", { hasUI: false }));
		expect(result?.block).toBe(true);
	});

	it("auto-denies ask verdicts without invoking UI confirm when permission prompts are disabled", async () => {
		setPermissionPromptsEnabled(false);
		const confirm = vi.fn(async () => true);
		const result = await gateToolCall("bash", { command: "sudo ls" }, host("native", { hasUI: true, confirm }));
		expect(confirm).not.toHaveBeenCalled();
		expect(result).toEqual({
			block: true,
			reason: expect.stringContaining("--no-permission-prompts"),
		});
	});

	// ohmypi audit review: structured read (NYCODE_STRUCTURED_READ) names a file plus a query or member;
	// the guard must judge the file, or `auth.json?q=.x` would read a denied secret.
	it("judges a structured read by its file, not the query or member suffix", async () => {
		const native = host("native", { hasUI: false });
		for (const path of [join(agentDir, "auth.json?q=.anthropic"), join(agentDir, "auth.json")]) {
			expect((await gateToolCall("read", { path }, native))?.block).toBe(true);
		}
		expect(await gateToolCall("read", { path: "data.json?q=.items[0]" }, native)).toBeUndefined();
	});

	// ohmypi audit review: hashline mode's edit_lines (NYCODE_EDIT_MODE=hashline) writes files like edit.
	it("judges edit_lines as an Edit of its path", async () => {
		const native = host("native", { hasUI: false });
		const outside = { path: "/etc/x", startLine: 1, startTag: "a", endLine: 1, endTag: "a", newText: "" };
		expect((await gateToolCall("edit_lines", outside, native))?.block).toBe(true);
		const inside = { ...outside, path: "src/a.ts" };
		expect(await gateToolCall("edit_lines", inside, native)).toBeUndefined();
	});
});

describe("global settings engine", () => {
	it("reads the engine from the global settings.json", async () => {
		writeFileSync(join(agentDir, "settings.json"), JSON.stringify({ permissions: { engine: "native" } }));
		expect(await gateToolCall("bash", { command: "rm -rf /" }, host("native", { hasUI: false }))).toMatchObject({
			block: true,
		});
	});
});

// Achado 03 (A-01): every ask and deny leaves a JSONL line in <agentDir>/audit/guard/, 0600 in a 0700 directory.
describe("guard audit trail", () => {
	it("records a deny with its rule id and the command redacted", async () => {
		const command = "python -c \"import os; os.system('rm -rf .')\" # token=supersecretvalue123";
		expect(await gateToolCall("bash", { command }, host("native", { hasUI: false }))).toMatchObject({ block: true });
		const dir = join(agentDir, "audit", "guard");
		const [file] = readdirSync(dir);
		expect(file).toMatch(/^\d{4}-\d{2}-\d{2}\.jsonl$/);
		expect(statSync(dir).mode & 0o777).toBe(0o700);
		expect(statSync(join(dir, file)).mode & 0o777).toBe(0o600);
		const record = JSON.parse(readFileSync(join(dir, file), "utf8").trim());
		expect(record).toMatchObject({ decision: "deny", tool: "Bash", ruleIds: ["interpreter.shell-exec"] });
		expect(record.subject).toContain("token=<redacted>");
		expect(record.subject).not.toContain("supersecretvalue123");
	});

	it("passes nothing to the trail for an allowed call", async () => {
		expect(await gateToolCall("bash", { command: "ls" }, host("native", { hasUI: false }))).toBeUndefined();
		expect(() => readdirSync(join(agentDir, "audit", "guard"))).toThrow();
	});

	it("keeps the verdict when the trail cannot be written", async () => {
		const native = host("native", { hasUI: false });
		chmodSync(agentDir, 0o500);
		try {
			expect(await gateToolCall("bash", { command: "rm -rf /" }, native)).toMatchObject({
				block: true,
				reason: expect.stringContaining("Bloqueado pelo guard"),
			});
		} finally {
			chmodSync(agentDir, 0o700);
		}
	});
});

// Achado 06 (A-02): an approval holds only for the permission state it was asked under (TOCTOU).
describe("permission state change during a confirmation", () => {
	it("blocks the call when bypass flips while the prompt is open", async () => {
		setBypassState(false);
		const confirm = async () => {
			setBypassState(true);
			setBypassState(false);
			return true;
		};
		const result = await gateToolCall("bash", { command: "sudo ls" }, host("native", { hasUI: true, confirm }));
		expect(result).toEqual({
			block: true,
			reason: "Permission mode changed during confirmation; retry under the current mode.",
		});
	});

	it("blocks the call when the permission mode changes while the prompt is open", async () => {
		const saved = process.env.NYCODE_PERMISSION_MODE;
		const confirm = async () => {
			process.env.NYCODE_PERMISSION_MODE = "plan";
			return true;
		};
		try {
			const result = await gateToolCall("bash", { command: "sudo ls" }, host("native", { hasUI: true, confirm }));
			expect(result).toMatchObject({ block: true, reason: expect.stringContaining("retry under the current mode") });
		} finally {
			if (saved === undefined) delete process.env.NYCODE_PERMISSION_MODE;
			else process.env.NYCODE_PERMISSION_MODE = saved;
		}
	});

	it("changes the state token on every recorded change", () => {
		setBypassState(false);
		const before = permissionStateToken();
		bumpPermissionEpoch();
		expect(permissionStateToken()).not.toBe(before);
	});
});

// Achado 06 (A-02): a subagent child does not waive the rules that lose shared work, even under bypass.
describe("subagent child under bypass", () => {
	it("denies a lossy git command in a child and lets the parent run it", async () => {
		setBypassState(true);
		const saved = process.env.NYCODE_SUBAGENT;
		try {
			process.env.NYCODE_SUBAGENT = "1";
			const child = await gateToolCall("bash", { command: "git reset --hard" }, host("native", { hasUI: false }));
			expect(child).toMatchObject({ block: true, reason: expect.stringContaining("em subagente") });
			delete process.env.NYCODE_SUBAGENT;
			expect(
				await gateToolCall("bash", { command: "git reset --hard" }, host("native", { hasUI: false })),
			).toBeUndefined();
		} finally {
			if (saved === undefined) delete process.env.NYCODE_SUBAGENT;
			else process.env.NYCODE_SUBAGENT = saved;
		}
	});
});
