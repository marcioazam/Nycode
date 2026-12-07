import { pressVerb, upperFirst, usePointerKind } from "@p2/app/v1/web";
import { type KeyboardEvent, useState } from "react";
import { DEFAULT_DISK_GB, type SandboxMount } from "../../manager/schema.ts";
import type { MachineState, RadiusDraft, SandboxDraft, SshDraft } from "./drafts.ts";

const NO_AUTOCORRECT = { autoCapitalize: "off", autoCorrect: "off", spellCheck: false } as const;

function NameField({
	value,
	placeholder,
	onChange,
}: {
	value: string;
	placeholder: string;
	onChange: (value: string) => void;
}) {
	return (
		<label className="field">
			<span className="label">Name</span>
			<input
				className="input mono"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				placeholder={placeholder}
				{...NO_AUTOCORRECT}
				required
			/>
		</label>
	);
}

export function SshFields({
	draft,
	existing,
	update,
}: {
	draft: SshDraft;
	existing: boolean;
	update: (patch: Partial<SshDraft>) => void;
}) {
	return (
		<>
			{!existing && <NameField value={draft.name} placeholder="gpu" onChange={(name) => update({ name })} />}
			<label className="field">
				<span className="label">Host (name or ~/.ssh/config alias)</span>
				<input
					className="input mono"
					value={draft.host}
					onChange={(event) => update({ host: event.target.value })}
					placeholder="gpu-box"
					{...NO_AUTOCORRECT}
					required
				/>
			</label>
			<div className="env-row">
				<label className="field">
					<span className="label">User</span>
					<input
						className="input mono"
						value={draft.user}
						onChange={(event) => update({ user: event.target.value })}
						{...NO_AUTOCORRECT}
					/>
				</label>
				<label className="field env-port">
					<span className="label">Port</span>
					<input
						className="input mono"
						value={draft.port}
						onChange={(event) => update({ port: event.target.value })}
						inputMode="numeric"
						placeholder="22"
					/>
				</label>
			</div>
			<label className="field">
				<span className="label">Identity file</span>
				<input
					className="input mono"
					value={draft.identityFile}
					onChange={(event) => update({ identityFile: event.target.value })}
					placeholder="~/.ssh/id_ed25519"
					{...NO_AUTOCORRECT}
				/>
			</label>
			<ShellFields draft={draft} update={update} />
			<label className="check">
				<input
					type="checkbox"
					checked={draft.loginShell}
					onChange={(event) => update({ loginShell: event.target.checked })}
				/>
				Start through the login shell (loads ~/.profile, e.g. Homebrew's PATH on macOS)
			</label>
		</>
	);
}

/** The shell commands run with and the variables they get, for SSH environments and Radius machines. */
function ShellFields({
	draft,
	update,
}: {
	draft: { shellPath: string; shellEnv: string };
	update: (patch: { shellPath?: string; shellEnv?: string }) => void;
}) {
	return (
		<>
			<label className="field">
				<span className="label">Shell for commands (default: bash, else sh)</span>
				<input
					className="input mono"
					value={draft.shellPath}
					onChange={(event) => update({ shellPath: event.target.value })}
					{...NO_AUTOCORRECT}
				/>
			</label>
			<label className="field">
				<span className="label">Environment variables (KEY=value per line)</span>
				<textarea
					className="input mono"
					rows={2}
					value={draft.shellEnv}
					onChange={(event) => update({ shellEnv: event.target.value })}
					{...NO_AUTOCORRECT}
				/>
			</label>
		</>
	);
}

/** A Radius machine's screen: which machine it is, as Radius lists it, and the shell settings. */
export function RadiusFields({
	draft,
	state,
	update,
}: {
	draft: RadiusDraft;
	state: MachineState;
	update: (patch: Partial<RadiusDraft>) => void;
}) {
	return (
		<>
			<div className="notice env-test">
				<p>
					<strong>Radius machine</strong>
					{state.kind === "listed" && state.machine.name ? ` · ${state.machine.name}` : ""}
					{state.kind === "listed" ? ` · ${state.machine.status}` : ""}
					{state.kind === "listed" && state.machine.status !== "online"
						? ` · seen ${new Date(state.machine.lastSeenAt).toLocaleString()}`
						: ""}
					{state.kind === "removed" ? " · removed from Radius" : ""}
				</p>
				<p className="muted small mono">{draft.server}</p>
				<p className="muted small">
					{state.kind === "removed"
						? "Radius no longer lists it: its agent cannot connect. Remove it here, or enroll the machine again."
						: "It runs nycode-env agent as a service and is reached through Radius with this server's sign-in, never over SSH."}
				</p>
			</div>
			<ShellFields draft={draft} update={update} />
		</>
	);
}

/** The host folders a sandbox sees; a new one is entered in place. */
function FoldersField({
	host,
	mounts,
	onChange,
}: {
	host: string;
	mounts: SandboxMount[];
	onChange: (mounts: SandboxMount[]) => void;
}) {
	const press = upperFirst(pressVerb(usePointerKind()));
	const [adding, setAdding] = useState<{ host: string; guest: string; readonly: boolean }>();
	const ready = adding !== undefined && adding.host.trim() !== "" && adding.guest.trim() !== "";
	const add = () => {
		if (!adding || !ready) return;
		onChange([
			...mounts,
			{ host: adding.host.trim(), guest: adding.guest.trim(), ...(adding.readonly ? { readonly: true } : {}) },
		]);
		setAdding(undefined);
	};
	// Enter adds the folder instead of submitting (saving) the whole form.
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key !== "Enter") return;
		event.preventDefault();
		add();
	};
	return (
		<div className="stack sandbox-folders">
			<span className="label">Folders from {host || "the host"}</span>
			{!mounts.length && !adding && <p className="muted small">None: the VM sees only its own files.</p>}
			{mounts.map((mount, index) => (
				<div className="sandbox-folder" key={mount.guest}>
					<span className="mono small">
						{mount.host} → {mount.guest}
					</span>
					<button
						type="button"
						className="text-action"
						title={
							mount.readonly ? `Read-only: ${press} to allow writes` : `Writable: ${press} to make read-only`
						}
						onClick={() =>
							onChange(
								mounts.map((each, at) =>
									at === index
										? { host: each.host, guest: each.guest, ...(each.readonly ? {} : { readonly: true }) }
										: each,
								),
							)
						}
					>
						{mount.readonly ? "ro" : "rw"}
					</button>
					<button
						type="button"
						className="text-action"
						aria-label={`Remove ${mount.guest}`}
						onClick={() => onChange(mounts.filter((_, at) => at !== index))}
					>
						✕
					</button>
				</div>
			))}
			{adding ? (
				<div className="stack">
					<div className="env-row">
						<label className="field">
							<span className="label">Folder on {host || "the host"}</span>
							<input
								className="input mono"
								value={adding.host}
								onChange={(event) => setAdding({ ...adding, host: event.target.value })}
								onKeyDown={onKeyDown}
								placeholder="~/project"
								{...NO_AUTOCORRECT}
							/>
						</label>
						<label className="field">
							<span className="label">Path in the sandbox</span>
							<input
								className="input mono"
								value={adding.guest}
								onChange={(event) => setAdding({ ...adding, guest: event.target.value })}
								onKeyDown={onKeyDown}
								placeholder="/workspace"
								{...NO_AUTOCORRECT}
							/>
						</label>
					</div>
					<label className="check">
						<input
							type="checkbox"
							checked={adding.readonly}
							onChange={(event) => setAdding({ ...adding, readonly: event.target.checked })}
						/>
						Read-only
					</label>
					<div className="inline-form">
						<button type="button" className="button" disabled={!ready} onClick={add}>
							Add folder
						</button>
						<button type="button" className="text-action" onClick={() => setAdding(undefined)}>
							Cancel
						</button>
					</div>
				</div>
			) : (
				<button
					type="button"
					className="text-action"
					onClick={() => setAdding({ host: "", guest: "", readonly: false })}
				>
					+ Add folder
				</button>
			)}
		</div>
	);
}

export function SandboxFields({
	draft,
	existing,
	hosts,
	update,
}: {
	draft: SandboxDraft;
	existing: boolean;
	hosts: string[];
	update: (patch: Partial<SandboxDraft>) => void;
}) {
	return (
		<>
			{!existing && <NameField value={draft.name} placeholder="box1" onChange={(name) => update({ name })} />}
			<label className="field">
				<span className="label">Runs on</span>
				<select
					className="input"
					value={draft.host}
					onChange={(event) => update({ host: event.target.value })}
					required
				>
					{!hosts.includes(draft.host) && <option value="">Choose an SSH environment</option>}
					{hosts.map((host) => (
						<option key={host} value={host}>
							{host}
						</option>
					))}
				</select>
			</label>
			<label className="field">
				<span className="label">Image (optional)</span>
				<input
					className="input mono"
					value={draft.image}
					onChange={(event) => update({ image: event.target.value })}
					placeholder="alpine-base:latest"
					{...NO_AUTOCORRECT}
				/>
			</label>
			<FoldersField host={draft.host} mounts={draft.mounts} onChange={(mounts) => update({ mounts })} />
			<label className="field">
				<span className="label">Allowed hosts (one per line)</span>
				<textarea
					className="input mono"
					rows={3}
					value={draft.allowHosts}
					onChange={(event) => update({ allowHosts: event.target.value })}
					placeholder={"github.com\n*.npmjs.org"}
					{...NO_AUTOCORRECT}
				/>
				<span className="muted small">All other HTTP(S) is refused with 403. No other protocols.</span>
			</label>
			<div className="env-row">
				<label className="field">
					<span className="label">CPUs</span>
					<input
						className="input mono"
						value={draft.cpus}
						onChange={(event) => update({ cpus: event.target.value })}
						inputMode="numeric"
						placeholder="2"
					/>
				</label>
				<label className="field">
					<span className="label">Memory (MB)</span>
					<input
						className="input mono"
						value={draft.memoryMb}
						onChange={(event) => update({ memoryMb: event.target.value })}
						inputMode="numeric"
						placeholder="1024"
					/>
				</label>
				<label className="field">
					<span className="label">Disk (GB)</span>
					<input
						className="input mono"
						value={draft.diskGb}
						onChange={(event) => update({ diskGb: event.target.value })}
						inputMode="numeric"
						placeholder={String(DEFAULT_DISK_GB)}
					/>
				</label>
			</div>
			<span className="muted small">
				The VM's own disk keeps what is installed in it across restarts. It can only grow; Reset disk starts over.
			</span>
		</>
	);
}
