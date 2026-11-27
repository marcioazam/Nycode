import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type ExecOptions, type ExecProcess, type ExecResult, VM } from "@earendil-works/gondolin";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import gondolinExtension from "../examples/extensions/gondolin/index.ts";
import type { ExtensionAPI, ExtensionToolContext, ToolDefinition } from "../src/core/extensions/types.ts";

type OutputChunk = { stream: "stdout" | "stderr"; data: Buffer; text: string };

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function createFakeExecProcess(
	command: string | string[],
	options: ExecOptions | undefined,
	workspaceDir: string,
	spawnedChildren: Set<ChildProcess>,
): ExecProcess {
	const argv = Array.isArray(command) ? command : ["/bin/sh", "-lc", command];
	const cwd = options?.cwd?.startsWith("/workspace")
		? join(workspaceDir, options.cwd.slice("/workspace".length))
		: workspaceDir;
	const envRecord: NodeJS.ProcessEnv = { ...process.env };
	if (options?.env && !Array.isArray(options.env)) {
		Object.assign(envRecord, options.env);
	}

	const child = spawn(argv[0]!, argv.slice(1), {
		cwd,
		env: envRecord,
		stdio: ["ignore", "pipe", "pipe"],
	});
	spawnedChildren.add(child);
	child.once("exit", () => {
		spawnedChildren.delete(child);
	});

	const stdoutChunks: Buffer[] = [];
	const stderrChunks: Buffer[] = [];
	const queue: OutputChunk[] = [];
	let done = false;
	let abortError: Error | undefined;
	let notify: (() => void) | undefined;

	const wake = () => {
		const cb = notify;
		notify = undefined;
		cb?.();
	};

	const onChunk = (stream: "stdout" | "stderr", data: Buffer) => {
		if (stream === "stdout") stdoutChunks.push(data);
		else stderrChunks.push(data);
		queue.push({ stream, data, text: data.toString("utf8") });
		wake();
	};

	child.stdout?.on("data", (data: Buffer) => onChunk("stdout", data));
	child.stderr?.on("data", (data: Buffer) => onChunk("stderr", data));

	let resolveResult!: (value: ExecResult) => void;
	let rejectResult!: (reason: Error) => void;
	const resultPromise = new Promise<ExecResult>((resolve, reject) => {
		resolveResult = resolve;
		rejectResult = reject;
	});
	// Prevent unhandled rejection if caller only consumes output() and fails there.
	resultPromise.catch(() => {});

	const finish = (exitCode: number) => {
		if (done) return;
		done = true;
		wake();
		const stdoutBuffer = Buffer.concat(stdoutChunks);
		const stderrBuffer = Buffer.concat(stderrChunks);
		resolveResult({
			id: 1,
			exitCode,
			stdout: stdoutBuffer.toString("utf8"),
			stderr: stderrBuffer.toString("utf8"),
			stdoutBuffer,
			stderrBuffer,
			ok: exitCode === 0,
			json: () => JSON.parse(stdoutBuffer.toString("utf8")),
			lines: () => stdoutBuffer.toString("utf8").split("\n"),
			toString: () => stdoutBuffer.toString("utf8"),
		} as unknown as ExecResult);
	};

	child.once("close", (code, signal) => {
		const exitCode = code ?? (signal ? 128 : 1);
		finish(exitCode);
	});
	child.once("error", (err) => {
		if (done) return;
		done = true;
		abortError = err;
		wake();
		rejectResult(err);
	});

	// Faithfully mirror @earendil-works/gondolin 0.14.0 core.js:780-788:
	// aborting the host AbortSignal rejects the host promise/stream ONLY;
	// it sends no cancel/kill signal to the guest child process.
	if (options?.signal) {
		const onAbort = () => {
			if (done) return;
			done = true;
			abortError = new Error("exec aborted");
			wake();
			rejectResult(abortError);
		};
		if (options.signal.aborted) {
			onAbort();
		} else {
			options.signal.addEventListener("abort", onAbort, { once: true });
		}
	}

	async function* output(): AsyncGenerator<OutputChunk> {
		while (true) {
			if (queue.length > 0) {
				yield queue.shift()!;
				continue;
			}
			if (abortError) throw abortError;
			if (done) return;
			await new Promise<void>((resolve) => {
				notify = resolve;
			});
		}
	}

	const execProcess = Object.assign(resultPromise, { output });
	return execProcess as unknown as ExecProcess;
}

describe("examples/extensions/gondolin guest exec cancellation (S02G2R2-001)", () => {
	let workspaceDir: string;
	const spawnedChildren = new Set<ChildProcess>();
	const tools = new Map<string, ToolDefinition>();

	const dummyCtx = {
		ui: {
			setStatus() {},
			notify() {},
			theme: { fg: (_color: string, text: string) => text },
		},
	} as unknown as ExtensionToolContext;

	beforeAll(() => {
		workspaceDir = mkdtempSync(join(tmpdir(), "nycode-gondolin-cancel-"));
		const fakeVm = {
			id: "fake-gondolin-vm",
			exec: (command: string | string[], options?: ExecOptions) =>
				createFakeExecProcess(command, options, workspaceDir, spawnedChildren),
			close: async () => {},
		} as unknown as VM;

		vi.spyOn(VM, "create").mockResolvedValue(fakeVm);

		const api = {
			on() {},
			registerCommand() {},
			registerTool(def: ToolDefinition) {
				tools.set(def.name, def);
			},
		} as unknown as ExtensionAPI;

		gondolinExtension(api);
	});

	afterEach(() => {
		for (const child of spawnedChildren) {
			try {
				child.kill("SIGKILL");
			} catch {
				// Already exited.
			}
		}
		spawnedChildren.clear();
	});

	afterAll(() => {
		vi.restoreAllMocks();
		rmSync(workspaceDir, { recursive: true, force: true });
	});

	it("kills the guest process group on timeout so commands stop writing to the workspace", async () => {
		const bashTool = tools.get("bash")!;
		const markerPath = join(workspaceDir, "timeout-marker");

		await expect(
			bashTool.execute(
				"t-timeout",
				{ command: `sleep 0.6; echo done > "${markerPath}"`, timeout: 0.2 },
				undefined,
				undefined,
				dummyCtx,
			),
		).rejects.toThrow(/timed out/i);

		await sleep(800);
		expect(existsSync(markerPath)).toBe(false);
	});

	it("kills the guest process group when AbortSignal aborts", async () => {
		const bashTool = tools.get("bash")!;
		const markerPath = join(workspaceDir, "abort-marker");
		const controller = new AbortController();

		const execution = bashTool.execute(
			"t-abort",
			{ command: `sleep 0.6; echo done > "${markerPath}"` },
			controller.signal,
			undefined,
			dummyCtx,
		);
		setTimeout(() => controller.abort(), 150);

		await expect(execution).rejects.toThrow(/aborted/i);

		await sleep(800);
		expect(existsSync(markerPath)).toBe(false);
	});

	it("escalates to SIGKILL for guest process groups that ignore SIGTERM", async () => {
		const bashTool = tools.get("bash")!;
		const markerPath = join(workspaceDir, "sigterm-trap-marker");

		await expect(
			bashTool.execute(
				"t-trap",
				{ command: `trap '' TERM; (sleep 0.6; echo done > "${markerPath}") & wait`, timeout: 0.2 },
				undefined,
				undefined,
				dummyCtx,
			),
		).rejects.toThrow(/timed out/i);

		await sleep(900);
		expect(existsSync(markerPath)).toBe(false);
	});

	it("preserves normal output, quoting, and genuine exit code 124 without reporting timeout", async () => {
		const bashTool = tools.get("bash")!;
		const ok = await bashTool.execute(
			"t-ok",
			{ command: `printf "hello 'quoted' \\$LITERAL\\n"`, timeout: 5 },
			undefined,
			undefined,
			dummyCtx,
		);
		expect(ok.content[0]).toEqual({ type: "text", text: "hello 'quoted' $LITERAL\n" });

		const exit124 = await bashTool.execute(
			"t-124",
			{ command: "exit 124", timeout: 5 },
			undefined,
			undefined,
			dummyCtx,
		);
		expect(exit124.content[0]).toEqual({
			type: "text",
			text: expect.stringMatching(/exited with code 124/i),
		});
	});
});
