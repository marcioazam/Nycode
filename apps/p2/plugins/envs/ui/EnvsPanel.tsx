import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import {
	ChevronIcon,
	conversationRoute,
	errorText,
	PlusIcon,
	Sheet,
	SlotList,
	useNavigation,
	useObject,
	useOptimisticCall,
	useReadable,
} from "@p2/app/v1/web";
import { useEffect, useRef, useState } from "react";
import { Envs, type EnvTest } from "../contract.ts";
import type { EnvConfig } from "../manager/schema.ts";
import { SecretsSection } from "../secrets/SecretsSection.tsx";
import {
	applyEnv,
	type Editing,
	EMPTY,
	editingOf,
	hostsSandboxes,
	machineState,
	machineSummary,
	NEW_SANDBOX,
	plural,
	type RadiusDraft,
	radiusConfigOf,
	type SandboxDraft,
	type SshDraft,
	sandboxConfigOf,
	sandboxDraftOf,
	sshConfigOf,
	testSummary,
	type VmState,
} from "./envs-panel/drafts.ts";
import { RadiusFields, SandboxFields, SshFields } from "./envs-panel/fields.tsx";
import { AddMachine, InstallSection, KeySection, TestResult } from "./envs-panel/sections.tsx";
import { SandboxRow, UsersList, VmStatus } from "./envs-panel/views.tsx";

/** The route's locator is the edited environment; an empty locator creates one. Form edits are not steps. */
export function EnvsPanel({ env: screen, onClose }: { env?: string | undefined; onClose: () => void }) {
	const service = useObject(Envs, {});
	const loadError = useReadable(service?.failure);
	const nav = useNavigation();
	const [editing, setEditing] = useState<Editing>();
	const [test, setTest] = useState<EnvTest>();
	const [vms, setVms] = useState<Record<string, VmState>>({});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	// Saves and deletions show in the list at once; a refused one rolls back with its error.
	const [envs, edit] = useOptimisticCall(useReadable(service?.envs), applyEnv, (reason) =>
		setError(errorText(reason)),
	);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [confirmReset, setConfirmReset] = useState(false);
	const listing = useReadable(service?.machines);
	// The server lists the owner's machines every few minutes; an opened sheet asks for a listing now.
	useEffect(() => {
		// The listing's own state says when it failed.
		void service?.refreshMachines({}, BACKGROUND_CONTEXT).catch(() => {});
	}, [service]);
	const filled = useRef<string | null | undefined>(null);
	const pendingScreen = useRef<{ from: string | undefined; to: string } | undefined>(undefined);
	const currentScreen = useRef(screen);
	currentScreen.current = screen;
	const mounted = useRef(true);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);
	useEffect(() => {
		const pending = pendingScreen.current;
		if (pending) {
			if (screen === pending.from) return;
			pendingScreen.current = undefined;
			if (screen === pending.to) {
				filled.current = screen;
				return;
			}
		}
		if (filled.current === screen) return;
		if (screen === undefined) {
			filled.current = screen;
			setEditing(undefined);
			return;
		}
		const host = screen.startsWith(NEW_SANDBOX) ? screen.slice(NEW_SANDBOX.length) : undefined;
		const env = envs?.find((entry) => entry.name === screen);
		if (screen !== "" && host === undefined && !env) return;
		filled.current = screen;
		setEditing(
			env
				? editingOf(env)
				: host !== undefined
					? { kind: "gondolin", draft: sandboxDraftOf("", { type: "gondolin", host }), existing: false }
					: { kind: "ssh", draft: EMPTY, existing: false },
		);
		setTest(env?.test);
		setError(undefined);
		setConfirmDelete(false);
	}, [screen, envs]);
	const sandboxNames = (envs ?? [])
		.flatMap((entry) => (entry.config.type === "gondolin" ? [entry.name] : []))
		.join(" ");
	const readVm = (name: string) =>
		service?.sandboxStatus({ name }, BACKGROUND_CONTEXT).then(
			(status): VmState => status,
			(reason: unknown): VmState => ({ state: "unknown", error: errorText(reason) }),
		);
	// VM states are read again on every screen (best effort): the list never waits for them.
	// biome-ignore lint/correctness/useExhaustiveDependencies: reads again when the screen or the sandboxes change; readVm is recreated each render.
	useEffect(() => {
		let current = true;
		for (const name of sandboxNames.split(" ").filter(Boolean))
			void readVm(name)?.then((vm) => {
				if (current) setVms((states) => ({ ...states, [name]: vm }));
			});
		return () => {
			current = false;
		};
	}, [service, sandboxNames, screen]);
	const setVm = (name: string, vm: VmState) => setVms((states) => ({ ...states, [name]: vm }));
	const toScreen = (name: string | undefined, how: "push" | "close" = "push") =>
		void nav[how]({
			...nav.route,
			layers: [
				...nav.route.layers.slice(0, -1),
				{ kind: "sheet", name: "envs", ...(name === undefined ? {} : { locator: name }) },
			],
		});
	const run = async (operation: () => Promise<void>) => {
		setBusy(true);
		setError(undefined);
		try {
			await operation();
		} catch (reason) {
			setError(errorText(reason));
		} finally {
			setBusy(false);
		}
	};
	const sshEnvs = (envs ?? []).filter((entry) => entry.config.type === "ssh");
	const radiusEnvs = (envs ?? []).filter((entry) => entry.config.type === "radius");
	const sandboxesOn = (host: string) =>
		(envs ?? []).filter((entry) => entry.config.type === "gondolin" && entry.config.host === host);
	const name = editing?.draft.name.trim() ?? "";
	const updateSsh = (patch: Partial<SshDraft>) =>
		setEditing((current) =>
			current?.kind === "ssh" ? { ...current, draft: { ...current.draft, ...patch } } : current,
		);
	const updateSandbox = (patch: Partial<SandboxDraft>) =>
		setEditing((current) =>
			current?.kind === "gondolin" ? { ...current, draft: { ...current.draft, ...patch } } : current,
		);
	const updateRadius = (patch: Partial<RadiusDraft>) =>
		setEditing((current) =>
			current?.kind === "radius" ? { ...current, draft: { ...current.draft, ...patch } } : current,
		);
	const testNow = async () => {
		if (!service) return;
		setTest(await service.test({ name }, BACKGROUND_CONTEXT));
		// A sandbox's test starts its VM.
		if (editing?.kind === "gondolin") void readVm(name)?.then((vm) => setVm(name, vm));
	};
	/** Saves the form: the list updates optimistically, while a new form flips to existing only once the save succeeds. */
	const save = (): Promise<unknown> | undefined => {
		if (!service || !editing) return undefined;
		setError(undefined);
		let config: EnvConfig;
		try {
			config =
				editing.kind === "ssh"
					? sshConfigOf(editing.draft)
					: editing.kind === "radius"
						? radiusConfigOf(editing.draft)
						: sandboxConfigOf(editing.draft);
		} catch (reason) {
			setError(errorText(reason));
			return undefined;
		}
		const wasNew = !editing.existing;
		const startScreen = screen;
		const kind = editing.kind;
		const saving = service.save({ name, config }, BACKGROUND_CONTEXT);
		edit({ kind: "save", name, config }, () => saving);
		void saving.then(
			() => {
				if (!mounted.current) return;
				if (wasNew && currentScreen.current === startScreen) {
					pendingScreen.current = { from: startScreen, to: name };
					setEditing((current) =>
						current && current.draft.name.trim() === name ? { ...current, existing: true } : current,
					);
					void nav.replace({
						...nav.route,
						layers: [...nav.route.layers.slice(0, -1), { kind: "sheet", name: "envs", locator: name }],
					});
				}
				// A running VM keeps its configuration until it restarts: read whether it is still current.
				if (kind === "gondolin") void readVm(name)?.then((vm) => setVm(name, vm));
			},
			() => {},
		);
		return saving;
	};
	/**
	 * Saves, then tests (an SSH env) or starts the VM (a sandbox; a running one restarts, applying the change): long
	 * work, so the form shows "Working…" until it answers.
	 */
	const saveAnd = (then: "test" | "start" | "restart") =>
		void run(async () => {
			const saving = save();
			if (!saving || !service) return;
			await saving;
			if (then === "test") return testNow();
			if (then === "restart") await service.sandboxStop({ name }, BACKGROUND_CONTEXT);
			setVm(name, await service.sandboxStart({ name }, BACKGROUND_CONTEXT));
		});
	if (editing) {
		const { existing } = editing;
		const saved = envs?.find((env) => env.name === name);
		const sessions = saved?.sessions ?? 0;
		const sandbox = editing.kind === "gondolin";
		const hostedSandboxes = editing.kind === "ssh" && existing ? sandboxesOn(name) : [];
		const vm = vms[name];
		const ready = Boolean(name && (editing.kind === "radius" ? editing.draft.server : editing.draft.host.trim()));
		return (
			<Sheet title={existing ? name : sandbox ? "New sandbox" : "New environment"} onClose={onClose}>
				{editing.kind === "gondolin" && (
					<>
						{existing && saved?.config.type === "gondolin" && service && (
							<div className="stack sandbox-status">
								<VmStatus vm={vm} host={saved.config.host} />
								<div className="inline-form">
									{vm?.state === "running" ? (
										<>
											<button
												type="button"
												className="button"
												disabled={busy}
												onClick={() =>
													void run(async () =>
														setVm(name, await service.sandboxStop({ name }, BACKGROUND_CONTEXT)),
													)
												}
											>
												Stop
											</button>
											<button
												type="button"
												className="button"
												disabled={busy}
												onClick={() =>
													void run(async () => {
														setVm(name, await service.sandboxStop({ name }, BACKGROUND_CONTEXT));
														setVm(name, await service.sandboxStart({ name }, BACKGROUND_CONTEXT));
													})
												}
											>
												Restart
											</button>
										</>
									) : (
										<button
											type="button"
											className="button"
											disabled={busy}
											onClick={() =>
												void run(async () =>
													setVm(name, await service.sandboxStart({ name }, BACKGROUND_CONTEXT)),
												)
											}
										>
											Start
										</button>
									)}
									<button type="button" className="button" disabled={busy} onClick={() => void run(testNow)}>
										{busy ? "Working…" : "Test"}
									</button>
								</div>
								{confirmReset ? (
									<div className="stack">
										<span className="small">
											Reset {name}'s disk? Everything installed in the VM is removed, and it starts from the
											guest image again. Shared folders are not touched.
										</span>
										<div className="inline-form">
											<button
												type="button"
												className="text-action danger"
												disabled={busy}
												onClick={() =>
													void run(async () => {
														setConfirmReset(false);
														setVm(name, await service.sandboxResetDisk({ name }, BACKGROUND_CONTEXT));
													})
												}
											>
												Reset disk
											</button>
											<button type="button" className="text-action" onClick={() => setConfirmReset(false)}>
												Cancel
											</button>
										</div>
									</div>
								) : (
									<button
										type="button"
										className="text-action danger"
										disabled={busy}
										onClick={() => setConfirmReset(true)}
									>
										Reset disk
									</button>
								)}
							</div>
						)}
						<p className="muted small sandbox-intro">
							A VM on {editing.draft.host || "an SSH environment"}. It sees only the folders listed here and
							reaches only the allowed hosts; sessions working in it cannot leave it.
						</p>
					</>
				)}
				<form
					className="stack env-form"
					onSubmit={(event) => {
						event.preventDefault();
						// A refused save shows through its rollback.
						void save()?.catch(() => {});
					}}
				>
					{editing.kind === "ssh" ? (
						<SshFields draft={editing.draft} existing={existing} update={updateSsh} />
					) : editing.kind === "radius" ? (
						<RadiusFields
							draft={editing.draft}
							state={machineState(listing, editing.draft.server)}
							update={updateRadius}
						/>
					) : (
						<SandboxFields
							draft={editing.draft}
							existing={existing}
							hosts={sshEnvs.map((env) => env.name)}
							update={updateSandbox}
						/>
					)}
					<div className="inline-form">
						<button type="submit" className="button" disabled={busy || !ready}>
							Save
						</button>
						<button
							type="button"
							className="button primary"
							disabled={busy || !ready}
							onClick={() => saveAnd(sandbox ? (vm?.state === "running" ? "restart" : "start") : "test")}
						>
							{busy
								? "Working…"
								: sandbox
									? vm?.state === "running"
										? "Save and restart"
										: "Save and start"
									: "Save and test"}
						</button>
					</div>
				</form>
				{editing.kind === "gondolin" && existing && (
					<SecretsSection
						key={name}
						sandbox={name}
						onChanged={() => void readVm(name)?.then((vm) => setVm(name, vm))}
					/>
				)}
				{editing.kind === "ssh" && service && (
					<KeySection service={service} name={name} onKey={(identityFile) => updateSsh({ identityFile })} />
				)}
				{editing.kind === "ssh" && existing && service && saved?.config.type === "ssh" && saved.test?.ok && (
					<InstallSection
						service={service}
						name={name}
						config={saved.config}
						blocked={hostedSandboxes.length > 0}
						machines={listing?.kind === "listed" ? listing.machines : undefined}
						onCheck={() => service.refreshMachines({}, BACKGROUND_CONTEXT)}
						onSwitch={(config) => {
							setError(undefined);
							edit({ kind: "save", name, config }, () => service.save({ name, config }, BACKGROUND_CONTEXT));
							setEditing(editingOf({ ...saved, config }));
							setTest(undefined);
						}}
					/>
				)}
				{test && service && (
					<TestResult
						test={test}
						busy={busy}
						onAccept={(lines) =>
							void run(async () => {
								await service.acceptHostKey({ name, lines }, BACKGROUND_CONTEXT);
								await testNow();
							})
						}
						onForget={() =>
							void run(async () => {
								await service.forgetHostKey({ name }, BACKGROUND_CONTEXT);
								await testNow();
							})
						}
					/>
				)}
				{error && (
					<p className="notice error" role="alert">
						{error}
					</p>
				)}
				{editing.kind === "ssh" && existing && (
					<div className="list">
						<span className="label">Sandboxes on {name}</span>
						{hostedSandboxes.map((entry) => (
							<SandboxRow
								key={entry.name}
								env={entry}
								vm={vms[entry.name]}
								indented={false}
								onOpen={() => toScreen(entry.name)}
							/>
						))}
						<button type="button" className="row-button" onClick={() => toScreen(`${NEW_SANDBOX}${name}`)}>
							<span>
								<PlusIcon size={14} /> Add sandbox
							</span>
						</button>
					</div>
				)}
				<div className="list">
					{existing && sessions > 0 && (
						<UsersList
							users={saved?.users ?? []}
							onOpen={(user) => void nav.push(conversationRoute(nav.route, user.id, user.main))}
						/>
					)}
					{existing &&
						(hostedSandboxes.length > 0 ? (
							<p className="muted small">Sandboxes run on it; delete them before the environment.</p>
						) : confirmDelete ? (
							<div className="stack">
								<span className="small">
									{editing.kind === "radius" ? `Remove "${name}" from Radius` : `Delete "${name}"`}
									{sessions > 0
										? ` anyway? ${plural(sessions, "session")} keep their history, but their tools refuse to run until you move them to another location.`
										: "?"}
									{sandbox ? " Its disk, with everything installed in the VM, is removed too." : ""}
									{editing.kind === "radius"
										? " Radius revokes its credentials and disconnects its agent; to use it again, enroll it again."
										: ""}
								</span>
								<div className="inline-form">
									<button
										type="button"
										className="text-action danger"
										onClick={() => {
											if (!service) return;
											setError(undefined);
											edit({ kind: "delete", name }, () =>
												service.delete({ name, force: sessions > 0 }, BACKGROUND_CONTEXT),
											);
											toScreen(undefined, "close");
										}}
									>
										{editing.kind === "radius" ? "Remove" : "Delete"}
									</button>
									<button type="button" className="text-action" onClick={() => setConfirmDelete(false)}>
										Cancel
									</button>
								</div>
							</div>
						) : (
							<button type="button" className="text-action danger" onClick={() => setConfirmDelete(true)}>
								{sandbox
									? "Delete sandbox"
									: editing.kind === "radius"
										? "Remove machine"
										: "Delete environment"}
								{sessions > 0 ? " anyway" : ""}
							</button>
						))}
					<button type="button" className="text-action" onClick={() => toScreen(undefined, "close")}>
						← All environments
					</button>
				</div>
			</Sheet>
		);
	}
	return (
		<Sheet title="Environments" onClose={onClose}>
			<p className="muted small">
				Sessions in a remote environment run their tools on that machine, over SSH or, for a machine running
				nycode-env agent, through Radius; the agent, its history and your credentials stay here. Every machine you
				enrolled with Radius is listed here; removing one removes it from Radius. SSH keys come from your SSH agent
				or identity file; passwords are not supported. Sandboxes are VMs on an SSH environment that sessions working
				in them cannot leave.
			</p>
			{(error || loadError) && (
				<p className="notice error" role="alert">
					{error || loadError}
				</p>
			)}
			<div className="list">
				{sshEnvs.map((entry) => (
					<div key={entry.name} className="env-group">
						<button type="button" className="row-button" onClick={() => toScreen(entry.name)}>
							<span>
								<strong>{entry.name}</strong>{" "}
								<span className="muted mono small">{entry.config.type === "ssh" && entry.config.host}</span>
							</span>
							<small className="row-value">{testSummary(entry.test)}</small>
							<ChevronIcon />
						</button>
						{sandboxesOn(entry.name).map((sandbox) => (
							<SandboxRow
								key={sandbox.name}
								env={sandbox}
								vm={vms[sandbox.name]}
								indented
								onOpen={() => toScreen(sandbox.name)}
							/>
						))}
						{hostsSandboxes(entry) && (
							<button
								type="button"
								className="row-button env-sandbox"
								onClick={() => toScreen(`${NEW_SANDBOX}${entry.name}`)}
							>
								<span className="muted">
									<PlusIcon size={14} /> Add sandbox on {entry.name}
								</span>
							</button>
						)}
					</div>
				))}
				{radiusEnvs.map((entry) => {
					const state = entry.config.type === "radius" ? machineState(listing, entry.config.server) : undefined;
					const machineName = state?.kind === "listed" ? state.machine.name : undefined;
					return (
						<button key={entry.name} type="button" className="row-button" onClick={() => toScreen(entry.name)}>
							<span>
								<strong>{entry.name}</strong>{" "}
								<span className="muted small">
									{machineName && machineName !== entry.name ? machineName : "Radius machine"}
								</span>
							</span>
							<small className="row-value">{machineSummary(state ?? { kind: "unknown" }, entry.test)}</small>
							<ChevronIcon />
						</button>
					);
				})}
				{envs && !envs.length && <p className="empty-note">No environments yet.</p>}
				{listing?.kind === "failed" && (
					<p className="muted small">Radius did not list your machines: {listing.error}</p>
				)}
				<button type="button" className="row-button" onClick={() => toScreen("")}>
					<span>
						<PlusIcon size={14} /> Add SSH environment
					</span>
				</button>
				{service && listing?.kind !== "signedOut" && <AddMachine service={service} />}
			</div>
			<div className="list">
				<span className="label">This device</span>
				<SlotList prefix="envs-actions" />
			</div>
		</Sheet>
	);
}
