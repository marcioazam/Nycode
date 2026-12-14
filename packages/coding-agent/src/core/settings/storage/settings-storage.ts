import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import lockfile from "proper-lockfile";
import { CONFIG_DIR_NAME } from "../../../config.ts";
import { writeFileAtomicSync } from "../../../fs/atomic-write.ts";
import { resolvePath } from "../../../fs/paths.ts";

export type SettingsScope = "global" | "project";

export interface SettingsStorage {
	withLock(scope: SettingsScope, fn: (current: string | undefined) => string | undefined): void;
}

export interface SettingsError {
	scope: SettingsScope;
	path?: string;
	error: Error;
}

export function toSettingsError(scope: SettingsScope, error: unknown, path?: string): SettingsError {
	return {
		scope,
		...(path ? { path } : {}),
		error: error instanceof Error ? error : new Error(String(error)),
	};
}

/**
 * Mode of a newly created settings file. The global file can carry `env` values, hooks and tokens of extensions, so
 * it is owner-only; a project file is meant to be shared with the repository and keeps the default mode.
 */
const NEW_FILE_MODE: Record<SettingsScope, number> = { global: 0o600, project: 0o666 };
/** Mode of a directory created for a settings file: owner-only for the global one, like the file it holds. */
const NEW_DIR_MODE: Record<SettingsScope, number> = { global: 0o700, project: 0o777 };

/** A read-only call must not stall startup on a lock a killed process left (stale only after 10 s). */
const READ_LOCK_WAIT_MS = 200;
/** A write holds the lock across fdatasync, which takes tens of ms on a slow disk: queued writers outlast 200 ms. */
const WRITE_LOCK_WAIT_MS = 5_000;
const LOCK_RETRY_MS = 20;
const sleeper = new Int32Array(new SharedArrayBuffer(4));

/** Take the lock, retrying only on ELOCKED until the deadline; sleeps without spinning to stay synchronous. */
function acquireLockSync(path: string, waitMs: number): () => void {
	const deadline = Date.now() + waitMs;
	for (;;) {
		try {
			return lockfile.lockSync(path, { realpath: false });
		} catch (error) {
			if ((error as { code?: unknown } | null)?.code !== "ELOCKED" || Date.now() >= deadline) {
				throw error;
			}
			Atomics.wait(sleeper, 0, 0, LOCK_RETRY_MS);
		}
	}
}

export class FileSettingsStorage implements SettingsStorage {
	private globalSettingsPath: string;
	private projectSettingsPath: string;

	constructor(cwd: string, agentDir: string) {
		const resolvedCwd = resolvePath(cwd);
		const resolvedAgentDir = resolvePath(agentDir);
		this.globalSettingsPath = join(resolvedAgentDir, "settings.json");
		this.projectSettingsPath = join(resolvedCwd, CONFIG_DIR_NAME, "settings.json");
	}

	withLock(scope: SettingsScope, fn: (current: string | undefined) => string | undefined): void {
		const path = scope === "global" ? this.globalSettingsPath : this.projectSettingsPath;
		const dir = dirname(path);
		const mode = NEW_FILE_MODE[scope];

		let release: (() => void) | undefined;
		try {
			if (existsSync(dir)) {
				try {
					release = acquireLockSync(path, READ_LOCK_WAIT_MS);
				} catch (error) {
					// Another process holds the lock: a read-only call still reads, because writers replace the file by
					// rename and a lock-free read never sees half of it. A write waits for the lock instead.
					const code = (error as { code?: unknown } | null)?.code;
					if (code !== "ELOCKED") {
						throw error;
					}
					if (fn(existsSync(path) ? readFileSync(path, "utf-8") : undefined) === undefined) {
						return;
					}
					release = acquireLockSync(path, WRITE_LOCK_WAIT_MS);
				}
				const current = existsSync(path) ? readFileSync(path, "utf-8") : undefined;
				const next = fn(current);
				if (next !== undefined) {
					writeFileAtomicSync(path, next, mode);
				}
				return;
			}

			// Directory does not exist yet: avoid creating it for read-only calls.
			let next = fn(undefined);
			if (next === undefined) {
				return;
			}
			mkdirSync(dir, { recursive: true, mode: NEW_DIR_MODE[scope] });
			release = acquireLockSync(path, WRITE_LOCK_WAIT_MS);
			if (existsSync(path)) {
				next = fn(readFileSync(path, "utf-8"));
			}
			if (next !== undefined) {
				writeFileAtomicSync(path, next, mode);
			}
		} finally {
			if (release) {
				release();
			}
		}
	}
}

export class InMemorySettingsStorage implements SettingsStorage {
	private global: string | undefined;
	private project: string | undefined;

	withLock(scope: SettingsScope, fn: (current: string | undefined) => string | undefined): void {
		const current = scope === "global" ? this.global : this.project;
		const next = fn(current);
		if (next !== undefined) {
			if (scope === "global") {
				this.global = next;
			} else {
				this.project = next;
			}
		}
	}
}
