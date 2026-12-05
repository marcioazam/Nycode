/**
 * Gondolin Tool Routing Example
 *
 * Runs Nycode's built-in tools inside a local Gondolin micro-VM. The host working
 * directory is mounted at /workspace in the guest. File changes under
 * /workspace write through to the host; other guest filesystem changes are
 * isolated to the VM.
 *
 * Environment isolation:
 *   Only a minimal allowlist of non-sensitive terminal/locale variables (TERM,
 *   COLORTERM, NO_COLOR, FORCE_COLOR, CLICOLOR, CLICOLOR_FORCE, LANG, LC_*,
 *   TZ, CI) is forwarded from the host into the guest VM. To forward additional
 *   variables explicitly, set GONDOLIN_FORWARD_ENV to a comma-separated list of
 *   variable names (for example, `GONDOLIN_FORWARD_ENV=NODE_ENV,MY_FLAG`).
 *
 * Setup:
 *   cd packages/coding-agent/examples/extensions/gondolin
 *   npm install --ignore-scripts
 *
 * Usage:
 *   cd /path/to/project
 *   nycode -e /path/to/nycode/packages/coding-agent/examples/extensions/gondolin
 *
 * Requirements:
 *   - Node.js >= 23.6.0 for @earendil-works/gondolin
 *   - QEMU installed (for example, `brew install qemu` on macOS)
 */

import { randomUUID } from "node:crypto";
import path from "node:path";
import { RealFSProvider, VM } from "@earendil-works/gondolin";
import type { ExtensionAPI, ExtensionContext, ExtensionToolContext } from "@nycode/coding-agent";
import {
	type BashOperations,
	createBashToolDefinition,
	createEditToolDefinition,
	createFindToolDefinition,
	createGrepToolDefinition,
	createLsToolDefinition,
	createReadToolDefinition,
	createWriteToolDefinition,
	type EditOperations,
	type LsOperations,
	type ReadOperations,
	type WriteOperations,
} from "@nycode/coding-agent";
import { Type } from "typebox";
import { createGondolinFindOps, executeGondolinGrep, GUEST_WORKSPACE } from "./search.ts";

const DEFAULT_GUEST_ENV_ALLOWLIST: ReadonlySet<string> = new Set([
	"TERM",
	"COLORTERM",
	"NO_COLOR",
	"FORCE_COLOR",
	"CLICOLOR",
	"CLICOLOR_FORCE",
	"LANG",
	"LC_ALL",
	"LC_CTYPE",
	"LC_COLLATE",
	"LC_MESSAGES",
	"LC_MONETARY",
	"LC_NUMERIC",
	"LC_TIME",
	"TZ",
	"CI",
]);

const gondolinBashSchema = Type.Object({
	command: Type.String({ description: "Shell command to execute inside the Gondolin VM" }),
	timeout: Type.Optional(Type.Number({ description: "Timeout in seconds (optional, no default timeout)" })),
});

function stripAtPrefix(value: string): string {
	return value.startsWith("@") ? value.slice(1) : value;
}

function toPosix(value: string): string {
	return value.split(path.sep).join(path.posix.sep);
}

function isInsideHostPath(root: string, value: string): boolean {
	const relativePath = path.relative(root, value);
	return relativePath === "" || (!relativePath.startsWith("..") && !path.isAbsolute(relativePath));
}

function hostPathToGuest(localCwd: string, hostPath: string): string {
	const relativePath = path.relative(localCwd, hostPath);
	if (!isInsideHostPath(localCwd, hostPath)) return toPosix(hostPath);
	return relativePath ? path.posix.join(GUEST_WORKSPACE, toPosix(relativePath)) : GUEST_WORKSPACE;
}

function toGuestPath(localCwd: string, inputPath: string): string {
	const normalized = stripAtPrefix(inputPath);
	if (!normalized) return GUEST_WORKSPACE;
	if (path.isAbsolute(normalized)) {
		if (isInsideHostPath(localCwd, normalized)) return hostPathToGuest(localCwd, normalized);
		return path.posix.resolve("/", toPosix(normalized));
	}
	return path.posix.resolve(GUEST_WORKSPACE, toPosix(normalized));
}

function toGuestContext(ctx: ExtensionToolContext): ExtensionToolContext {
	return { ...ctx, cwd: GUEST_WORKSPACE };
}

function createGondolinReadOps(vm: VM, localCwd: string): ReadOperations {
	return {
		readFile: async (filePath) => vm.fs.readFile(toGuestPath(localCwd, filePath)),
		access: async (filePath) => {
			await vm.fs.access(toGuestPath(localCwd, filePath));
		},
		detectImageMimeType: async (filePath) => {
			const ext = path.posix.extname(toGuestPath(localCwd, filePath)).toLowerCase();
			if (ext === ".png") return "image/png";
			if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
			if (ext === ".gif") return "image/gif";
			if (ext === ".webp") return "image/webp";
			return null;
		},
	};
}

function createGondolinWriteOps(vm: VM, localCwd: string): WriteOperations {
	return {
		writeFile: async (filePath, content) => {
			await vm.fs.writeFile(toGuestPath(localCwd, filePath), content, { encoding: "utf8" });
		},
		mkdir: async (dirPath) => {
			await vm.fs.mkdir(toGuestPath(localCwd, dirPath), { recursive: true });
		},
	};
}

function createGondolinEditOps(vm: VM, localCwd: string): EditOperations {
	const readOps = createGondolinReadOps(vm, localCwd);
	const writeOps = createGondolinWriteOps(vm, localCwd);
	return {
		readFile: readOps.readFile,
		writeFile: writeOps.writeFile,
		access: readOps.access,
	};
}

function createGondolinLsOps(vm: VM, localCwd: string): LsOperations {
	return {
		exists: async (filePath) => {
			try {
				await vm.fs.access(toGuestPath(localCwd, filePath));
				return true;
			} catch {
				return false;
			}
		},
		stat: async (filePath) => vm.fs.stat(toGuestPath(localCwd, filePath)),
		readdir: async (dirPath) => vm.fs.listDir(toGuestPath(localCwd, dirPath)),
	};
}

function parseEnvAllowlist(raw: string | undefined): Set<string> {
	const allowed = new Set<string>();
	if (!raw) return allowed;
	for (const part of raw.split(",")) {
		const name = part.trim();
		if (name) allowed.add(name);
	}
	return allowed;
}

function filterGuestEnv(env: NodeJS.ProcessEnv | undefined): Record<string, string> | undefined {
	if (!env) return undefined;
	const extraAllowed = parseEnvAllowlist(env.GONDOLIN_FORWARD_ENV ?? process.env.GONDOLIN_FORWARD_ENV);
	const result: Record<string, string> = {};
	for (const [key, value] of Object.entries(env)) {
		if (value === undefined) continue;
		if (!DEFAULT_GUEST_ENV_ALLOWLIST.has(key) && !extraAllowed.has(key)) continue;
		result[key] = value;
	}
	return Object.keys(result).length > 0 ? result : undefined;
}

const GUEST_EXEC_STATE_DIR = "/tmp";
const GUEST_KILL_TIMEOUT_MS = 2000;
const GUEST_TIMEOUT_EXIT_CODE = 124;

// Runs the user command in its own process group (setsid, falling back to job control),
// records its PGID to `$1`, enforces a guest-side watchdog timeout (`$2`) when set, and
// honors `$1.cancel` so host-side aborts terminate the guest process group race-freely.
const GUEST_EXEC_WRAPPER = [
	"pgid_file=$1",
	"timeout_secs=$2",
	"user_shell=$3",
	"user_cmd=$4",
	'cancel_file="$pgid_file.cancel"',
	'timeout_file="$pgid_file.timedout"',
	"kill_group() {",
	"  pgid=$1",
	'  case "$pgid" in ""|*[!0-9]*|0) return 0 ;; esac',
	'  kill -TERM -"$pgid" 2>/dev/null || kill -TERM "$pgid" 2>/dev/null || true',
	'  if kill -0 -"$pgid" 2>/dev/null || kill -0 "$pgid" 2>/dev/null; then',
	"    sleep 0.2 2>/dev/null || sleep 1",
	'    kill -KILL -"$pgid" 2>/dev/null || kill -KILL "$pgid" 2>/dev/null || true',
	"  fi",
	"}",
	'if [ -f "$cancel_file" ]; then',
	'  rm -f "$pgid_file" "$cancel_file" 2>/dev/null || true',
	"  exit 143",
	"fi",
	'inner=\'printf "%s\\n" "$$" > "$1.tmp" && mv "$1.tmp" "$1"; [ -f "$1.cancel" ] && exit 143; shift; exec "$1" -lc "$2"\'',
	"if command -v setsid >/dev/null 2>&1; then",
	'  setsid /bin/sh -c "$inner" _ "$pgid_file" "$user_shell" "$user_cmd" &',
	"  child_pid=$!",
	"else",
	"  set -m",
	'  /bin/sh -c "$inner" _ "$pgid_file" "$user_shell" "$user_cmd" &',
	"  child_pid=$!",
	"fi",
	'if [ -f "$cancel_file" ]; then',
	'  pgid=$(cat "$pgid_file" 2>/dev/null || printf "%s" "$child_pid")',
	'  kill_group "$pgid"',
	"fi",
	'watchdog_pid=""',
	'if [ -n "$timeout_secs" ]; then',
	"  (",
	'    sleep "$timeout_secs" &',
	"    sleep_pid=$!",
	"    trap 'kill \"$sleep_pid\" 2>/dev/null || true; exit 0' TERM INT",
	'    wait "$sleep_pid" || exit 0',
	'    : > "$timeout_file"',
	'    pgid=$(cat "$pgid_file" 2>/dev/null || printf "%s" "$child_pid")',
	'    kill_group "$pgid"',
	"  ) </dev/null >/dev/null 2>&1 &",
	"  watchdog_pid=$!",
	"fi",
	'wait "$child_pid"',
	"status=$?",
	'if [ -n "$watchdog_pid" ]; then',
	'  kill "$watchdog_pid" 2>/dev/null || true',
	'  wait "$watchdog_pid" 2>/dev/null || true',
	"fi",
	'if [ -f "$timeout_file" ]; then',
	'  pgid=$(cat "$pgid_file" 2>/dev/null || printf "%s" "$child_pid")',
	'  kill -KILL -"$pgid" 2>/dev/null || true',
	'  rm -f "$pgid_file" "$pgid_file.tmp" "$cancel_file" 2>/dev/null || true',
	"  exit 124",
	"fi",
	'rm -f "$pgid_file" "$pgid_file.tmp" "$cancel_file" "$timeout_file" 2>/dev/null || true',
	'exit "$status"',
].join("\n");

// Best-effort guest killer invoked on host abort/timeout: writes the cancel sentinel first
// to close the startup race, waits briefly for the PGID file if needed, and signals the group.
const GUEST_KILL_SCRIPT = [
	"pgid_file=$1",
	'cancel_file="$pgid_file.cancel"',
	'timeout_file="$pgid_file.timedout"',
	': > "$cancel_file"',
	'pgid=""',
	"i=0",
	'while [ "$i" -lt 25 ]; do',
	'  if [ -f "$pgid_file" ]; then',
	'    pgid=$(cat "$pgid_file" 2>/dev/null || true)',
	'    [ -n "$pgid" ] && break',
	"  fi",
	"  sleep 0.02 2>/dev/null || break",
	"  i=$((i + 1))",
	"done",
	'case "$pgid" in',
	'  ""|*[!0-9]*|0) ;;',
	"  *)",
	'    kill -TERM -"$pgid" 2>/dev/null || kill -TERM "$pgid" 2>/dev/null || true',
	'    if kill -0 -"$pgid" 2>/dev/null || kill -0 "$pgid" 2>/dev/null; then',
	"      sleep 0.2 2>/dev/null || sleep 1",
	'      kill -KILL -"$pgid" 2>/dev/null || kill -KILL "$pgid" 2>/dev/null || true',
	"    fi",
	'    rm -f "$pgid_file" "$pgid_file.tmp" "$cancel_file" "$timeout_file" 2>/dev/null || true',
	"    ;;",
	"esac",
].join("\n");

async function killGuestProcessGroup(vm: VM, pgidFile: string): Promise<void> {
	const killController = new AbortController();
	const killTimer = setTimeout(() => killController.abort(), GUEST_KILL_TIMEOUT_MS);
	try {
		await vm.exec(["/bin/sh", "-c", GUEST_KILL_SCRIPT, "_", pgidFile], {
			signal: killController.signal,
			stdout: "ignore",
			stderr: "ignore",
		});
	} catch {
		// Best-effort: VM may already be closed or unresponsive.
	} finally {
		clearTimeout(killTimer);
	}
}

async function consumeGuestTimeoutMarker(vm: VM, timeoutFile: string): Promise<boolean> {
	const checkController = new AbortController();
	const checkTimer = setTimeout(() => checkController.abort(), GUEST_KILL_TIMEOUT_MS);
	try {
		const res = await vm.exec(["/bin/sh", "-c", 'test -f "$1" && rm -f "$1"', "_", timeoutFile], {
			signal: checkController.signal,
			stdout: "ignore",
			stderr: "ignore",
		});
		return res.exitCode === 0;
	} catch {
		return false;
	} finally {
		clearTimeout(checkTimer);
	}
}

function createGondolinBashOps(vm: VM, localCwd: string, shellPath: string): BashOperations {
	return {
		exec: async (command, cwd, { onData, signal, timeout, env }) => {
			if (signal?.aborted) throw new Error("aborted");
			const guestCwd = toGuestPath(localCwd, cwd);
			const pgidFile = path.posix.join(GUEST_EXEC_STATE_DIR, `.nycode-gondolin-exec-${randomUUID()}.pgid`);
			const timeoutFile = `${pgidFile}.timedout`;
			const hasTimeout = timeout !== undefined && timeout > 0;
			const timeoutArg = hasTimeout ? String(timeout) : "";
			const controller = new AbortController();

			let cancelPromise: Promise<void> | undefined;
			const cancelGuest = (): Promise<void> => {
				cancelPromise ??= killGuestProcessGroup(vm, pgidFile);
				return cancelPromise;
			};

			const onAbort = () => {
				void cancelGuest();
				controller.abort();
			};
			signal?.addEventListener("abort", onAbort, { once: true });

			let timedOut = false;
			const timer = hasTimeout
				? setTimeout(() => {
						timedOut = true;
						void cancelGuest();
						controller.abort();
					}, timeout * 1000)
				: undefined;

			try {
				const guestEnv = filterGuestEnv(env);
				const proc = vm.exec(["/bin/sh", "-c", GUEST_EXEC_WRAPPER, "_", pgidFile, timeoutArg, shellPath, command], {
					cwd: guestCwd,
					...(guestEnv === undefined ? {} : { env: guestEnv }),
					signal: controller.signal,
					stdout: "pipe",
					stderr: "pipe",
				});
				for await (const chunk of proc.output()) onData(chunk.data);
				const result = await proc;
				if (hasTimeout && result.exitCode === GUEST_TIMEOUT_EXIT_CODE) {
					if (await consumeGuestTimeoutMarker(vm, timeoutFile)) {
						throw new Error(`timeout:${timeout}`);
					}
				}
				return { exitCode: result.exitCode };
			} catch (error) {
				if (signal?.aborted) {
					await cancelGuest();
					throw new Error("aborted");
				}
				if (timedOut) {
					await cancelGuest();
					throw new Error(`timeout:${timeout}`);
				}
				throw error;
			} finally {
				if (timer) clearTimeout(timer);
				signal?.removeEventListener("abort", onAbort);
			}
		},
	};
}

export default function (nycode: ExtensionAPI) {
	const localCwd = process.cwd();
	const localRead = createReadToolDefinition(localCwd);
	const localWrite = createWriteToolDefinition(localCwd);
	const localEdit = createEditToolDefinition(localCwd);
	const localBash = createBashToolDefinition(localCwd, { exposeSessionEnvironment: false });
	const localGrep = createGrepToolDefinition(localCwd);
	const localFind = createFindToolDefinition(localCwd);
	const localLs = createLsToolDefinition(localCwd);

	let vm: VM | undefined;
	let vmStarting: Promise<VM> | undefined;
	let vmGeneration = 0;
	let shellPath = "/bin/sh";

	async function startVm(generation: number, ctx?: ExtensionContext): Promise<VM> {
		ctx?.ui.setStatus("gondolin", ctx.ui.theme.fg("accent", `Gondolin: starting ${GUEST_WORKSPACE}`));
		const created = await VM.create({
			sessionLabel: `Nycode ${path.basename(localCwd)}`,
			vfs: {
				mounts: {
					[GUEST_WORKSPACE]: new RealFSProvider(localCwd),
				},
			},
		});
		if (generation !== vmGeneration) {
			await created.close().catch(() => {});
			throw new Error("Gondolin VM startup cancelled by session shutdown");
		}
		let bashProbe: Awaited<ReturnType<VM["exec"]>>;
		try {
			bashProbe = await created.exec(["/bin/sh", "-lc", "command -v bash || true"]);
		} catch (error) {
			await created.close().catch(() => {});
			throw error;
		}
		if (generation !== vmGeneration) {
			await created.close().catch(() => {});
			throw new Error("Gondolin VM startup cancelled by session shutdown");
		}
		shellPath = bashProbe.stdout.trim() || "/bin/sh";
		vm = created;
		ctx?.ui.setStatus(
			"gondolin",
			ctx.ui.theme.fg("accent", `Gondolin: ${created.id.slice(0, 8)} (${GUEST_WORKSPACE})`),
		);
		ctx?.ui.notify(`Gondolin VM ready. ${localCwd} is mounted at ${GUEST_WORKSPACE}.`, "info");
		return created;
	}

	async function ensureVm(ctx?: ExtensionContext): Promise<VM> {
		if (vm) return vm;
		if (!vmStarting) {
			const generation = vmGeneration;
			const pending = startVm(generation, ctx).finally(() => {
				if (vmStarting === pending) vmStarting = undefined;
			});
			vmStarting = pending;
		}
		return vmStarting;
	}

	nycode.on("session_start", async (_event, ctx) => {
		const generation = vmGeneration;
		try {
			await ensureVm(ctx);
		} catch (error) {
			if (generation !== vmGeneration) return;
			throw error;
		}
	});

	nycode.on("session_shutdown", async (_event, ctx) => {
		vmGeneration++;
		const activeVm = vm;
		vm = undefined;
		vmStarting = undefined;
		if (!activeVm) {
			ctx.ui.setStatus("gondolin", undefined);
			return;
		}
		ctx.ui.setStatus("gondolin", ctx.ui.theme.fg("muted", "Gondolin: stopping"));
		try {
			await activeVm.close();
		} finally {
			ctx.ui.setStatus("gondolin", undefined);
		}
	});

	nycode.registerCommand("gondolin", {
		description: "Show Gondolin VM status",
		handler: async (_args, ctx) => {
			const activeVm = await ensureVm(ctx);
			ctx.ui.notify(
				[
					`Gondolin VM: ${activeVm.id}`,
					`Host workspace: ${localCwd}`,
					`Guest workspace: ${GUEST_WORKSPACE}`,
					`Shell: ${shellPath}`,
				].join("\n"),
				"info",
			);
		},
	});

	nycode.registerTool({
		...localRead,
		async execute(id, params, signal, onUpdate, ctx) {
			const activeVm = await ensureVm(ctx);
			const tool = createReadToolDefinition(GUEST_WORKSPACE, {
				operations: createGondolinReadOps(activeVm, localCwd),
			});
			return tool.execute(id, params, signal, onUpdate, toGuestContext(ctx));
		},
	});

	nycode.registerTool({
		...localWrite,
		async execute(id, params, signal, onUpdate, ctx) {
			const activeVm = await ensureVm(ctx);
			const tool = createWriteToolDefinition(GUEST_WORKSPACE, {
				operations: createGondolinWriteOps(activeVm, localCwd),
			});
			return tool.execute(id, params, signal, onUpdate, toGuestContext(ctx));
		},
	});

	nycode.registerTool({
		...localEdit,
		async execute(id, params, signal, onUpdate, ctx) {
			const activeVm = await ensureVm(ctx);
			const tool = createEditToolDefinition(GUEST_WORKSPACE, {
				operations: createGondolinEditOps(activeVm, localCwd),
			});
			return tool.execute(id, params, signal, onUpdate, toGuestContext(ctx));
		},
	});

	nycode.registerTool({
		...localBash,
		description: `${localBash.description} Runs inside the Gondolin VM; background execution (run_in_background) is not supported.`,
		parameters: gondolinBashSchema,
		async execute(id, params, signal, onUpdate, ctx) {
			if (
				Object.hasOwn(params, "run_in_background") &&
				(params as Record<string, unknown>).run_in_background === true
			) {
				throw new Error(
					"Background commands (run_in_background) are not supported in the Gondolin VM sandbox. Run the command in the foreground, with a timeout if it may not exit.",
				);
			}
			const activeVm = await ensureVm(ctx);
			const tool = createBashToolDefinition(GUEST_WORKSPACE, {
				operations: createGondolinBashOps(activeVm, localCwd, shellPath),
				exposeSessionEnvironment: false,
			});
			return tool.execute(
				id,
				{
					command: params.command,
					...(params.timeout === undefined ? {} : { timeout: params.timeout }),
				},
				signal,
				onUpdate,
				toGuestContext(ctx),
			);
		},
	});

	nycode.registerTool({
		...localLs,
		async execute(id, params, signal, onUpdate, ctx) {
			const activeVm = await ensureVm(ctx);
			const tool = createLsToolDefinition(GUEST_WORKSPACE, {
				operations: createGondolinLsOps(activeVm, localCwd),
			});
			return tool.execute(id, params, signal, onUpdate, toGuestContext(ctx));
		},
	});

	nycode.registerTool({
		...localFind,
		async execute(id, params, signal, onUpdate, ctx) {
			const activeVm = await ensureVm(ctx);
			const tool = createFindToolDefinition(GUEST_WORKSPACE, {
				operations: createGondolinFindOps(activeVm, localCwd, toGuestPath, signal),
			});
			return tool.execute(id, params, signal, onUpdate, toGuestContext(ctx));
		},
	});

	nycode.registerTool({
		...localGrep,
		async execute(_id, params, signal, _onUpdate, ctx) {
			const activeVm = await ensureVm(ctx);
			return executeGondolinGrep(activeVm, localCwd, toGuestPath, params, signal);
		},
	});

	nycode.on("user_bash", async (_event, ctx) => {
		const activeVm = await ensureVm(ctx);
		return { operations: createGondolinBashOps(activeVm, localCwd, shellPath) };
	});

	nycode.on("before_agent_start", async (event, ctx) => {
		await ensureVm(ctx);
		const localLine = `Current working directory: ${localCwd}`;
		const guestLine = `Current working directory: ${GUEST_WORKSPACE} (Gondolin VM; host workspace mounted from ${localCwd})`;
		const systemPrompt = event.systemPrompt.includes(localLine)
			? event.systemPrompt.replace(localLine, guestLine)
			: `${event.systemPrompt}\n\n${guestLine}`;
		return { systemPrompt };
	});
}
