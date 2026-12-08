// Browser-only component fixture for SecretsSection sandbox switching and stale list races (S07R3-6).
import { createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import type { SecretInfoView } from "../../../plugins/envs/contract.ts";
import { SecretsSection } from "../../../plugins/envs/secrets/SecretsSection.tsx";
import { HostContext } from "../../../src/runtime/web/web.tsx";

type PendingList = {
	sandbox: string;
	resolve: (secrets: SecretInfoView[]) => void;
	reject: (error: Error) => void;
};

type PendingSet = {
	sandbox: string;
	name: string;
	value?: string;
	hosts: readonly string[];
	resolve: () => void;
	reject: (error: Error) => void;
};

type Harness = {
	lists: PendingList[];
	sets: PendingSet[];
	setSandbox: (next: string) => void;
	resolveList: (index: number, secrets: SecretInfoView[]) => void;
	rejectList: (index: number, message: string) => void;
	resolveSet: (index: number) => void;
	rejectSet: (index: number, message: string) => void;
};

const lists: PendingList[] = [];
const sets: PendingSet[] = [];

const ref = {
	state: {
		value: { kind: "live" as const },
		watch: async () => ({ value: { kind: "live" as const }, start: () => {}, stop: () => {} }),
	},
	release: () => {},
	list: ({ name }: { name: string }) =>
		new Promise<SecretInfoView[]>((resolve, reject) => {
			lists.push({ sandbox: name, resolve, reject });
		}),
	set: (input: { sandbox: string; name: string; value?: string; hosts: readonly string[] }) =>
		new Promise<void>((resolve, reject) => {
			sets.push({ ...input, resolve, reject });
		}),
	delete: async () => {},
};

const host = {
	hold: () => ref,
} as unknown as Parameters<typeof HostContext.Provider>[0]["value"];

let updateSandbox: ((next: string) => void) | undefined;

const harness: Harness = {
	lists,
	sets,
	setSandbox: (next) => updateSandbox?.(next),
	resolveList: (index, secrets) => {
		const call = lists[index];
		if (!call) throw new Error(`no list call at ${index}`);
		call.resolve(secrets);
	},
	rejectList: (index, message) => {
		const call = lists[index];
		if (!call) throw new Error(`no list call at ${index}`);
		call.reject(new Error(message));
	},
	resolveSet: (index) => {
		const call = sets[index];
		if (!call) throw new Error(`no set call at ${index}`);
		call.resolve();
	},
	rejectSet: (index, message) => {
		const call = sets[index];
		if (!call) throw new Error(`no set call at ${index}`);
		call.reject(new Error(message));
	},
};
(window as unknown as { secretsTest: Harness }).secretsTest = harness;

function App() {
	const [sandbox, setSandbox] = useState("box-a");
	updateSandbox = setSandbox;
	return createElement(
		HostContext.Provider,
		{ value: host },
		createElement(SecretsSection, {
			sandbox,
			onChanged: () => {},
		}),
	);
}

const element = document.createElement("div");
document.body.replaceChildren(element);
createRoot(element).render(createElement(App));
