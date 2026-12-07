import type { Ref } from "@p2/app/v1";
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { CopyButton, errorText, PlusIcon, useOptimisticCall } from "@p2/app/v1/web";
import { useEffect, useState } from "react";
import {
	type Enrollment,
	type Envs,
	type EnvTest,
	type Installed,
	installedReady,
	type RadiusMachine,
} from "../../contract.ts";
import { ENV_NAME, type EnvConfig, type SshEnvConfig } from "../../manager/schema.ts";
import { keep } from "./drafts.ts";

export function TestResult({
	test,
	busy,
	onAccept,
	onForget,
}: {
	test: EnvTest;
	busy: boolean;
	onAccept: (lines: string[]) => void;
	onForget: () => void;
}) {
	if (test.ok)
		return (
			<>
				<div className="notice env-test">
					<p>
						<strong>Connected</strong> · {test.platform} {test.arch} · nycode-env {test.version} ·{" "}
						{test.latencyMs} ms
					</p>
					<p className="muted small mono">{test.home}</p>
					<p className="muted small">
						Files are watched {test.watchMode === "native" ? "natively" : "by polling (no native change events)"}.
					</p>
					{test.warnings.map((warning) => (
						<p key={warning} className="small">
							⚠ {warning}
						</p>
					))}
				</div>
				{test.sandboxes && (
					<div className="notice env-test">
						<p>
							{test.sandboxes.runtime === "none" ? (
								<strong>Sandboxes: not available</strong>
							) : (
								<strong>Sandboxes: ready</strong>
							)}
						</p>
						{test.sandboxes.detail && <p className="muted small">{test.sandboxes.detail}</p>}
					</div>
				)}
			</>
		);
	return (
		<div className="notice error env-test">
			<p>{test.error}</p>
			{test.hostKey?.state === "unknown" && (
				<>
					<p className="small">
						The host presents this key. Compare its fingerprint with one obtained from the host itself (for
						example <span className="mono">ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub</span> there) before
						accepting it.
					</p>
					{test.hostKey.fingerprints.map((fingerprint) => (
						<p key={fingerprint} className="mono small env-fingerprint">
							{fingerprint}
						</p>
					))}
					{test.hostKey.lines.length > 0 && (
						<button
							type="button"
							className="button"
							disabled={busy}
							onClick={() => onAccept(test.hostKey?.lines ?? [])}
						>
							Trust this key
						</button>
					)}
				</>
			)}
			{test.hostKey?.state === "changed" && (
				<>
					<p className="small">
						The host's key differs from the trusted one. This happens after reinstalling the host, but also when
						someone intercepts the connection. Forget the old key only if you know why it changed.
					</p>
					<button type="button" className="text-action danger" disabled={busy} onClick={onForget}>
						Forget old key
					</button>
				</>
			)}
		</div>
	);
}

export function KeySection({
	service,
	name,
	onKey,
}: {
	service: Ref<typeof Envs>;
	name: string;
	onKey: (identityFile: string) => void;
}) {
	const [publicKey, setPublicKey] = useState<string>();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const valid = ENV_NAME.test(name);
	// Looked up once typing pauses (Nycode Mobile waits 300 ms), not on every keystroke.
	useEffect(() => {
		let current = true;
		setPublicKey(undefined);
		if (!valid) return;
		const timer = setTimeout(() => {
			void service
				.publicKey({ name }, BACKGROUND_CONTEXT)
				.then((key) => {
					if (current) setPublicKey(key ?? undefined);
				})
				.catch(() => {});
		}, 300);
		return () => {
			current = false;
			clearTimeout(timer);
		};
	}, [service, name, valid]);
	const run = async (operation: () => Promise<{ publicKey: string; identityFile: string }>) => {
		setBusy(true);
		setError(undefined);
		try {
			const key = await operation();
			setPublicKey(key.publicKey);
			onKey(key.identityFile);
		} catch (reason) {
			setError(errorText(reason));
		} finally {
			setBusy(false);
		}
	};
	return (
		<div className="stack env-key">
			<span className="label">SSH key</span>
			{publicKey ? (
				<>
					<p className="muted small">
						Add this public key to <span className="mono">~/.ssh/authorized_keys</span> on the host, or to the SSH
						keys of your hosting provider's console.
					</p>
					<textarea
						className="input mono"
						rows={3}
						readOnly
						value={publicKey}
						onFocus={(event) => event.target.select()}
					/>
					<CopyButton text={publicKey} label="Copy public key" />
				</>
			) : (
				<p className="muted small">
					Generate a key on the server (it stays in its private data directory), or use an existing identity file
					or SSH-agent key.
				</p>
			)}
			<div className="inline-form">
				{!publicKey && (
					<button
						type="button"
						className="button"
						disabled={busy || !valid}
						onClick={() => void run(() => service.generateKey({ name }, BACKGROUND_CONTEXT))}
					>
						Generate key
					</button>
				)}
				<label className="button">
					Upload private key
					<input
						type="file"
						hidden
						disabled={busy || !valid}
						onChange={(event) => {
							const file = event.target.files?.[0];
							event.target.value = "";
							if (!file) return;
							void run(async () => {
								if (file.size > 16384) throw new Error("Private key too large");
								return service.uploadKey({ name, key: await file.text() }, BACKGROUND_CONTEXT);
							});
						}}
					/>
				</label>
			</div>
			{!valid && <p className="muted small">Enter the environment's name first; the key is stored under it.</p>}
			<p className="muted small">
				Uploads pass through your tunnel or relay. Use a trusted transport for private keys.
			</p>
			{error && (
				<p className="notice error" role="alert">
					{error}
				</p>
			)}
		</div>
	);
}

/** How often the sheet lists the owner's machines again while it shows an enrollment code. */
const ENROLLING_REFRESH_MS = 10_000;

/**
 * "Add machine": an enrollment code with the commands that install nycode-env agent on another machine. The machine becomes
 * an environment once its agent connected; while the code shows, the machines are listed again every few seconds.
 */
export function AddMachine({ service }: { service: Ref<typeof Envs> }) {
	const [enrollment, setEnrollment] = useState<Enrollment>();
	const [error, setError] = useState<string>();
	// Minting a code is long work with no guess to show: its pending state labels the button.
	const [, work, enrolling] = useOptimisticCall(null, keep, (reason) => setError(errorText(reason)));
	const enroll = () => {
		setError(undefined);
		work(null, async () => setEnrollment(await service.enroll({}, BACKGROUND_CONTEXT)));
	};
	useEffect(() => {
		if (!enrollment) return;
		const timer = setInterval(
			// The listing's own state says when it failed.
			() => void service.refreshMachines({}, BACKGROUND_CONTEXT).catch(() => {}),
			ENROLLING_REFRESH_MS,
		);
		return () => clearInterval(timer);
	}, [service, enrollment]);
	return (
		<>
			{enrollment ? (
				<div className="stack env-enrollment">
					<p className="muted small">
						Run one of these on the machine; it installs nycode-env agent as a service and enrolls it with Radius.
						The code works once, until {new Date(enrollment.expiresAt).toLocaleTimeString()}.
					</p>
					<span className="label">Linux, macOS, Termux</span>
					<textarea className="input mono" rows={3} readOnly value={enrollment.install.sh} />
					<CopyButton text={enrollment.install.sh} label="Copy command" />
					<span className="label">Windows (PowerShell)</span>
					<textarea className="input mono" rows={3} readOnly value={enrollment.install.ps1} />
					<CopyButton text={enrollment.install.ps1} label="Copy command" />
					<p className="muted small">The machine shows up above once its agent connected.</p>
					<button type="button" className="text-action" onClick={() => setEnrollment(undefined)}>
						Done
					</button>
				</div>
			) : (
				<button type="button" className="row-button" disabled={enrolling} onClick={enroll}>
					<span>
						<PlusIcon size={14} /> {enrolling ? "Getting a code…" : "Add machine through Radius"}
					</span>
				</button>
			)}
			{error && (
				<p className="notice error" role="alert">
					{error}
				</p>
			)}
		</>
	);
}

/**
 * "Install permanently through Radius" on a tested SSH environment: installs nycode-env agent there as a service, then,
 * once the owner confirms, makes the environment a Radius machine under the same name, keeping its shell settings. An
 * agent that may not keep running (no service, or systemd without lingering) is offered only once Radius lists it
 * online; the installer's notes say what to do meanwhile. Installing again re-enrolls the same machine.
 */
export function InstallSection({
	service,
	name,
	config,
	blocked,
	machines,
	onCheck,
	onSwitch,
}: {
	service: Ref<typeof Envs>;
	name: string;
	config: SshEnvConfig;
	blocked: boolean;
	machines: readonly RadiusMachine[] | undefined;
	onCheck: () => Promise<unknown>;
	onSwitch: (config: EnvConfig) => void;
}) {
	const [installed, setInstalled] = useState<Installed>();
	const [error, setError] = useState<string>();
	// Installing and checking are long work with no guess to show: their pending state labels the buttons.
	const [, work, working] = useOptimisticCall(null, keep, (reason) => setError(errorText(reason)));
	const install = () => {
		setError(undefined);
		work(null, async () => setInstalled(await service.install({ name }, BACKGROUND_CONTEXT)));
	};
	const ready = installed !== undefined && installedReady(installed, machines);
	return (
		<div className="stack env-install">
			<span className="label">Permanent</span>
			{installed ? (
				<>
					<p className="small">
						nycode-env agent runs on {name} (
						{installed.service === "none" ? "not as a service" : installed.service}
						{installed.linger === false ? ", stops when you log out" : ""}), enrolled with Radius as{" "}
						<span className="mono">{installed.server}</span>.
					</p>
					{installed.notes.map((note) => (
						<p key={note} className="small mono env-install-note">
							{note}
						</p>
					))}
					{ready ? (
						<p className="muted small">
							Reach {name} through Radius from now on? Sessions keep working there; SSH is no longer used.
						</p>
					) : (
						<p className="muted small">
							Start the agent as the notes say; {name} can be reached through Radius once it is connected.
						</p>
					)}
					<div className="inline-form">
						{ready ? (
							<button
								type="button"
								className="button primary"
								onClick={() =>
									onSwitch({
										type: "radius",
										server: installed.server,
										...(config.shellPath === undefined ? {} : { shellPath: config.shellPath }),
										...(config.loginShell ? { loginShell: true } : {}),
										...(config.shellEnv === undefined ? {} : { shellEnv: config.shellEnv }),
									})
								}
							>
								Use through Radius
							</button>
						) : (
							<button type="button" className="button" disabled={working} onClick={() => work(null, onCheck)}>
								{working ? "Checking…" : "Check connection"}
							</button>
						)}
						<button type="button" className="text-action" onClick={() => setInstalled(undefined)}>
							Keep SSH
						</button>
					</div>
				</>
			) : blocked ? (
				<p className="muted small">Sandboxes run on {name} over SSH; it stays an SSH environment.</p>
			) : (
				<>
					<p className="muted small">
						Install nycode-env agent on {name} as a service enrolled with Radius: the machine is then reachable
						without SSH, from wherever this server runs.
					</p>
					<button type="button" className="button" disabled={working} onClick={install}>
						{working ? "Installing…" : "Install permanently through Radius"}
					</button>
				</>
			)}
			{error && (
				<p className="notice error" role="alert">
					{error}
				</p>
			)}
		</div>
	);
}
