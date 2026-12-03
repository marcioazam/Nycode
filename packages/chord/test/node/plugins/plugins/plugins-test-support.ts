// Tests of the plugins component (slice 7c §4, §5, §7): per plugin at startup and reload (a failing build, evaluation,
// setup; unchanged plugins untouched; added and removed plugins; the closure rule through builds), `rollout` (order,
// stopping at a rejecting step, marks), installs through the component, the app's API and required roots (slice 12), GC
// over 200 reloads, and end to end a server and a worker loading plugin directories, an edit rolled out, a broken edit
// kept old on both hosts.
//
// Plugin sources and app helpers shared by the plugin tests of this directory.

import { BACKGROUND_CONTEXT as context } from "../../../../src/context/index.ts";
import { hostKind, int, local, method, remote, str } from "../../../../src/contracts/index.ts";
import type { ReloadReport } from "../../../../src/host/index.ts";
import { createPlugins, type Plugins, type RolloutHost } from "../../../../src/node/plugins/index.ts";
import { jsLiteral } from "../../js-literal.ts";
import { HOST_PACKAGES, kindsOf, settleFileEvents, writePlugin } from "../support.ts";

/** The fixtures' contracts, as the `contracts` fixture declares them. */
export const Worker = hostKind("test.worker");
export const Notes = remote("test.notes", {
	version: 1,
	params: {},
	hostAddress: () => Worker(),
	variants: { main: { state: { label: str(), count: int() }, methods: { add: method(undefined, int()) } } },
});
export const Index = local("test.index", { version: 1, params: {}, members: { label: str() } });
export const Item = local("test.item", { version: 1, params: {}, members: { label: str() } });

/** A plugin `dir` named `@test/<dir>` serving `Item` labelled `label` from its worker facet. */
export async function itemPlugin(root: string, dir: string, label: string): Promise<void> {
	await writePlugin(root, dir, `@test/${dir}`, { "worker.ts": itemSource(dir, label) });
}

/** The worker facet of `itemPlugin`'s plugin `dir`. */
export function itemSource(dir: string, label: string): string {
	return [
		'import { constant, defineFacet, local, str } from "@nycode/chord";',
		`const Item = local("test.${dir}", { version: 1, params: {}, members: { label: str() } });`,
		`export default defineFacet((host) => host.serve(Item, () => ({ label: constant(${jsLiteral(label)}) })));`,
	].join("\n");
}

/** The report of an in-process step's one host. */
export function reportOf(hosts: readonly RolloutHost[]): ReloadReport {
	const [entry] = hosts;
	if (entry === undefined || entry.kind !== "reloaded") throw new Error("no report");
	return entry.report;
}

/** The component over `root`, its reports collected. */
export async function component(root: string): Promise<{ plugins: Plugins; reported: unknown[] }> {
	await settleFileEvents();
	const reported: unknown[] = [];
	const plugins = createPlugins(
		{
			roots: [root],
			kinds: kindsOf(HOST_PACKAGES),
			onError: (e) => reported.push(e),
		},
		context,
	);
	await settleFileEvents();
	return { plugins, reported };
}

/** The failures of a report as plugin names. */
export const failedNames = (report: { readonly failed: readonly { readonly plugin: string }[] }) =>
	report.failed.map(({ plugin }) => plugin);
