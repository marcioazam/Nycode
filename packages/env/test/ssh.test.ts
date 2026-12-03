import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { createServer, Socket } from "node:net";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT } from "@nycode/chord/context";
import { getOrThrow } from "@nycode/durable/env";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Connection } from "../src/connection.ts";
import { LocalExecutionEnv } from "../src/list-files.ts";
import { RemoteExecutionEnv } from "../src/remote-env.ts";
import {
	acceptHostKey,
	connectSsh,
	deployDaemon,
	detectPlatform,
	forgetHostKey,
	HostKeyChangedError,
	HostKeyUnknownError,
	type RemotePlatform,
	runDaemon,
	type SshTarget,
	scanHostKey,
	sshConnection,
} from "../src/ssh.ts";
import { daemon } from "./daemon.ts";

/** The deployed daemon is named by its content. */
const deployedName = `nycode-env-${createHash("sha256").update(readFileSync(daemon)).digest("hex").slice(0, 32)}`;
const context = BACKGROUND_CONTEXT;

function which(program: string): string | undefined {
	try {
		return execFileSync("sh", ["-c", `command -v ${program}`], { encoding: "utf8" }).trim() || undefined;
	} catch {
		return undefined;
	}
}

const sshd =
	process.platform === "win32"
		? undefined
		: (which("sshd") ?? (existsSync("/usr/sbin/sshd") ? "/usr/sbin/sshd" : undefined));

async function freePort(): Promise<number> {
	return new Promise((resolve) => {
		const server = createServer().listen(0, "127.0.0.1", () => {
			const { port } = server.address() as { port: number };
			server.close(() => resolve(port));
		});
	});
}

async function waitForPort(port: number): Promise<void> {
	for (let attempt = 0; attempt < 100; attempt++) {
		const open = await new Promise<boolean>((resolve) => {
			const socket = new Socket();
			socket.once("connect", () => resolve(true)).once("error", () => resolve(false));
			socket.connect(port, "127.0.0.1");
		}).finally(() => undefined);
		if (open) return;
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	throw new Error("sshd did not start");
}

// A disposable sshd on localhost with its own host key, client key and home directory.
describe.skipIf(sshd === undefined)("SSH bootstrap", () => {
	const root = mkdtempSync(join(tmpdir(), "nycode-env-ssh-"));
	const home = join(root, "home");
	let server: ChildProcess | undefined;
	let target: SshTarget;

	beforeAll(async () => {
		execFileSync("mkdir", ["-p", home]);
		execFileSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-f", join(root, "host_key")]);
		execFileSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-f", join(root, "client_key")]);
		writeFileSync(join(root, "authorized_keys"), readFileSync(join(root, "client_key.pub")));
		const port = await freePort();
		writeFileSync(
			join(root, "sshd_config"),
			[
				`Port ${port}`,
				"ListenAddress 127.0.0.1",
				`HostKey ${join(root, "host_key")}`,
				`AuthorizedKeysFile ${join(root, "authorized_keys")}`,
				`PidFile ${join(root, "sshd.pid")}`,
				"PasswordAuthentication no",
				"KbdInteractiveAuthentication no",
				"StrictModes no",
				`SetEnv HOME=${home}`,
				"",
			].join("\n"),
		);
		writeFileSync(join(root, "ssh_config"), "");
		server = spawn(sshd!, ["-D", "-e", "-f", join(root, "sshd_config")], { stdio: "ignore" });
		await waitForPort(port);
		target = {
			host: "127.0.0.1",
			port,
			user: userInfo().username,
			identityFile: join(root, "client_key"),
			knownHostsFile: join(root, "known_hosts"),
			hostKeyAlias: "nycode-env-test",
			configFile: join(root, "ssh_config"),
		};
	});

	afterAll(() => {
		server?.kill();
		rmSync(root, { recursive: true, force: true });
	});

	it("refuses an untrusted host, then deploys and runs the daemon once its key is accepted", async () => {
		await expect(connectSsh({ ...target, binary: daemon })).rejects.toBeInstanceOf(HostKeyUnknownError);

		const scanned = await scanHostKey(target);
		const expected = execFileSync("ssh-keygen", ["-lf", join(root, "host_key.pub")], { encoding: "utf8" }).split(
			" ",
		)[1];
		expect(scanned.fingerprints.join("\n")).toContain(expected);
		await acceptHostKey(target, scanned.lines);

		mkdirSync(join(home, ".nycode/mobile/tools"), { recursive: true });
		writeFileSync(join(home, ".nycode/mobile/tools/nycode-env-0123456789abcdef0123456789abcdef"), "old");
		const { connection, remote } = await connectSsh({ ...target, binary: daemon });
		try {
			expect(remote.home).toBe(home);
			const deployed = readFileSync(join(home, ".nycode/mobile/tools", deployedName));
			expect(deployed.equals(readFileSync(daemon))).toBe(true);
			// Daemons of other contents are preserved so concurrent clients do not lose their verified binary.
			expect(
				readdirSync(join(home, ".nycode/mobile/tools"))
					.filter((name) => name.startsWith("nycode-env-"))
					.sort(),
			).toEqual(["nycode-env-0123456789abcdef0123456789abcdef", deployedName].sort());
			const env = new RemoteExecutionEnv({ connection, id: "nycode-env:test", cwd: home });
			getOrThrow(await env.writeFile("over-ssh.txt", "hello", context));
			expect(getOrThrow(await env.readTextFile("over-ssh.txt", context))).toBe("hello");
			const output: string[] = [];
			const result = getOrThrow(
				await env.exec(["sh", "-c", 'printf "%s" "$HOME"'], { onOutput: (text) => output.push(text) }, context),
			);
			expect(result.exitCode).toBe(0);
			expect(output.join("")).toBe(home);
		} finally {
			connection.close();
		}
	}, 60_000);

	it("runs the deployed daemon once with arguments quoted for the remote shell", async () => {
		const remote = await detectPlatform(target);
		const file = await deployDaemon(target, remote, daemon);
		const state = join(root, "state with 'quotes' and $HOME");
		const output = await runDaemon(target, remote, file, ["status", "--state", state], { stdin: "unused\n" });
		expect(JSON.parse(output.trim().split("\n").at(-1) ?? "")).toMatchObject({ enrolled: false, stateDir: state });
		await expect(runDaemon(target, remote, file, ["no-such-command"])).rejects.toThrow(/exit code/);
	}, 60_000);

	it("reuses a verified daemon and replaces a tampered one", async () => {
		const file = join(home, ".nycode/mobile/tools", deployedName);
		const before = statSync(file).mtimeMs;
		(await connectSsh({ ...target, binary: daemon })).connection.close();
		expect(statSync(file).mtimeMs).toBe(before);

		writeFileSync(file, "tampered");
		const { connection } = await connectSsh({ ...target, binary: daemon });
		try {
			expect(readFileSync(file).equals(readFileSync(daemon))).toBe(true);
			expect((await connection.info()).home).toBe(home);
		} finally {
			connection.close();
		}
	}, 60_000);

	it("verifies the daemon again before starting it after a lost connection", async () => {
		const { connection } = await connectSsh({ ...target, binary: daemon });
		const file = join(home, ".nycode/mobile/tools", deployedName);
		try {
			const { pid } = await connection.info();
			process.kill(pid, "SIGKILL");
			await new Promise((done) => setTimeout(done, 300));
			// Linux refuses to write a running program's file.
			writeFileSync(file, "tampered");
			// The next start redeploys the verified binary instead of running whatever is there.
			expect((await connection.info()).pid).not.toBe(pid);
			expect(readFileSync(file).equals(readFileSync(daemon))).toBe(true);
		} finally {
			connection.close();
		}
	}, 60_000);

	it("lists files over SSH as the local environment lists them", async () => {
		const tree = join(home, "tree");
		for (const file of ["a/b.txt", "a/c/d.txt", ".hidden", "out/x.js", "skip/y.txt", ".git/HEAD"]) {
			mkdirSync(join(tree, file, ".."), { recursive: true });
			writeFileSync(join(tree, file), "");
		}
		mkdirSync(join(tree, "empty"));
		writeFileSync(join(tree, ".gitignore"), "out/\n");
		const { connection } = await connectSsh({ ...target, binary: daemon });
		const local = new Connection({ command: [daemon] });
		try {
			const remote = new RemoteExecutionEnv({ connection, id: "nycode-env:test", cwd: home });
			const listing = getOrThrow(await remote.listFiles("tree", { exclude: ["skip"] }, context));
			expect(listing).toEqual({
				entries: [
					{ path: ".gitignore", kind: "file" },
					{ path: ".hidden", kind: "file" },
					{ path: "a", kind: "directory" },
					{ path: "a/b.txt", kind: "file" },
					{ path: "a/c", kind: "directory" },
					{ path: "a/c/d.txt", kind: "file" },
					{ path: "empty", kind: "directory" },
				],
				truncated: false,
			});
			const env = new LocalExecutionEnv({ connection: local, cwd: home });
			expect(getOrThrow(await env.listFiles("tree", { exclude: ["skip"] }, context))).toEqual(listing);
		} finally {
			connection.close();
			local.close();
		}
	}, 60_000);

	it("starts the daemon through the login shell only when asked", async () => {
		// The login shell is the account's shell: sh and bash read .profile, zsh (the macOS default) reads .zprofile.
		writeFileSync(join(home, ".profile"), "export NYCODE_ENV_LOGIN=yes\n");
		writeFileSync(join(home, ".zprofile"), "export NYCODE_ENV_LOGIN=yes\n");
		const login = async (loginShell: boolean) => {
			const { connection } = await connectSsh({ ...target, binary: daemon, loginShell });
			try {
				const env = new RemoteExecutionEnv({ connection, id: "nycode-env:test", cwd: home });
				const output: string[] = [];
				getOrThrow(
					await env.exec(
						["sh", "-c", 'printf "%s" "$NYCODE_ENV_LOGIN"'],
						{ onOutput: (text) => output.push(text) },
						context,
					),
				);
				return output.join("");
			} finally {
				connection.close();
			}
		};
		expect(await login(false)).toBe("");
		expect(await login(true)).toBe("yes");
	}, 60_000);

	it("connects lazily and reports a failed start as the error of the operation", async () => {
		const lazyTarget = { ...target, knownHostsFile: join(root, "lazy_known_hosts") };
		const { connection, remote } = sshConnection({ ...lazyTarget, binary: daemon });
		try {
			expect(remote()).toBeUndefined();
			const env = new RemoteExecutionEnv({ connection, id: "nycode-env:test", cwd: home });
			// Nothing is trusted yet: each operation fails with the reason and tries again.
			const read = await env.readTextFile("missing.txt", context);
			expect(read.ok ? "ok" : read.error.message).toMatch(/not trusted/);
			const command = await env.exec(["sh", "-c", "exit 0"], undefined, context);
			expect(command.ok ? "ok" : command.error.code).toBe("spawn_error");
			await acceptHostKey(lazyTarget, (await scanHostKey(lazyTarget)).lines);
			const accepted = await env.exec(["sh", "-c", "exit 0"], undefined, context);
			expect(accepted.ok ? accepted.value.exitCode : accepted.error.message).toBe(0);
			expect(remote()?.home).toBe(home);
		} finally {
			connection.close();
		}
	}, 60_000);

	it("accepts only host keys for the alias and never replaces a trusted key silently", async () => {
		const knownHosts = join(root, "accept_known_hosts");
		const scoped = { ...target, knownHostsFile: knownHosts };
		const key = (name: string) => {
			const file = join(root, name);
			execFileSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-f", file]);
			return readFileSync(`${file}.pub`, "utf8").split(" ").slice(0, 2).join(" ");
		};
		const first = key("accept_first");
		const second = key("accept_second");
		await expect(acceptHostKey(scoped, [`other-alias ${first}`])).rejects.toThrow();
		await expect(acceptHostKey(scoped, [`@cert-authority nycode-env-test ${first}`])).rejects.toThrow();
		await Promise.all([
			acceptHostKey(scoped, [`nycode-env-test ${first}`]),
			acceptHostKey(scoped, [`nycode-env-test ${first}`]),
		]);
		expect(readFileSync(knownHosts, "utf8")).toBe(`nycode-env-test ${first}\n`);
		await expect(acceptHostKey(scoped, [`nycode-env-test ${second}`])).rejects.toBeInstanceOf(HostKeyChangedError);
		await forgetHostKey(scoped);
		await acceptHostKey(scoped, [`nycode-env-test ${second}`]);
		expect(readFileSync(knownHosts, "utf8")).toBe(`nycode-env-test ${second}\n`);
	});

	it("refuses a changed host key", async () => {
		const other = join(root, "other_key");
		execFileSync("ssh-keygen", ["-q", "-t", "ed25519", "-N", "", "-f", other]);
		const key = readFileSync(`${other}.pub`, "utf8").split(" ").slice(0, 2).join(" ");
		const knownHosts = join(root, "changed_known_hosts");
		writeFileSync(knownHosts, `nycode-env-test ${key}\n`);
		await expect(connectSsh({ ...target, knownHostsFile: knownHosts, binary: daemon })).rejects.toBeInstanceOf(
			HostKeyChangedError,
		);
	}, 60_000);
});

describe("SSH remote home validation and Windows cmd launch (S03R0-003, S03R0-004)", () => {
	function createFakeSshTarget(root: string, handlerJs: string): { target: SshTarget; logFile: string } {
		const sshPath = join(root, "fake-ssh");
		const logFile = join(root, "ssh-log.json");
		writeFileSync(
			sshPath,
			`#!${process.execPath}
const fs = require("node:fs");
const args = process.argv.slice(2);
const sep = args.indexOf("--");
const commandArgs = sep === -1 ? args : args.slice(sep + 2);
const command = commandArgs.join(" ");
const logFile = ${JSON.stringify(logFile)};
const existing = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, "utf8")) : [];
existing.push({ commandArgs, command });
fs.writeFileSync(logFile, JSON.stringify(existing));
${handlerJs}
`,
			{ mode: 0o755 },
		);
		return {
			target: {
				host: "fake-host",
				knownHostsFile: join(root, "known_hosts"),
				hostKeyAlias: "nycode-env-fake",
				ssh: sshPath,
			},
			logFile,
		};
	}

	/** Verify a command string has no unquoted cmd.exe metacharacters, no %/!, and no leading quote strip hazard. */
	function assertSafeForCmdExe(remoteCommand: string): void {
		expect(remoteCommand.startsWith('"')).toBe(false);
		expect(remoteCommand).not.toMatch(/[%!]/);
		let inQuotes = false;
		for (const ch of remoteCommand) {
			if (ch === '"') {
				inQuotes = !inQuotes;
				continue;
			}
			if (!inQuotes) {
				expect(ch).not.toMatch(/[&|<>^();,]/);
			}
		}
		expect(inQuotes).toBe(false);
	}

	it("rejects empty or relative remote HOME in detectPlatform and deployDaemon (S03R0-003)", async () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-env-home-"));
		try {
			const dummyBinary = join(root, "dummy-daemon");
			writeFileSync(dummyBinary, "daemon-bytes");

			for (const badHome of ["", "relative/path", ".", "../escape"]) {
				const caseDir = mkdtempSync(join(root, "posix-"));
				const { target, logFile } = createFakeSshTarget(
					caseDir,
					`process.stdout.write("PI-ENV-PROBE\\nLinux\\nx86_64\\nGNU/Linux\\n" + ${JSON.stringify(badHome)} + "\\n-\\n-\\n");`,
				);
				await expect(detectPlatform(target)).rejects.toThrow(/home/i);

				const deployLogBefore = existsSync(logFile) ? JSON.parse(readFileSync(logFile, "utf8")).length : 0;
				const remote: RemotePlatform = { platform: "linux", arch: "x64", home: badHome, warnings: [] };
				await expect(deployDaemon(target, remote, dummyBinary)).rejects.toThrow(/home/i);
				const deployLogAfter = existsSync(logFile) ? JSON.parse(readFileSync(logFile, "utf8")).length : 0;
				expect(deployLogAfter).toBe(deployLogBefore);
			}

			for (const badWinHome of ["", "Users\\alice", "C:Users\\alice", "\\Users\\alice"]) {
				const caseDir = mkdtempSync(join(root, "win-"));
				const { target } = createFakeSshTarget(
					caseDir,
					`if (command.startsWith("sh -c")) process.exit(1);
if (command.includes("EncodedCommand")) {
	process.stdout.write("PI-ENV-PROBE\\nWindows\\nX64\\n-\\n" + ${JSON.stringify(badWinHome)} + "\\n-\\n-\\n");
	process.exit(0);
}
process.stdout.write("Windows_NT\\n");`,
				);
				await expect(detectPlatform(target)).rejects.toThrow(/home/i);

				const remote: RemotePlatform = {
					platform: "windows",
					arch: "x64",
					home: badWinHome,
					shell: "cmd",
					warnings: [],
				};
				await expect(deployDaemon(target, remote, dummyBinary)).rejects.toThrow(/home/i);
			}

			// Valid absolute paths are accepted: POSIX, Windows drive, and Windows UNC.
			const posixDir = mkdtempSync(join(root, "ok-posix-"));
			const posixOk = createFakeSshTarget(
				posixDir,
				`process.stdout.write("PI-ENV-PROBE\\nLinux\\nx86_64\\nGNU/Linux\\n/srv/alice\\n-\\n-\\n");`,
			);
			await expect(detectPlatform(posixOk.target)).resolves.toMatchObject({
				platform: "linux",
				arch: "x64",
				home: "/srv/alice",
			});

			for (const okWinHome of ["C:\\Users\\alice", "\\\\fileserver\\profiles\\alice"]) {
				const winDir = mkdtempSync(join(root, "ok-win-"));
				const winOk = createFakeSshTarget(
					winDir,
					`if (command.startsWith("sh -c")) process.exit(1);
if (command.includes("EncodedCommand")) {
	process.stdout.write("PI-ENV-PROBE\\nWindows\\nX64\\n-\\n" + ${JSON.stringify(okWinHome)} + "\\n-\\n-\\n");
	process.exit(0);
}
process.stdout.write("Windows_NT\\n");`,
				);
				await expect(detectPlatform(winOk.target)).resolves.toMatchObject({
					platform: "windows",
					arch: "x64",
					home: okWinHome,
					shell: "cmd",
				});
			}
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});

	it("safely launches Windows daemon when cmd.exe home contains metacharacters (S03R0-004)", async () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-env-cmd-"));
		try {
			const dummyBinary = join(root, "dummy-daemon.exe");
			writeFileSync(dummyBinary, "windows-daemon-bytes");
			const expectedHash = createHash("sha256").update("windows-daemon-bytes").digest("hex").slice(0, 32);
			const trickyHome = "C:\\Users\\a&b%OS%^c";
			const expectedFile = `${trickyHome}\\.nycode\\mobile\\tools\\nycode-env-${expectedHash}.exe`;

			const { target, logFile } = createFakeSshTarget(
				root,
				`if (command.startsWith("sh -c")) process.exit(1);
if (command.includes("EncodedCommand")) {
	const encoded = command.split("-EncodedCommand ")[1];
	const decoded = Buffer.from(encoded, "base64").toString("utf16le");
	if (decoded.includes("PI-ENV-PROBE")) {
		process.stdout.write("PI-ENV-PROBE\\nWindows\\nX64\\n-\\n" + ${JSON.stringify(trickyHome)} + "\\n-\\n-\\n");
		process.exit(0);
	}
	if (decoded.includes("Test-Path")) {
		process.stdout.write("present\\n");
		process.exit(0);
	}
}
if (command === "echo %OS%") {
	process.stdout.write("Windows_NT\\n");
	process.exit(0);
}
process.exit(1);`,
			);

			const { connection, remote } = await connectSsh({ ...target, binary: dummyBinary });
			expect(remote.shell).toBe("cmd");
			try {
				await expect(connection.info()).rejects.toThrow();
			} finally {
				connection.close();
			}

			const calls = JSON.parse(readFileSync(logFile, "utf8")) as Array<{
				commandArgs: string[];
				command: string;
			}>;
			const launchCall = calls.at(-1);
			if (!launchCall) throw new Error("Expected SSH launch call");
			expect(launchCall.commandArgs.slice(-3, -1)).toEqual(["serve", "--token"]);
			assertSafeForCmdExe(launchCall.command);

			const b64Match = launchCall.command.match(/FromBase64String\('([A-Za-z0-9+/=]+)'\)/);
			if (!b64Match) throw new Error(`Expected base64 path in command: ${launchCall.command}`);
			expect(Buffer.from(b64Match[1], "base64").toString("utf8")).toBe(expectedFile);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});

	it("preserves other hash-named daemons during concurrent deployments (S03R0-005)", async () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-env-concurrent-"));
		try {
			const remoteHome = join(root, "remote-home");
			mkdirSync(remoteHome, { recursive: true });
			const binaryA = join(root, "daemon-a");
			const binaryB = join(root, "daemon-b");
			writeFileSync(binaryA, "daemon-bytes-version-a");
			writeFileSync(binaryB, "daemon-bytes-version-b");

			// Fake ssh that executes the remote POSIX command locally against `remoteHome`.
			const { target } = createFakeSshTarget(
				root,
				`const { spawnSync } = require("node:child_process");
const result = spawnSync("sh", ["-c", command], { input: fs.readFileSync(0) });
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
process.exit(result.status ?? 1);`,
			);
			const remote: RemotePlatform = { platform: "linux", arch: "x64", home: remoteHome, warnings: [] };

			const pathA = await deployDaemon(target, remote, binaryA);
			const pathB = await deployDaemon(target, remote, binaryB);

			expect(pathA).not.toBe(pathB);
			expect(existsSync(pathA)).toBe(true);
			expect(existsSync(pathB)).toBe(true);
			expect(readFileSync(pathA, "utf8")).toBe("daemon-bytes-version-a");
			expect(readFileSync(pathB, "utf8")).toBe("daemon-bytes-version-b");

			// Windows upload script must also not delete other hash-named daemons.
			const winDir = mkdtempSync(join(root, "win-"));
			const winFake = createFakeSshTarget(
				winDir,
				`const encoded = command.split("-EncodedCommand ")[1];
const decoded = Buffer.from(encoded, "base64").toString("utf16le");
if (decoded.includes("Test-Path")) {
	process.stdout.write("missing\\n");
	process.exit(0);
}
process.stdout.write("deployed\\n");
process.exit(0);`,
			);
			const winRemote: RemotePlatform = {
				platform: "windows",
				arch: "x64",
				home: "C:\\Users\\alice",
				shell: "powershell",
				warnings: [],
			};
			await deployDaemon(winFake.target, winRemote, binaryB);
			const winCalls = JSON.parse(readFileSync(winFake.logFile, "utf8")) as Array<{ command: string }>;
			const uploadCall = winCalls.at(-1)!;
			const decodedUpload = Buffer.from(uploadCall.command.split("-EncodedCommand ")[1], "base64").toString(
				"utf16le",
			);
			expect(decodedUpload).not.toContain("Get-ChildItem");
			expect(decodedUpload).not.toContain("nycode-env-*.exe");
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
