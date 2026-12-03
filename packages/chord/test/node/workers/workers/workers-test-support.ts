// Tests of the workers component (slice 10 §3, §4): starts on demand (the link made at the fork, `started` on
// `connect`, the start timer covering only the start), failures that stay (a crash, a `fatal`, a failed start: no fork
// for a new hold, holders `failed { waiting }`) until `retry` or a rollout, a running worker's lost link recovered from
// once a minute, idle stops and `busy`, `stop` and its suspension, the per-address queue, `close`, the rollout step,
// stale lock files cleared, nothing kept of 1,000 addresses, and the worker base (an edit after its build runs in no
// worker; forks without source maps; a start waits for the build; a broken entry fails every start; close keeps the
// files until its workers exited), a worker's exit published only after its link's work ended, and its incarnation in
// the state before its first call is handled.
//
// Worker servers, plugins and the lock module path shared by the worker tests of this directory.

import { fileURLToPath } from "node:url";
import { arr, local, method, obj, str } from "../../../../src/contracts/index.ts";
import { isChordError } from "../../../../src/data/index.ts";
import { defineState } from "../../../../src/documents/index.ts";
import { defineFacet } from "../../../../src/host/index.ts";
import type { RolloutHost } from "../../../../src/node/plugins/index.ts";
import { Reports } from "../../fixtures/workers/control.ts";
import type { TestPrincipal } from "../support.ts";

/** A step's hosts as `[host, what]`. */
export function listed(hosts: readonly RolloutHost[]) {
	return hosts.map((entry) => [
		entry.host,
		entry.kind === "reloaded"
			? entry.report.plugins
			: entry.kind === "stopped"
				? "stopped"
				: (entry.error as Error).message,
	]);
}

/** The process lock module, for a process that takes a lock and is killed holding it. */
export const LOCK_MODULE = fileURLToPath(new URL("../../../../src/node/workers/coordination/lock.ts", import.meta.url));

/** The state entry of `id`. */
export const stateOf = (state: unknown, id: string) =>
	(state as Record<string, { status: string; pid?: number; incarnation?: string; error?: { message: string } }>)[
		`session|${id}`
	];

/** The server's journal of its workers' reports. */
export const Journal = local("test.journal", {
	version: 1,
	params: {},
	members: { lines: arr(str()), append: method(str()) },
});

const LINES = { schema: obj({ lines: arr(str()) }), version: 1, initial: () => ({ lines: [] }) } as const;

const Lines = defineState("lines", LINES);

const StoredLines = defineState("lines", { ...LINES, persist: true, checkpointWhen: () => false });

/**
 * A server facet serving `Reports` into `Journal` (persisted when `persist`): a report is `received` (with what
 * `seen` says of its call), waits for `before`, then appends its text in a transaction under its call's `ctx`;
 * `outcomes` gets how that ended.
 */
export function reporting(
	log: { readonly received: string[]; readonly outcomes: string[] },
	options: {
		readonly persist?: boolean;
		readonly before?: Promise<void>;
		readonly seen?: (incarnation: string) => string;
	} = {},
) {
	return defineFacet<TestPrincipal>((facet) => {
		facet.serve(Journal, (_, self) => {
			const lines = self.state(options.persist === true ? StoredLines : Lines);
			return {
				lines: self.derive([lines], ([value]) => value.lines),
				append: async (text, ctx) => {
					await lines.change((draft) => void draft.lines.push(text), ctx);
					return null;
				},
			};
		});
		facet.serve(Reports, (_params, _principal, self) => {
			const journal = self.get(Journal, {});
			return {
				variant: "main",
				members: {
					report: async (text, ctx) => {
						log.received.push(options.seen === undefined ? text : `${text} ${options.seen(ctx.incarnation)}`);
						await options.before;
						await journal.append(text, ctx).then(
							() => log.outcomes.push(`${text} committed`),
							(error: unknown) => log.outcomes.push(`${text} ${isChordError(error) ? error.code : "threw"}`),
						);
						return null;
					},
				},
			};
		});
	});
}

/** Whether process `pid` lives. */
export function alive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}
