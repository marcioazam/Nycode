import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseArgs } from "../src/cli/args.ts";
import {
	discoverGitWorktreeWritableDirs,
	resolveSandboxMode,
	SANDBOX_ENV_VAR,
	wrapSandboxedSpawn,
} from "../src/core/permissions/sandbox.ts";
import { createBashToolDefinition, createLocalBashOperations } from "../src/core/tools/bash.ts";
import { createPowerShellToolDefinition } from "../src/core/tools/powershell.ts";
import { createMcpToolDefinition } from "../src/extensions/mcp/tools.ts";
import { RunRegistry } from "../src/extensions/run/registry.ts";
import { startShell } from "../src/extensions/run/shell.ts";

describe("tool executionMode declarations (A02)", () => {
	it("marks bash and powershell tools as sequential", () => {
		const bash = createBashToolDefinition(process.cwd());
		const ps = createPowerShellToolDefinition(process.cwd());
		expect(bash.executionMode).toBe("sequential");
		expect(ps.executionMode).toBe("sequential");
	});

	it("marks MCP tools as sequential only when destructiveHint is true", () => {
		const baseOpts = {
			server: "srv",
			name: "mcp__srv__op",
			exposure: "direct" as const,
			namespace: { kind: "mcp" as const, server: "srv" },
			timeoutMs: 1000,
			getClient: async () => ({ callTool: async () => ({ content: [] }) }),
		};
		const destructive = createMcpToolDefinition({
			...baseOpts,
			tool: { name: "drop", inputSchema: { type: "object" }, annotations: { destructiveHint: true } },
		});
		const readOnly = createMcpToolDefinition({
			...baseOpts,
			tool: { name: "list", inputSchema: { type: "object" }, annotations: { readOnlyHint: true } },
		});
		const plain = createMcpToolDefinition({
			...baseOpts,
			tool: { name: "plain", inputSchema: { type: "object" } },
		});
		expect(destructive.executionMode).toBe("sequential");
		expect(readOnly.executionMode).toBeUndefined();
		expect(plain.executionMode).toBeUndefined();
	});
});

describe("OS sandbox wrapper (A03)", () => {
	const savedSandbox = process.env[SANDBOX_ENV_VAR];
	const tempDirs: string[] = [];

	afterEach(() => {
		if (savedSandbox === undefined) delete process.env[SANDBOX_ENV_VAR];
		else process.env[SANDBOX_ENV_VAR] = savedSandbox;
		for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	it("parses --sandbox CLI flag and rejects invalid modes fail-closed", () => {
		expect(parseArgs(["--sandbox", "read-only"]).sandbox).toBe("read-only");
		expect(parseArgs(["--sandbox=workspace-write"]).sandbox).toBe("workspace-write");
		const bad = parseArgs(["--sandbox", "permissive"]);
		expect(bad.sandbox).toBeUndefined();
		expect(bad.diagnostics.some((d) => d.type === "error" && d.message.includes("Invalid sandbox mode"))).toBe(true);
	});

	it("resolves precedence CLI > env > global settings > off and fails closed on invalid values", () => {
		expect(resolveSandboxMode({ env: {} })).toEqual({ kind: "valid", mode: "off" });
		expect(
			resolveSandboxMode({
				env: {},
				globalSettings: { permissions: { sandbox: "workspace-write" } },
			}),
		).toEqual({ kind: "valid", mode: "workspace-write" });
		expect(
			resolveSandboxMode({
				env: { NYCODE_SANDBOX: "read-only" },
				globalSettings: { permissions: { sandbox: "workspace-write" } },
			}),
		).toEqual({ kind: "valid", mode: "read-only" });
		expect(
			resolveSandboxMode({
				flag: "off",
				env: { NYCODE_SANDBOX: "read-only" },
			}),
		).toEqual({ kind: "valid", mode: "off" });
		expect(resolveSandboxMode({ env: { NYCODE_SANDBOX: "bogus" } })).toEqual({ kind: "invalid", raw: "bogus" });
	});

	it("passes commands untouched when sandbox is off", () => {
		const wrapped = wrapSandboxedSpawn("bash", ["-c", "echo hi"], "/work", { env: {} });
		expect(wrapped).toEqual({ command: "bash", args: ["-c", "echo hi"], mode: "off" });
	});

	it("builds Linux bwrap args with secret masks, ro root, and worktree git-common-dir", () => {
		const existingDirs = new Set([
			"/home/u/.ssh",
			"/work",
			"/tmp",
			"/repo/.git",
			"/repo/.git/objects",
			"/repo/.git/worktrees/wt1",
		]);
		const existingFiles = new Set([
			"/home/u/.nycode/agent/auth.json",
			"/work/.git",
			"/repo/.git/HEAD",
			"/repo/.git/worktrees/wt1/HEAD",
			"/repo/.git/worktrees/wt1/gitdir",
			"/repo/.git/worktrees/wt1/commondir",
		]);
		const files: Record<string, string> = {
			"/work/.git": "gitdir: /repo/.git/worktrees/wt1\n",
			"/repo/.git/HEAD": "ref: refs/heads/main\n",
			"/repo/.git/worktrees/wt1/HEAD": "ref: refs/heads/wt1\n",
			"/repo/.git/worktrees/wt1/gitdir": "/work/.git\n",
			"/repo/.git/worktrees/wt1/commondir": "../..\n",
		};
		const wrapped = wrapSandboxedSpawn("bash", ["-c", "git status"], "/work", {
			platform: "linux",
			env: { NYCODE_SANDBOX: "workspace-write", TMPDIR: "/tmp" },
			home: "/home/u",
			tempDir: "/tmp",
			findExecutable: (n) => (n === "bwrap" ? "/usr/bin/bwrap" : undefined),
			pathExists: (p) => existingDirs.has(p) || existingFiles.has(p),
			isDirectory: (p) => existingDirs.has(p),
			realPath: (p) => p,
			readText: (p) => files[p],
		});
		expect(wrapped.command).toBe("/usr/bin/bwrap");
		expect(wrapped.args).toContain("--ro-bind");
		expect(wrapped.args).toContain("--die-with-parent");
		// Writable mounts include cwd, TMPDIR, worktree gitdir and common gitdir.
		expect(wrapped.args.join(" ")).toContain("--bind /work /work");
		expect(wrapped.args.join(" ")).toContain("--bind /repo/.git/worktrees/wt1 /repo/.git/worktrees/wt1");
		expect(wrapped.args.join(" ")).toContain("--bind /repo/.git /repo/.git");
		// Secrets masked.
		expect(wrapped.args.join(" ")).toContain("--tmpfs /home/u/.ssh");
		expect(wrapped.args.join(" ")).toContain("--ro-bind /dev/null /home/u/.nycode/agent/auth.json");
		// Original command at end.
		expect(wrapped.args.slice(-4)).toEqual(["--", "bash", "-c", "git status"]);
	});

	it("builds macOS sandbox-exec Seatbelt profile and fails closed on missing binary or Windows", () => {
		const mac = wrapSandboxedSpawn("bash", ["-c", "ls"], "/work", {
			platform: "darwin",
			env: { NYCODE_SANDBOX: "read-only" },
			home: "/Users/u",
			tempDir: "/tmp",
			findExecutable: (n) => (n.includes("sandbox-exec") ? "/usr/bin/sandbox-exec" : undefined),
			pathExists: () => true,
			isDirectory: () => false,
			realPath: (p) => p,
		});
		expect(mac.command).toBe("/usr/bin/sandbox-exec");
		expect(mac.args[0]).toBe("-p");
		expect(mac.args[1]).toContain("(deny file-write*)");
		expect(mac.args[1]).toContain('(subpath "/Users/u/.ssh")');
		expect(mac.args.slice(2)).toEqual(["bash", "-c", "ls"]);

		expect(() =>
			wrapSandboxedSpawn("bash", ["-c", "ls"], "/work", {
				platform: "linux",
				env: { NYCODE_SANDBOX: "read-only" },
				findExecutable: () => undefined,
			}),
		).toThrow(/bwrap/);

		expect(() =>
			wrapSandboxedSpawn("bash", ["-c", "ls"], "/work", {
				platform: "win32",
				env: { NYCODE_SANDBOX: "workspace-write" },
			}),
		).toThrow(/not supported/);

		expect(() =>
			wrapSandboxedSpawn("bash", ["-c", "ls"], "/work", {
				platform: "linux",
				env: { NYCODE_SANDBOX: "invalid-mode" },
			}),
		).toThrow(/Invalid OS sandbox mode/);
	});

	it("enforces fail-closed sandbox in run/shell.ts startShell as well", () => {
		const dir = mkdtempSync(join(tmpdir(), "nycode-sandbox-run-"));
		tempDirs.push(dir);
		process.env[SANDBOX_ENV_VAR] = "bogus-mode";
		const reg = new RunRegistry();
		expect(() => startShell(reg, { command: "echo hi", cwd: dir })).toThrow(/Invalid OS sandbox mode/);
	});

	it("discovers real linked worktree gitdir/commondir and rejects forged/untrusted .git escapes (C-1)", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-wt-"));
		tempDirs.push(root);
		const commonGit = join(root, "main", ".git");
		const wtGit = join(commonGit, "worktrees", "wt1");
		const wtDir = join(root, "wt1");
		mkdirSync(join(commonGit, "objects"), { recursive: true });
		mkdirSync(wtGit, { recursive: true });
		mkdirSync(wtDir, { recursive: true });
		writeFileSync(join(commonGit, "HEAD"), "ref: refs/heads/main\n");
		writeFileSync(join(wtGit, "HEAD"), "ref: refs/heads/wt1\n");
		writeFileSync(join(wtGit, "commondir"), "../..\n");
		writeFileSync(join(wtGit, "gitdir"), `${join(wtDir, ".git")}\n`);
		writeFileSync(join(wtDir, ".git"), `gitdir: ${wtGit}\n`);

		const deps = {
			home: "/home/sandbox-user",
			pathExists: existsSync,
			isDirectory: (p: string) => {
				try {
					return lstatSync(p).isDirectory();
				} catch {
					return false;
				}
			},
			readText: (p: string) => {
				try {
					return readFileSync(p, "utf-8");
				} catch {
					return undefined;
				}
			},
			realPath: realpathSync,
		};
		expect(discoverGitWorktreeWritableDirs(wtDir, deps).length).toBe(2);

		// Forged `.git` pointing to `/` must be rejected (no host root escape).
		const evilRoot = mkdtempSync(join(tmpdir(), "nycode-wt-evil-"));
		tempDirs.push(evilRoot);
		writeFileSync(join(evilRoot, ".git"), "gitdir: /\n");
		expect(discoverGitWorktreeWritableDirs(evilRoot, deps)).toEqual([]);

		// Forged `.git` pointing to an arbitrary sibling directory without bidirectional back-pointer must be rejected.
		const target = join(root, "victim");
		mkdirSync(target, { recursive: true });
		writeFileSync(join(target, "HEAD"), "fake\n");
		const evilDir = join(root, "attacker");
		mkdirSync(evilDir, { recursive: true });
		writeFileSync(join(evilDir, ".git"), `gitdir: ${target}\n`);
		expect(discoverGitWorktreeWritableDirs(evilDir, deps)).toEqual([]);

		// CRITICAL-1 regression: forged `commondir` pointing to an unrelated repo's `.git` must be rejected.
		const victimRepoGit = join(root, "victim-repo", ".git");
		mkdirSync(join(victimRepoGit, "objects"), { recursive: true });
		writeFileSync(join(victimRepoGit, "HEAD"), "ref: refs/heads/main\n");
		const fakeWtMeta = join(root, "fake-wt-meta");
		const forgedWs = join(root, "forged-ws");
		mkdirSync(fakeWtMeta, { recursive: true });
		mkdirSync(forgedWs, { recursive: true });
		writeFileSync(join(forgedWs, ".git"), `gitdir: ${fakeWtMeta}\n`);
		writeFileSync(join(fakeWtMeta, "HEAD"), "ref: refs/heads/main\n");
		writeFileSync(join(fakeWtMeta, "gitdir"), `${join(forgedWs, ".git")}\n`);
		writeFileSync(join(fakeWtMeta, "commondir"), `${victimRepoGit}\n`);
		expect(discoverGitWorktreeWritableDirs(forgedWs, deps)).toEqual([]);

		// CRITICAL-2 regression: symlinked `.git` pointing to another legitimate worktree's `.git` must be rejected.
		const symlinkWs = join(root, "symlink-ws");
		mkdirSync(symlinkWs, { recursive: true });
		symlinkSync(join(wtDir, ".git"), join(symlinkWs, ".git"));
		expect(discoverGitWorktreeWritableDirs(symlinkWs, deps)).toEqual([]);
	});

	it("masks ~/.claude/.credentials.json and re-binds /tmp cwd read-only in bwrap (H-1, M-1)", () => {
		const wrapped = wrapSandboxedSpawn("bash", ["-c", "echo hi"], "/tmp/my-ws", {
			platform: "linux",
			env: { NYCODE_SANDBOX: "read-only" },
			home: "/home/u",
			tempDir: "/tmp",
			findExecutable: (n) => (n === "bwrap" ? "/usr/bin/bwrap" : undefined),
			pathExists: (p) => p === "/home/u/.claude/.credentials.json" || p === "/tmp/my-ws",
			isDirectory: (p) => p === "/tmp/my-ws",
			realPath: (p) => p,
			readDir: () => [".claude"],
		});
		const roBindIdx = wrapped.args.indexOf("--tmpfs");
		expect(roBindIdx).toBeGreaterThan(-1);
		// /tmp/my-ws must be re-bound read-only AFTER --tmpfs /tmp.
		const rebindPos = wrapped.args.findIndex((a, i) => a === "--ro-bind" && wrapped.args[i + 1] === "/tmp/my-ws");
		expect(rebindPos).toBeGreaterThan(roBindIdx);
		// ~/.claude/.credentials.json must be masked with /dev/null.
		expect(wrapped.args).toContain("/home/u/.claude/.credentials.json");
	});

	it("enforces read-only and workspace-write live with bwrap when available on Linux (H-1)", async () => {
		if (process.platform !== "linux") return;
		const workspace = mkdtempSync(join(tmpdir(), "nycode-bwrap-ws-"));
		tempDirs.push(workspace);
		const ops = createLocalBashOperations();

		// Probe whether bwrap itself can run in this kernel/container.
		process.env[SANDBOX_ENV_VAR] = "read-only";
		let probeOut = "";
		let probeExit: number | null = null;
		try {
			const res = await ops.exec("echo sandbox-ok", workspace, {
				onData: (d) => {
					probeOut += d.toString("utf-8");
				},
			});
			probeExit = res.exitCode;
		} catch {
			return; // bwrap binary not installed
		}
		// If bwrap fails with namespace permission error in unprivileged container, skip; otherwise assert it works in /tmp!
		if (probeExit !== 0 && /Operation not permitted|setting up uid map|No permissions/i.test(probeOut)) return;
		expect(probeExit).toBe(0);
		expect(probeOut).toContain("sandbox-ok");

		// read-only blocks writing inside workspace
		const roWrite = await ops.exec(`touch "${join(workspace, "blocked.txt")}"`, workspace, {
			onData: () => {},
		});
		expect(roWrite.exitCode).not.toBe(0);

		// workspace-write allows writing inside workspace
		process.env[SANDBOX_ENV_VAR] = "workspace-write";
		const wsWrite = await ops.exec(`echo ok > "${join(workspace, "allowed.txt")}"`, workspace, {
			onData: () => {},
		});
		expect(wsWrite.exitCode).toBe(0);
	});
});
