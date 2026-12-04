/** Board, task queue (exclusive claims) and roster. Contract: types.ts. */
import * as fs from "node:fs";
import * as path from "node:path";
import { appendJsonl, readJsonl, readRecords } from "../fleet/store.ts";
import { teamDir } from "./store.ts";
import {
	BOARD_KINDS,
	type BoardEntry,
	type BoardKind,
	LEAD_ID,
	LIMITS,
	type Result,
	type RosterEntry,
	type Self,
	type TeamTask,
} from "./types.ts";

const NO_DIR = { ok: false, error: "team: no fleet directory" } as const;

// ---- board -------------------------------------------------------------------------

export function appendBoard(dir: string, self: Self, kind: BoardKind, text: string): Result<{ index: number }> {
	const td = teamDir(dir);
	if (!td) return NO_DIR;
	if (!BOARD_KINDS.includes(kind))
		return { ok: false, error: `team: board kind must be one of ${BOARD_KINDS.join(", ")}` };
	if (typeof text !== "string" || text.trim() === "") return { ok: false, error: "team: text is empty" };
	if (text.length > LIMITS.board)
		return { ok: false, error: `team: board text is ${text.length} chars, the limit is ${LIMITS.board}` };
	const file = path.join(td, "board.jsonl");
	appendJsonl(file, { t: Date.now(), by: self.id, agent: self.agent, kind, text } satisfies BoardEntry);
	return { ok: true, index: readJsonl<BoardEntry>(file, 0).items.length };
}

/** Entries after the first `since` ones; `next` is the cursor to pass back. */
export function readBoard(dir: string, since = 0): { entries: BoardEntry[]; next: number } {
	const td = teamDir(dir);
	const all = td ? readJsonl<BoardEntry>(path.join(td, "board.jsonl"), 0, 8 * 1024 * 1024).items : [];
	const from = Math.max(0, Math.floor(Number.isFinite(since) ? since : 0));
	return { entries: all.slice(from), next: all.length };
}

// ---- tasks -------------------------------------------------------------------------

const TASK_FILE = /^task-(\d+)\.json$/;
const readJson = <T>(file: string): T | undefined => {
	try {
		return JSON.parse(fs.readFileSync(file, "utf8")) as T;
	} catch {
		return undefined; // missing, or half-written: the next read sees it whole
	}
};

export function listTasks(dir: string): TeamTask[] {
	const td = teamDir(dir);
	if (!td) return [];
	const out: TeamTask[] = [];
	for (const name of fs.readdirSync(td)) {
		const m = TASK_FILE.exec(name);
		if (!m) continue;
		const task = readJson<TeamTask>(path.join(td, name));
		if (!task) continue;
		const claim = readJson<{ by: string; agent: string }>(path.join(td, `claim-${m[1]}.json`));
		const done = readJson<{ by: string; note: string }>(path.join(td, `done-${m[1]}.json`));
		out.push({ ...task, claimedBy: claim?.by, claimedAgent: claim?.agent, done });
	}
	return out.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
}

const exclusive = (file: string, data: unknown): boolean => {
	try {
		fs.writeFileSync(file, JSON.stringify(data), { flag: "wx", mode: 0o600 });
		return true;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
		throw error;
	}
};

/** Canonical POSIX-style owned path for consistent overlap detection across `./`, trailing `/`, `..`, and `\`. */
export function normalizeOwnedPath(raw: string): string {
	const trimmed = raw.trim().replaceAll("\\", "/");
	if (!trimmed) return "";
	let norm = path.posix.normalize(trimmed);
	if (norm.startsWith("./") && norm.length > 2) norm = norm.slice(2);
	if (norm.length > 1 && norm.endsWith("/")) norm = norm.slice(0, -1);
	return norm;
}

/** The id is the first free task-N.json, taken with O_EXCL, so concurrent adders never share one. */
export function addTask(
	dir: string,
	self: Self,
	title: string,
	files: string[] = [],
	blockedBy?: string[],
): Result<{ id: string }> {
	const td = teamDir(dir);
	if (!td) return NO_DIR;
	if (typeof title !== "string" || title.trim() === "") return { ok: false, error: "team: title is empty" };
	const clean = [
		...new Set(
			(Array.isArray(files) ? files : [])
				.filter((f): f is string => typeof f === "string")
				.map(normalizeOwnedPath)
				.filter((f) => f !== ""),
		),
	].slice(0, 50);

	const existing = listTasks(dir);
	let cleanBlockedBy: string[] | undefined;
	if (Array.isArray(blockedBy) && blockedBy.length > 0) {
		const existingIds = new Set(existing.map((t) => t.id));
		const seen = new Set<string>();
		const validated: string[] = [];
		for (const rawId of blockedBy) {
			if (typeof rawId !== "string" || !numberOf(rawId)) {
				return { ok: false, error: `team: bad blockedBy task id ${String(rawId)}` };
			}
			if (!existingIds.has(rawId)) {
				return { ok: false, error: `team: unknown blockedBy task ${rawId}` };
			}
			if (!seen.has(rawId)) {
				seen.add(rawId);
				validated.push(rawId);
			}
		}
		cleanBlockedBy = validated;
	}

	for (let n = existing.length + 1; n < 10_000; n++) {
		if (
			exclusive(path.join(td, `task-${n}.json`), {
				id: `t${n}`,
				title: title.slice(0, 200),
				files: clean,
				...(cleanBlockedBy ? { blockedBy: cleanBlockedBy } : {}),
				by: self.id,
				t: Date.now(),
			})
		)
			return { ok: true, id: `t${n}` };
	}
	return { ok: false, error: "team: too many tasks" };
}

const overlaps = (rawA: string, rawB: string): boolean => {
	const a = normalizeOwnedPath(rawA);
	const b = normalizeOwnedPath(rawB);
	if (!a || !b) return false;
	if (a === b) return true;
	if (a === "." && !b.startsWith("/") && !b.startsWith("..")) return true;
	if (b === "." && !a.startsWith("/") && !a.startsWith("..")) return true;
	if (a === "/" && b.startsWith("/")) return true;
	if (b === "/" && a.startsWith("/")) return true;
	return a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
};
const open = (t: TeamTask): boolean => t.claimedBy !== undefined && !t.done;
const numberOf = (id: unknown): string | undefined =>
	typeof id === "string" && /^t[1-9]\d*$/.test(id) ? id.slice(1) : undefined;

const LOCK_SLEEP = new Int32Array(new SharedArrayBuffer(4));
const LOCK_WAIT_MS = 2_000;
const LOCK_STALE_MS = 5_000;

function isPidAlive(pid: number): boolean {
	if (!Number.isInteger(pid) || pid <= 0) return false;
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

interface ClaimLock {
	acquired: boolean;
	reentrant: boolean;
	release: () => void;
}

function acquireClaimLock(td: string): ClaimLock {
	const lockPath = path.join(td, "claim.lock");
	const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
	const deadline = Date.now() + LOCK_WAIT_MS;
	for (;;) {
		if (exclusive(lockPath, { pid: process.pid, token, t: Date.now() })) {
			return {
				acquired: true,
				reentrant: false,
				release: () => {
					if (readJson<{ token?: string }>(lockPath)?.token === token) {
						fs.rmSync(lockPath, { force: true });
					}
				},
			};
		}
		const holder = readJson<{ pid?: number; t?: number }>(lockPath);
		if (holder?.pid === process.pid) {
			return { acquired: false, reentrant: true, release: () => {} };
		}
		let stale = false;
		if (typeof holder?.pid === "number" && !isPidAlive(holder.pid)) {
			stale = true;
		} else {
			try {
				if (Date.now() - fs.statSync(lockPath).mtimeMs > LOCK_STALE_MS) stale = true;
			} catch {
				// Lock disappeared concurrently; retry immediately.
				continue;
			}
		}
		if (stale) {
			fs.rmSync(lockPath, { force: true });
			continue;
		}
		if (Date.now() >= deadline) {
			return { acquired: false, reentrant: false, release: () => {} };
		}
		Atomics.wait(LOCK_SLEEP, 0, 0, 5);
	}
}

/** One winner per task (O_EXCL), one open claim per agent, and a claim is refused while another open claim reserves the same files. */
export function claimTask(dir: string, self: Self, id: string): Result<{ task: TeamTask }> {
	const td = teamDir(dir);
	const n = numberOf(id);
	if (!td || !n) return { ok: false, error: `team: bad task id ${String(id)}` };
	const lock = acquireClaimLock(td);
	if (!lock.acquired && !lock.reentrant) return { ok: false, error: "team: claim lock busy; retry" };
	try {
		const tasks = listTasks(dir);
		const task = tasks.find((t) => t.id === id);
		if (!task) return { ok: false, error: `team: no task ${id}` };
		const mine = tasks.find((t) => open(t) && t.claimedBy === self.id);
		if (mine) return { ok: false, error: `team: you already hold ${mine.id}; finish it with tasks done first` };
		if (task.claimedBy)
			return { ok: false, error: `team: ${id} is already claimed by ${task.claimedAgent} (${task.claimedBy})` };
		if (task.blockedBy && task.blockedBy.length > 0) {
			const byId = new Map(tasks.map((t) => [t.id, t]));
			const unfinished = task.blockedBy.filter((dep) => !byId.get(dep)?.done);
			if (unfinished.length > 0) {
				return { ok: false, error: `team: ${id} is blocked by unfinished tasks: ${unfinished.join(", ")}` };
			}
		}
		const pre = fileConflict(td, tasks, task);
		if (pre) return pre;
		const claim = path.join(td, `claim-${n}.json`);
		if (!exclusive(claim, { by: self.id, agent: self.agent, t: Date.now() }))
			return { ok: false, error: `team: ${id} was just claimed by another agent` };
		// Re-read after writing and reject on ANY conflicting open claim regardless of task number,
		// so an overlapping claim that finished before our write can never coexist with ours.
		const postTasks = listTasks(dir);
		const otherMine = postTasks.find((t) => open(t) && t.claimedBy === self.id && t.id !== task.id);
		if (otherMine) {
			fs.rmSync(claim, { force: true });
			return { ok: false, error: `team: you already hold ${otherMine.id}; finish it with tasks done first` };
		}
		const post = fileConflict(td, postTasks, task);
		if (post) {
			fs.rmSync(claim, { force: true });
			return post;
		}
		return { ok: true, task: { ...task, claimedBy: self.id, claimedAgent: self.agent } };
	} finally {
		lock.release();
	}
}

function fileConflict(td: string, tasks: TeamTask[], task: TeamTask): { ok: false; error: string } | undefined {
	for (const other of tasks) {
		if (other.id === task.id || other.done) continue;
		const otherNum = numberOf(other.id);
		const hasOpenClaim =
			other.claimedBy !== undefined ||
			(otherNum !== undefined && fs.existsSync(path.join(td, `claim-${otherNum}.json`)));
		if (!hasOpenClaim) continue;
		const hit = task.files.find((f) => other.files.some((g) => overlaps(f, g)));
		if (hit) {
			const holder = other.claimedBy ? ` (${other.claimedAgent}, ${other.claimedBy})` : "";
			return {
				ok: false,
				error: `team: file conflict on ${hit}: reserved by ${other.id}${holder}`,
			};
		}
	}
	return undefined;
}

export function doneTask(dir: string, self: Self, id: string, note: string): Result<{ id: string }> {
	const td = teamDir(dir);
	const n = numberOf(id);
	if (!td || !n) return { ok: false, error: `team: bad task id ${String(id)}` };
	const task = listTasks(dir).find((t) => t.id === id);
	if (!task) return { ok: false, error: `team: no task ${id}` };
	if (task.claimedBy !== self.id)
		return {
			ok: false,
			error: `team: only the claimer can finish ${id}${task.claimedBy ? ` (held by ${task.claimedBy})` : " (not claimed)"}`,
		};
	if (!exclusive(path.join(td, `done-${n}.json`), { by: self.id, note: String(note ?? "").slice(0, LIMITS.board) }))
		return { ok: false, error: `team: ${id} is already done` };
	return { ok: true, id };
}

/**
 * Release an unfinished task claim so another agent can take it (and freeing its reserved files).
 * Allowed for the current claimer, for `lead`, or when the claiming run is no longer `running`.
 */
export function releaseTask(dir: string, self: Self, id: string): Result<{ id: string }> {
	const td = teamDir(dir);
	const n = numberOf(id);
	if (!td || !n) return { ok: false, error: `team: bad task id ${String(id)}` };
	const lock = acquireClaimLock(td);
	if (!lock.acquired && !lock.reentrant) return { ok: false, error: "team: claim lock busy; retry" };
	try {
		const task = listTasks(dir).find((t) => t.id === id);
		if (!task) return { ok: false, error: `team: no task ${id}` };
		if (task.done) return { ok: false, error: `team: ${id} is already done` };
		if (!task.claimedBy) return { ok: false, error: `team: ${id} is not claimed` };
		if (self.id !== task.claimedBy && self.id !== LEAD_ID) {
			const holder = readRecords(dir).find((r) => r.id === task.claimedBy);
			if (!holder || holder.state === "running") {
				return {
					ok: false,
					error: `team: only ${task.claimedBy} or lead can release ${id} while its holder is running`,
				};
			}
		}
		fs.rmSync(path.join(td, `claim-${n}.json`), { force: true });
		return { ok: true, id };
	} finally {
		lock.release();
	}
}

// ---- roster ------------------------------------------------------------------------

export function roster(dir: string): RosterEntry[] {
	const tasks = listTasks(dir);
	return readRecords(dir)
		.sort((a, b) => a.startedAt - b.startedAt)
		.map((r) => ({
			id: r.id,
			agent: r.agent,
			depth: r.depth,
			parent: r.parentId ?? "main",
			state: r.state,
			task: r.task.slice(0, 120),
			claimed: tasks.find((t) => open(t) && t.claimedBy === r.id)?.id,
		}));
}
