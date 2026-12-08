// The device interface's rows of the things bench (`../things.ts`, p4, ERNDL-1346): the heap per holder of a kind
// implementing an interface beside its plain twin, and the kind uninstalled and reinstalled with holders of both kinds
// of the interface — times, re-admissions, and the heap per round beside plain reloads.

import {
	type Contract,
	BACKGROUND_CONTEXT as context,
	type ParamsOf,
	type Reference,
	until,
} from "@earendil-works/p4/v1";
import { OneThing, ThingsStore } from "../../../plugins/things/contract.server.ts";
import { DEVICE_BUILDS, Local, Remote } from "../../../plugins/things/test/kinds/interface/devices.ts";
import { type BenchSide, BY, DeviceTwin, heap, type Samples } from "../side.ts";

/**
 * The heap per holder of a kind implementing an interface (p4, ERNDL-1346): 1,000 session agents hold one remote
 * device (Work: its status and name), then, released, the same of its plain twin; each against the heap before it,
 * after a round of each to warm up.
 */
export async function implementingHolds(
	side: BenchSide,
	devices: NonNullable<BenchSide["devices"]>,
	sessions: readonly { id: string }[],
): Promise<Samples> {
	await devices("installed");
	const store = await side.host.get(ThingsStore, {}, context);
	const box = await store.make(
		{ kind: Remote.name, name: "box", workspace: side.nycode, input: { address: { host: "box" } }, by: BY },
		context,
	);
	const twin = await store.make(
		{ kind: DeviceTwin.name, name: "twin", workspace: side.nycode, input: {}, by: BY },
		context,
	);
	store.release();
	/** The heap per holder of `thing` of `contract`, 1,000 session agents each holding it live. */
	const perHolder = async (contract: Contract, thing: string) => {
		const release = Promise.withResolvers<void>();
		const roots: Promise<unknown>[] = [];
		// The remote device records each build (`DEVICE_BUILDS`), the twin nothing: neither endpoint counts the record.
		DEVICE_BUILDS.length = 0;
		const before = await heap();
		for (const { id } of sessions.slice(0, 1000)) {
			const ready = Promise.withResolvers<void>();
			roots.push(
				side.host.root(
					async (ctx) => {
						const ref: Reference<typeof Remote.contract> = (await ctx.get(contract, {
							workspace: id,
							thing,
						} as ParamsOf<Contract>)) as never;
						await until(ref.status, (status) => status === "ready", ctx);
						if (ref.address !== undefined) throw new Error("a Work holder got the address");
						ready.resolve();
						await release.promise;
					},
					context,
					{ principal: { kind: "worker", session: id } },
				),
			);
			await ready.promise;
		}
		DEVICE_BUILDS.length = 0;
		const kib = ((await heap()) - before) / 1000;
		release.resolve();
		await Promise.all(roots);
		return kib;
	};
	// Warmed first, each kind once: a process's first holds of a kind compile and size what later holds reuse, so the
	// kind measured first would pay for both.
	await perHolder(Remote.contract, box);
	await perHolder(DeviceTwin.contract, twin);
	const implementingHoldKiB = await perHolder(Remote.contract, box);
	const twinHoldKiB = await perHolder(DeviceTwin.contract, twin);
	return { implementingHoldKiB, twinHoldKiB, implementingHoldOverTwinKiB: implementingHoldKiB - twinHoldKiB };
}

/**
 * A kind implementing an interface uninstalled and reinstalled (p4, ERNDL-1346): 100 session agents hold a remote
 * device (the kind that goes) and 100 the local one (another kind of the interface): the time until the last remote
 * holder loses it, then has it again; the re-admissions each way (each remote holder once, no local one); the heap
 * over 100 more rounds (after 100 to warm up), beside 100 pairs of plain reloads of the plugin (installed throughout).
 */
export async function kindReinstall(
	side: BenchSide,
	devices: NonNullable<BenchSide["devices"]>,
	sessions: readonly { id: string }[],
): Promise<Samples> {
	await devices("installed");
	const store = await side.host.get(ThingsStore, {}, context);
	const box = await store.make(
		{ kind: Remote.name, name: "box", workspace: side.nycode, input: { address: { host: "box" } }, by: BY },
		context,
	);
	store.release();
	const one = await side.host.get(OneThing, { kind: Local.name }, context);
	const here = await until(one.thing, (thing) => thing !== "", context);
	one.release();
	const release = Promise.withResolvers<void>();
	const remote: Reference<typeof Remote.contract>[] = [];
	const roots: Promise<unknown>[] = [];
	for (const [i, { id }] of sessions.slice(0, 200).entries()) {
		const ready = Promise.withResolvers<void>();
		roots.push(
			side.host.root(
				async (ctx) => {
					if (i < 100) remote.push(await ctx.get(Remote.contract, { workspace: id, thing: box }));
					else await ctx.get(Local.contract, { workspace: id, thing: here });
					ready.resolve();
					await release.promise;
				},
				context,
				{ principal: { kind: "worker", session: id } },
			),
		);
		await ready.promise;
	}
	/** One uninstall or reinstall: its time to the last remote holder, and the builds it made. */
	const flip = async (installed: boolean) => {
		DEVICE_BUILDS.length = 0;
		const t0 = performance.now();
		await devices(installed ? "installed" : "uninstalled");
		for (const ref of remote) await until(ref.state, (state) => (state.kind === "live") === installed, context);
		return { ms: performance.now() - t0, builds: [...DEVICE_BUILDS] };
	};
	const uninstall = await flip(false);
	const reinstall = await flip(true);
	const count = (builds: readonly string[], thing: string) => builds.filter((build) => build.endsWith(thing)).length;
	// Warmed first: a process's first rounds compile, optimize and size what every later round reuses (after 20 the
	// optimized code still landed in the measured rounds in some runs, as 9 KiB a round).
	for (let round = 0; round < 100; round++) {
		await flip(false);
		await flip(true);
	}
	// Neither endpoint counts the device kinds' build record (`flip` starts it anew; the last one is cleared here).
	DEVICE_BUILDS.length = 0;
	const before = await heap();
	for (let round = 0; round < 100; round++) {
		await flip(false);
		await flip(true);
	}
	DEVICE_BUILDS.length = 0;
	const heapPerRoundKiB = ((await heap()) - before) / 100;
	// What two plain reloads of the plugin keep by themselves (installed throughout, nobody re-admitted): the round's
	// own cost is the difference.
	const reloads = await heap();
	for (let round = 0; round < 200; round++) await devices("renewed");
	DEVICE_BUILDS.length = 0;
	const heapPerTwoReloadsKiB = ((await heap()) - reloads) / 100;
	release.resolve();
	await Promise.all(roots);
	return {
		kindUninstallLastMs: uninstall.ms,
		kindUninstallBuilds: count(uninstall.builds, box),
		kindUninstallOtherBuilds: count(uninstall.builds, here),
		kindReinstallLastMs: reinstall.ms,
		kindReinstallBuilds: count(reinstall.builds, box),
		kindReinstallOtherBuilds: count(reinstall.builds, here),
		kindRoundHeapKiB: heapPerRoundKiB,
		kindTwoReloadsHeapKiB: heapPerTwoReloadsKiB,
	};
}
