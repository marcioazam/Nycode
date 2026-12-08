// Browser-only component fixture for useRestoredDrafts failure/retry/retention (s07-p2-visual-chat-draft-claim-loss).
import type { RefState } from "@nycode/chord";
import { createElement, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { useRestoredDrafts } from "../../../plugins/chat/web/hooks.ts";
import type { Draft } from "../../../plugins/drafts/contract.ts";
import { HostContext, setConnected } from "../../../src/runtime/web/web.tsx";

type WatchListener<T> = (call: { kind: "value"; value: T }) => Promise<void>;

class FakeWatchable<T> {
	value: T;
	readonly #listeners = new Set<WatchListener<T>>();

	constructor(initial: T) {
		this.value = initial;
	}

	async watch() {
		return {
			value: this.value,
			start: (listener: WatchListener<T>) => {
				this.#listeners.add(listener);
			},
			stop: () => {
				this.#listeners.clear();
			},
		};
	}

	set(next: T) {
		this.value = next;
		for (const listener of this.#listeners) void listener({ kind: "value", value: next });
	}
}

type PendingClaim = {
	ids: readonly number[];
	resolve: (result: { texts: string[] }) => void;
	reject: (error: Error) => void;
};

type Harness = {
	claims: PendingClaim[];
	restored: string[][];
	errors: string[];
	setDrafts: (next: Draft[]) => void;
	setStatus: (state: RefState) => void;
	setConnected: (connected: boolean) => void;
	resolveClaim: (index: number, texts: string[]) => void;
	rejectClaim: (index: number, message: string) => void;
};

const refState = new FakeWatchable<RefState>({ kind: "live" });
const draftsState = new FakeWatchable<Draft[]>([]);
const claims: PendingClaim[] = [];
const restored: string[][] = [];
const errors: string[] = [];

const ref = {
	state: refState,
	drafts: draftsState,
	release: () => {},
	claim: ({ ids }: { ids: readonly number[] }) =>
		new Promise<{ texts: string[] }>((resolve, reject) => {
			claims.push({ ids: [...ids], resolve, reject });
		}),
};

const host = {
	hold: () => ref,
} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];

setConnected(true);

const harness: Harness = {
	claims,
	restored,
	errors,
	setDrafts: (next) => draftsState.set(next),
	setStatus: (state) => refState.set(state),
	setConnected: (connected) => setConnected(connected),
	resolveClaim: (index, texts) => {
		const call = claims[index];
		if (!call) throw new Error(`no claim at ${index}`);
		call.resolve({ texts });
	},
	rejectClaim: (index, message) => {
		const call = claims[index];
		if (!call) throw new Error(`no claim at ${index}`);
		call.reject(new Error(message));
	},
};
(window as unknown as { draftClaimTest: Harness }).draftClaimTest = harness;

function Probe() {
	const restore = useCallback((texts: readonly string[]) => {
		if (texts.length) restored.push([...texts]);
	}, []);
	const onError = useCallback((error: unknown) => {
		errors.push(error instanceof Error ? error.message : String(error));
	}, []);
	useRestoredDrafts("s1", 1, true, restore, onError);
	return createElement("div", { id: "probe" }, "ready");
}

const root = document.createElement("div");
document.body.replaceChildren(root);
createRoot(root).render(createElement(HostContext.Provider, { value: host }, createElement(Probe)));
