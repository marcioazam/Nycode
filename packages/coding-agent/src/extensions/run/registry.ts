/**
 * Run section registry (local patch): one list for the shells the `run` tool starts, the ones detected from the
 * bash tool (nohup / trailing `&`) and the background subagents (read from subagent/fleet/background.ts, never copied:
 * the state stays there). Pure bookkeeping, no UI and no process control. In memory only: a new session keeps only
 * the live shells.
 */
import { allBackgroundRuns, type BackgroundRun, backgroundRun } from "../subagent/fleet/background.ts";
import { fleetSourceForUi } from "../subagent/fleet/source.ts";
import type { RunRecord as FleetRecord } from "../subagent/fleet/types.ts";

type RunKind = "shell" | "agent";
/** Stored states; `new-output` and `silent` are derived from them by `displayState`. */
type BaseState = "running" | "done" | "failed" | "stopped";
export type RunState = BaseState | "new-output" | "silent";

export const MAX_LIVE = 8;
/** Finish notices held for a conversation that is not live; the oldest is dropped past this. */
const MAX_HELD = 32;
export const TAIL_LINES = 1000;
export const MAX_TAIL_BYTES = 256 * 1024;
/** Finished runs stay listed this long (or until `x`). */
const KEEP_MS = 30 * 60_000;
/** A running run with no output for this long reads as silent. */
const SILENT_MS = 5 * 60_000;

/**
 * Return the last `maxBytes` UTF-8 bytes of `text` without splitting multi-byte codepoints
 * and detaching V8 `SlicedString` references from larger parent buffers.
 */
export function utf8Tail(text: string, maxBytes: number): { text: string; bytes: number } {
	if (!text || maxBytes <= 0) return { text: "", bytes: 0 };
	const raw = Buffer.from(text, "utf8");
	if (raw.length <= maxBytes) {
		return { text: raw.toString("utf8"), bytes: raw.length };
	}
	let start = raw.length - maxBytes;
	while (start < raw.length && ((raw[start] ?? 0) & 0xc0) === 0x80) {
		start += 1;
	}
	const tail = raw.subarray(start);
	return { text: tail.toString("utf8"), bytes: tail.length };
}

export interface RunRecord {
	id: string;
	kind: RunKind;
	name: string;
	command: string;
	cwd: string;
	pid?: number;
	pgid?: number;
	startedAt: number;
	endedAt?: number;
	/** Unknown for detected shells (the exit of a process that is not our child is not observable). */
	exitCode?: number;
	signal?: string;
	state: BaseState;
	/** The agent waits for it: a finish message starts a turn (shells), a mark only (agents). */
	awaited: boolean;
	logPath?: string;
	/**
	 * Session id of the conversation that started last when the record was added; its finish notice goes to that
	 * conversation or a fork of it (`RunRegistry.reaches`).
	 */
	origin?: string;
	/** Last TAIL_LINES lines, complete lines only (bounded by MAX_TAIL_BYTES UTF-8). */
	tail: string[];
	/** Aggregate UTF-8 byte size of `tail`. */
	tailBytes?: number;
	/** Monotonic count of complete lines pushed since start (for incremental `tail` cursors). */
	totalLines?: number;
	/** Subagent cost in dollars when known. */
	cost?: number;
	turns?: number;
	/** Agent cut at its maxTurns limit: state `done`, output incomplete. */
	capped?: true;
	/** Found in a bash command, not started by the tool: it is not our child and has no process group of its own. */
	detected?: boolean;
	/** `r` can restart it with `bash -lc command`. */
	repeatable?: boolean;
	outputSeq: number;
	seenSeq: number;
	lastOutputAt: number;
	stopRequested?: boolean;
	/** Optional reason when stopped automatically (e.g. log size cap exceeded). */
	stopReason?: string;
	/** `wait` calls in flight: they deliver the result, so the finish message is skipped. */
	waiters: number;
	/** Internal: byte offset read from the log, partial last line, utf-8 decoder. */
	offset?: number;
	partial?: string;
	decoder?: { write(b: Buffer): string; end(): string };
}

/** A finish of `r` sends a `run-finished` message: awaited, no `wait` in flight (it reads the result), not stopped. */
export const notifiesOnFinish = (r: RunRecord): boolean => r.awaited && r.waiters === 0 && !r.stopRequested;

type Listener = () => void;

export class RunRegistry {
	now: () => number = Date.now;
	private readonly shells = new Map<string, RunRecord>();
	/** Only for background runs that have no fleet record (no fleet dir): the first time they were observed. */
	private readonly agentSeen = new Map<string, { startedAt: number; endedAt?: number }>();
	private fleetCache: { at: number; rows: FleetRecord[] } | undefined;
	private readonly dismissed = new Set<string>();
	private readonly awaitedAgents = new Set<string>();
	private readonly changeListeners = new Set<Listener>();
	private readonly finishListeners = new Set<(r: RunRecord) => void>();
	private seq = 0;
	/** Session id of the conversation that started last (`enterSession`): the parent of a fork. */
	private session: string | undefined;
	/** Fork child session id to the session it was forked from and when (registry clock). */
	private readonly parents = new Map<string, { from: string; at: number }>();
	/**
	 * Live conversations, from their `session_start` to their `session_shutdown`: session id to what delivers a finish
	 * notice there. A process can serve several at once (ACP sessions).
	 */
	private readonly live = new Map<string, (r: RunRecord) => void>();
	/**
	 * Two conversations were live at the same time (ACP sessions, an SDK host). From then on `origin` names the session
	 * that started last, not always the caller's (this registry and the bash background seam are process-wide), so every
	 * live conversation gets every notice and none is held, as before origins.
	 */
	private shared = false;
	/** Finished runs whose notice waits for their conversation to be live again. */
	private readonly held: RunRecord[] = [];

	onChange(fn: Listener): () => void {
		this.changeListeners.add(fn);
		return () => void this.changeListeners.delete(fn);
	}

	onFinish(fn: (r: RunRecord) => void): () => void {
		this.finishListeners.add(fn);
		return () => void this.finishListeners.delete(fn);
	}

	emit(): void {
		for (const fn of [...this.changeListeners]) fn();
	}

	newId(): string {
		this.seq += 1;
		return `r${(this.now() % 1_000_000).toString(36)}${this.seq}`;
	}

	liveShells(): RunRecord[] {
		return [...this.shells.values()].filter((r) => r.state === "running");
	}

	/** Adds a shell; throws a clear error at the live limit. */
	add(init: Pick<RunRecord, "name" | "command" | "cwd"> & Partial<RunRecord>): RunRecord {
		if (this.liveShells().length >= MAX_LIVE) {
			throw new Error(
				`limite de ${MAX_LIVE} runs vivos atingido: pare um (run stop) ou espere um terminar antes de iniciar outro`,
			);
		}
		const now = this.now();
		const rec: RunRecord = {
			kind: "shell",
			state: "running",
			awaited: false,
			tail: [],
			tailBytes: 0,
			totalLines: 0,
			outputSeq: 0,
			seenSeq: 0,
			waiters: 0,
			startedAt: now,
			lastOutputAt: now,
			...(this.session !== undefined ? { origin: this.session } : {}),
			...init,
			id: init.id ?? this.newId(),
		};
		this.shells.set(rec.id, rec);
		this.emit();
		return rec;
	}

	private appendTailLines(rec: RunRecord, lines: string[]): void {
		if (lines.length === 0) return;
		let tailBytes = rec.tailBytes ?? rec.tail.reduce((sum, l) => sum + Buffer.byteLength(l, "utf8"), 0);
		let totalLines = rec.totalLines ?? rec.tail.length;
		for (const rawLine of lines) {
			const bounded =
				Buffer.byteLength(rawLine, "utf8") > MAX_TAIL_BYTES
					? utf8Tail(rawLine, MAX_TAIL_BYTES)
					: { text: Buffer.from(rawLine, "utf8").toString("utf8"), bytes: Buffer.byteLength(rawLine, "utf8") };
			rec.tail.push(bounded.text);
			tailBytes += bounded.bytes;
			totalLines += 1;
		}
		while (rec.tail.length > TAIL_LINES || (rec.tail.length > 1 && tailBytes > MAX_TAIL_BYTES)) {
			const dropped = rec.tail.shift();
			if (dropped !== undefined) {
				tailBytes -= Buffer.byteLength(dropped, "utf8");
			}
		}
		rec.tailBytes = Math.max(0, tailBytes);
		rec.totalLines = totalLines;
	}

	/** Appends decoded text: complete lines go to the ring buffer, the unfinished one waits for its newline. */
	push(rec: RunRecord, text: string): void {
		if (!text) return;
		const parts = ((rec.partial ?? "") + text).split("\n");
		rec.partial = parts.pop() ?? "";
		if (rec.partial.length > 8192) {
			parts.push(rec.partial);
			rec.partial = "";
		}
		this.appendTailLines(rec, parts);
		rec.outputSeq += 1;
		rec.lastOutputAt = this.now();
		this.emit();
	}

	/** Flushes the unfinished line (the process ended without a newline). */
	flush(rec: RunRecord): void {
		if (rec.partial) {
			const last = rec.partial;
			rec.partial = "";
			this.appendTailLines(rec, [last]);
		}
	}

	finish(rec: RunRecord, result: { exitCode?: number; signal?: string }): void {
		if (rec.state !== "running") return;
		this.flush(rec);
		rec.endedAt = this.now();
		if (result.exitCode !== undefined) rec.exitCode = result.exitCode;
		if (result.signal !== undefined) rec.signal = result.signal;
		if (rec.stopRequested) rec.state = "stopped";
		else if (result.exitCode === undefined && !result.signal) rec.state = "done";
		else rec.state = result.exitCode === 0 ? "done" : "failed";
		this.emit();
		for (const fn of [...this.finishListeners]) fn(rec);
		this.route(rec);
	}

	/** Every run, live first (by start) then finished (by end); agents come from background.ts; finished ones past KEEP_MS go. */
	snapshot(): RunRecord[] {
		const now = this.now();
		for (const [id, r] of this.shells)
			if (r.endedAt !== undefined && now - r.endedAt > KEEP_MS) this.shells.delete(id);
		const all = [...this.shells.values(), ...this.agents(now)];
		const live = all.filter((r) => r.state === "running").sort((a, b) => a.startedAt - b.startedAt);
		const done = all.filter((r) => r.state !== "running").sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0));
		return [...live, ...done];
	}

	get(id: string): RunRecord | undefined {
		return this.shells.get(id) ?? this.agents(this.now()).find((r) => r.id === id);
	}

	/** The fleet changed on disk: the next read goes to the files (the section calls this from the source's onChange). */
	fleetChanged(): void {
		this.fleetCache = undefined;
	}

	/** Depth-1 lanes of the fleet (fg and bg, the single source of agent state), read at most once a second between changes. */
	private fleetLanes(now: number): FleetRecord[] {
		if (this.fleetCache && now - this.fleetCache.at < 1000) return this.fleetCache.rows;
		let rows: FleetRecord[] = [];
		try {
			rows = fleetSourceForUi()
				.list()
				.filter((r) => r.depth === 1);
		} catch {
			// the fleet source exists only after session_start at depth 0
		}
		this.fleetCache = { at: now, rows };
		return rows;
	}

	private agents(now: number): RunRecord[] {
		const out: RunRecord[] = [];
		const lanes = this.fleetLanes(now);
		const inFleet = new Set(lanes.map((r) => r.id));
		for (const f of lanes) {
			if (this.dismissed.has(f.id)) continue;
			if (f.state !== "running" && now - (f.endedAt ?? f.updatedAt) > KEEP_MS) continue;
			out.push(agentRecord(f, backgroundRun(f.id), this.awaitedAgents.has(f.id)));
		}
		// No fleet record (no fleet dir): the registry's own run, timed from when it was first seen.
		for (const b of allBackgroundRuns()) {
			if (inFleet.has(b.id) || this.dismissed.has(b.id)) continue;
			const seen = this.agentSeen.get(b.id) ?? { startedAt: now };
			this.agentSeen.set(b.id, seen);
			const live = b.state === "running" || b.live === true;
			if (!live && seen.endedAt === undefined) seen.endedAt = now;
			if (seen.endedAt !== undefined && now - seen.endedAt > KEEP_MS) continue;
			out.push(agentRecordFromRegistry(b, seen, this.awaitedAgents.has(b.id)));
		}
		return out;
	}

	/** `x`: drops finished runs (agent ones are only hidden; background.ts keeps them for resume). */
	clearFinished(): number {
		let n = 0;
		for (const [id, r] of this.shells) {
			if (r.state === "running") continue;
			this.shells.delete(id);
			n++;
		}
		for (const r of this.agents(this.now())) {
			if (r.state === "running") continue;
			this.dismissed.add(r.id);
			n++;
		}
		if (n > 0) this.emit();
		return n;
	}

	setAwaited(rec: RunRecord, value: boolean): void {
		if (rec.kind === "agent") value ? this.awaitedAgents.add(rec.id) : this.awaitedAgents.delete(rec.id);
		else rec.awaited = value;
		this.emit();
	}

	/**
	 * A conversation became live (its `session_start`): `deliver` gets each finish meant for it until the returned
	 * function runs (its `session_shutdown`). A fork remembers the conversation it came from, and when, so the runs its
	 * parent started before the fork still reach it.
	 */
	enterSession(id: string, forked: boolean, deliver: (r: RunRecord) => void): () => void {
		if (forked && this.session !== undefined && this.session !== id)
			this.parents.set(id, { from: this.session, at: this.now() });
		this.session = id;
		this.live.set(id, deliver);
		if (this.live.size > 1) this.shared = true;
		return () => void this.live.delete(id);
	}

	/**
	 * True when the finish of `r` goes live to conversation `id`: the run's own conversation, or a fork of it (directly
	 * or through other forks) made after the run started. A run without origin (added before any conversation started)
	 * reaches every one.
	 */
	reaches(r: RunRecord, id: string): boolean {
		if (r.origin === undefined) return true;
		let at = id;
		// The fork out of the run's conversation decides: a fork shares only what happened there before it.
		let forkedAt = Number.POSITIVE_INFINITY;
		for (let i = 0; i <= this.parents.size; i++) {
			if (at === r.origin) return r.startedAt <= forkedAt;
			const link = this.parents.get(at);
			if (link === undefined) return false;
			at = link.from;
			forkedAt = link.at;
		}
		return false;
	}

	/**
	 * Sends a finish to each live conversation it reaches (to every one once `shared`). One whose own conversation is
	 * not live (another one is active, or a switch is under way) is held for it when it sends a message.
	 */
	private route(r: RunRecord): void {
		for (const [id, deliver] of [...this.live]) if (this.shared || this.reaches(r, id)) deliver(r);
		if (this.shared || r.origin === undefined || this.live.has(r.origin) || !notifiesOnFinish(r)) return;
		this.held.push(r);
		if (this.held.length > MAX_HELD) this.held.shift();
	}

	/** Removes and returns, oldest first, the held finishes of conversation `id`. */
	takeHeld(id: string): RunRecord[] {
		const mine = this.held.filter((r) => r.origin === id);
		for (const r of mine) this.held.splice(this.held.indexOf(r), 1);
		return mine;
	}

	/**
	 * New session (/new, /resume, fork): finished shells and every agent row go; held notices stay. Live shells stay, as
	 * Claude Code keeps background tasks running and listed after /clear: the Run section shows them, task_stop finds
	 * them and they count toward MAX_LIVE; their finish is routed to the conversation that started them (route). A
	 * shell with a process that is already stopping goes too (monitor stops its watches on the switch): stopRun's
	 * staged signals end it without the record. One without a process (an MCP call) stays: a stop request reaches
	 * nothing, so it is still live.
	 */
	resetSession(): void {
		for (const [id, r] of this.shells)
			if (r.state !== "running" || (r.stopRequested && r.pid !== undefined)) this.shells.delete(id);
		for (const b of allBackgroundRuns()) this.dismissed.add(b.id);
		for (const f of this.fleetLanes(this.now())) this.dismissed.add(f.id);
		this.awaitedAgents.clear();
		this.emit();
	}

	/** Resolves immediately on run completion via event listeners, or with the current run at timeout/abort. */
	waitFor(id: string, timeoutMs: number, signal?: AbortSignal): Promise<RunRecord | undefined> {
		const rec = this.get(id);
		if (!rec) return Promise.resolve(undefined);
		if (rec.state !== "running" || signal?.aborted || timeoutMs <= 0) {
			return Promise.resolve(rec);
		}
		if (rec.kind === "shell") rec.waiters += 1;
		return new Promise((resolve) => {
			let settled = false;
			let timer: ReturnType<typeof setTimeout> | undefined;
			// Agent runs live in the fleet store and never call finish(): poll them at a low rate.
			let agentPoll: ReturnType<typeof setInterval> | undefined;
			const finishLater = (): void => {
				queueMicrotask(done);
			};
			const offFinish = this.onFinish((finished) => {
				if (finished.id === id) finishLater();
			});
			const offChange = this.onChange(() => {
				const cur = this.get(id);
				if (!cur || cur.state !== "running") finishLater();
			});
			const done = (): void => {
				if (settled) return;
				settled = true;
				if (timer !== undefined) clearTimeout(timer);
				if (agentPoll) clearInterval(agentPoll);
				offFinish();
				offChange();
				signal?.removeEventListener("abort", done);
				if (rec.kind === "shell") rec.waiters = Math.max(0, rec.waiters - 1);
				resolve(this.get(id));
			};
			if (rec.kind === "agent") {
				agentPoll = setInterval(() => {
					this.fleetChanged();
					const cur = this.get(id);
					if (!cur || cur.state !== "running") done();
				}, 500);
			}
			// Ref'd on purpose: the run's process is detached and unref'd, so in -p nothing else holds the event loop while
			// the agent waits here, and Node would exit with the wait pending (BUG-AH). done() clears it when the run
			// ends, the agent aborts or the timeout fires.
			timer = setTimeout(done, timeoutMs);
			signal?.addEventListener("abort", done, { once: true });
		});
	}
}

/** Display state: running splits into new output (unread) and silent (no output for SILENT_MS). */
export function displayState(r: RunRecord, now: number): RunState {
	if (r.state !== "running" || r.kind === "agent") return r.state; // agents expose no output stream
	if (r.outputSeq > r.seenSeq) return "new-output";
	return now - r.lastOutputAt > SILENT_MS ? "silent" : "running";
}

const lastLines = (text: string | undefined): string[] => (text ? text.split("\n").slice(-TAIL_LINES) : []);

function agentRecordFromRegistry(
	b: BackgroundRun,
	seen: { startedAt: number; endedAt?: number },
	awaited: boolean,
): RunRecord {
	const live = b.state === "running" || b.live === true;
	const state: BaseState =
		live && b.state === "running"
			? "running"
			: b.state === "cancelled"
				? "stopped"
				: b.state === "failed"
					? "failed"
					: b.state === "done"
						? "done"
						: "running";
	const task = b.task.split("\n")[0] ?? "";
	return {
		id: b.id,
		kind: "agent",
		name: `${b.agent} · ${task}`,
		command: task,
		cwd: b.spawn.cwd,
		startedAt: seen.startedAt,
		...(seen.endedAt !== undefined ? { endedAt: seen.endedAt } : {}),
		...(b.exitCode !== undefined ? { exitCode: b.exitCode } : {}),
		state,
		awaited,
		tail: lastLines(b.output ?? b.stderr),
		...(b.turns !== undefined ? { turns: b.turns } : {}),
		outputSeq: 0,
		seenSeq: 0,
		lastOutputAt: seen.startedAt,
		waiters: 0,
	};
}

/** A fleet lane (start, end, state, turns, cost: the lane's own record) joined with the registry run that has the tail and the cwd. */
function agentRecord(f: FleetRecord, b: BackgroundRun | undefined, awaited: boolean): RunRecord {
	const task = f.task.split("\n")[0] ?? "";
	const state: BaseState = f.state === "cancelled" ? "stopped" : f.state;
	return {
		id: f.id,
		kind: "agent",
		name: `${f.agent} · ${task}`,
		command: task,
		cwd: b?.spawn.cwd ?? "",
		startedAt: f.startedAt,
		...(f.endedAt !== undefined ? { endedAt: f.endedAt } : {}),
		...(f.exitCode !== undefined ? { exitCode: f.exitCode } : {}),
		state,
		awaited,
		tail: lastLines(b?.output ?? b?.stderr ?? f.activity),
		...(f.turns !== undefined ? { turns: f.turns } : {}),
		...(f.cost !== undefined ? { cost: f.cost } : {}),
		...(f.partial ? { capped: true as const } : {}),
		outputSeq: 0,
		seenSeq: 0,
		lastOutputAt: f.startedAt,
		waiters: 0,
	};
}

let shared: RunRegistry | undefined;
const KEY = Symbol.for("nycode.run.registry");
/** One registry per process: /reload evaluates the modules again, the live shells must stay listed. */
export function sharedRegistry(): RunRegistry {
	const g = globalThis as unknown as Record<symbol, RunRegistry | undefined>;
	shared = g[KEY] ??= new RunRegistry();
	return shared;
}
