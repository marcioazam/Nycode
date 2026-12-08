import { createModels } from "@nycode/ai";
import {
	type AnyTask,
	createRegistry,
	defineExtension,
	Harness,
	type HarnessOptions,
	type HarnessSettings,
	type Registry,
	type RegistryReader,
	type ReportInfo,
	type Storage,
	type TaskId,
} from "@nycode/durable";
import { pendingWait } from "../setup/pending.ts";
import { context, flush } from "./session-support.ts";

export type Deferred<T = void> = {
	readonly promise: Promise<T>;
	resolve(value: T): void;
	reject(error: unknown): void;
};

export function deferred<T = void>(): Deferred<T> {
	let resolve!: (value: T) => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<T>((done, fail) => {
		resolve = done;
		reject = fail;
	});
	return { promise, resolve, reject };
}

/** Reject with the signal's reason once it aborts; for handlers that block until cancelled. */
export function aborted(signal: AbortSignal): Promise<never> {
	return new Promise((_, reject) => {
		if (signal.aborted) reject(signal.reason);
		signal.addEventListener("abort", () => reject(signal.reason), { once: true });
	});
}

/**
 * Flushes macrotask turns until `check` holds; no bound of its own (a count of turns raced the machine's speed under
 * load: the case's timeout is the hang guard, and names this wait).
 */
export async function eventually(check: () => boolean | Promise<boolean>): Promise<void> {
	const done = pendingWait(() => "eventually");
	try {
		while (!(await check())) await flush();
	} finally {
		done();
	}
}

/** Whether `promise` has settled after pending work flushes. */
export async function settled(promise: Promise<unknown>): Promise<boolean> {
	let done = false;
	promise.then(
		() => {
			done = true;
		},
		() => {
			done = true;
		},
	);
	await flush();
	return done;
}

/**
 * Write a task record directly, seeding states only a crash leaves. `Transaction.setTask` is internal and its
 * parameter type is not public, so the single justified cast of the package lives here.
 */
export function writeTaskRecord(tx: unknown, record: unknown): void {
	(tx as { setTask(value: unknown): void }).setTask(record);
}

/** Live state of task `id` (the task exists: callers only read tasks they seeded). */
export async function taskState(harness: Harness, id: TaskId) {
	return (await harness.getTask(id, context))!.state;
}

/** Named one-shot gates a run waits on until the test opens them; `clear` resets them between tests. */
export function namedGates<Ending>(): {
	readonly gate: (name: string) => Deferred<Ending>;
	readonly open: (name: string, ending: Ending) => void;
	readonly clear: () => void;
} {
	const gates = new Map<string, Deferred<Ending>>();
	const gate = (name: string): Deferred<Ending> => {
		let found = gates.get(name);
		if (found === undefined) {
			found = deferred<Ending>();
			gates.set(name, found);
		}
		return found;
	};
	return {
		gate,
		open: (name, ending) => gate(name).resolve(ending),
		clear: () => gates.clear(),
	};
}

/** Open a Harness whose registry holds `tasks`; failures passed to `onReport` are collected, their infos in `infos`. */
export async function openTasks(
	storage: Storage,
	tasks: readonly AnyTask[],
	options: {
		readonly registry?: Registry;
		readonly now?: () => number;
		readonly settings?: HarnessSettings;
		readonly onWake?: HarnessOptions["onWake"];
		readonly setTimer?: HarnessOptions["setTimer"];
		readonly telemetry?: HarnessOptions["telemetry"];
	} = {},
): Promise<{
	readonly harness: Harness;
	readonly registry: Registry;
	readonly reports: unknown[];
	readonly infos: ReportInfo[];
}> {
	const registry = options.registry ?? createRegistry();
	if (tasks.length > 0) registry.install(defineExtension({ name: "tasks", tasks }));
	const reports: unknown[] = [];
	const infos: ReportInfo[] = [];
	const harness = await Harness.open(
		storage,
		{
			models: createModels(),
			registry,
			onReport: ({ error, ...info }) => {
				reports.push(error);
				infos.push(info);
			},
			...(options.now === undefined ? {} : { now: options.now }),
			...(options.settings === undefined ? {} : { settings: options.settings }),
			...(options.onWake === undefined ? {} : { onWake: options.onWake }),
			...(options.setTimer === undefined ? {} : { setTimer: options.setTimer }),
			...(options.telemetry === undefined ? {} : { telemetry: options.telemetry }),
		},
		context,
	);
	return { harness, registry, reports, infos };
}

/** Next state that completes a task with `result`. */
export function completed<R>(result: R) {
	return { status: "terminal", outcome: { status: "completed", result } } as const;
}

/** Next state that aborts a task. */
export function abortedWith(reason: string) {
	return { status: "terminal", outcome: { status: "aborted", reason } } as const;
}

/** Registry reader that counts live subscriptions. */
export function countingReader(registry: Registry): RegistryReader & { subscriptions(): number } {
	let count = 0;
	return {
		snapshot: () => registry.snapshot(),
		subscribe: (listener) => {
			count++;
			const unsubscribe = registry.subscribe(listener);
			let active = true;
			return () => {
				if (!active) return;
				active = false;
				count--;
				unsubscribe();
			};
		},
		subscriptions: () => count,
	};
}
