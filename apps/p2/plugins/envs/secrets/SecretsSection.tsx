// A sandbox's secrets in its Envs sheet: names, hosts and age (never values), adding one from a preset, replacing a
// value, deleting. Changes apply when the VM starts next.
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { errorText, useObject } from "@p2/app/v1/web";
import { useCallback, useEffect, useRef, useState } from "react";
import { SandboxSecrets, type SecretInfoView } from "../contract.ts";
import { SECRET_PRESETS } from "./secret-presets.ts";

const NO_AUTOCORRECT = { autoCapitalize: "off", autoCorrect: "off", spellCheck: false } as const;

function age(setAt: number): string {
	const days = Math.floor((Date.now() - setAt) / 86_400_000);
	return days <= 0 ? "set today" : days === 1 ? "set yesterday" : `set ${days} days ago`;
}

type Draft = { preset: string; name: string; value: string; hosts: string; existing: boolean };

/** Secrets of sandbox `sandbox`; `onChanged` after a change (the VM's configuration is no longer current). */
export function SecretsSection({ sandbox, onChanged }: { sandbox: string; onChanged: () => void }) {
	const service = useObject(SandboxSecrets, {});
	const [loaded, setLoaded] = useState<{ sandbox: string; list: SecretInfoView[] }>();
	const [draftState, setDraftState] = useState<{ sandbox: string; draft: Draft }>();
	const [errorState, setErrorState] = useState<{ sandbox: string; message: string }>();
	const [busySandbox, setBusySandbox] = useState<string>();
	const activeSandbox = useRef(sandbox);
	activeSandbox.current = sandbox;
	const loadGeneration = useRef(0);

	const secrets = loaded?.sandbox === sandbox ? loaded.list : undefined;
	const draft = draftState?.sandbox === sandbox ? draftState.draft : undefined;
	const error = errorState?.sandbox === sandbox ? errorState.message : undefined;
	const busy = busySandbox === sandbox;

	const setDraft = (next: Draft | undefined) => setDraftState(next ? { sandbox, draft: next } : undefined);

	const load = useCallback(
		(target: string) => {
			if (!service) return;
			const generation = ++loadGeneration.current;
			service.list({ name: target }, BACKGROUND_CONTEXT).then(
				(list) => {
					if (loadGeneration.current !== generation || activeSandbox.current !== target) return;
					setLoaded({ sandbox: target, list });
				},
				(reason: unknown) => {
					if (loadGeneration.current !== generation || activeSandbox.current !== target) return;
					setErrorState({ sandbox: target, message: errorText(reason) });
				},
			);
		},
		[service],
	);
	useEffect(() => {
		load(sandbox);
		return () => {
			loadGeneration.current += 1;
		};
	}, [load, sandbox]);

	const run = async (target: string, operation: () => Promise<unknown>) => {
		setBusySandbox(target);
		setErrorState((current) => (current?.sandbox === target ? undefined : current));
		try {
			await operation();
			onChanged();
			if (activeSandbox.current !== target) return;
			setDraftState((current) => (current?.sandbox === target ? undefined : current));
			load(target);
		} catch (reason) {
			if (activeSandbox.current === target) setErrorState({ sandbox: target, message: errorText(reason) });
		} finally {
			setBusySandbox((current) => (current === target ? undefined : current));
		}
	};
	const choose = (id: string) => {
		const preset = SECRET_PRESETS.find((entry) => entry.id === id);
		if (preset)
			setDraft({ preset: id, name: preset.name, value: "", hosts: preset.hosts.join("\n"), existing: false });
	};
	const preset = SECRET_PRESETS.find((entry) => entry.id === draft?.preset);
	const hosts = (draft?.hosts ?? "")
		.split(/[\s,]+/)
		.map((host) => host.trim())
		.filter(Boolean);
	return (
		<div className="list sandbox-secrets">
			<span className="label">Secrets</span>
			<p className="muted small">
				The VM sees placeholders only; the real values are put into requests to their hosts on the way out. Anyone
				who can make a session here act can use them against those hosts.
			</p>
			{secrets?.map((secret) => (
				<button
					type="button"
					key={secret.name}
					className="row-button"
					onClick={() =>
						setDraft({
							preset: secret.preset ?? "custom",
							name: secret.name,
							value: "",
							hosts: secret.hosts.join("\n"),
							existing: true,
						})
					}
				>
					<span className="mono">{secret.name}</span>
					<small className="row-value">
						{secret.hosts.join(", ")} · {age(secret.setAt)}
					</small>
				</button>
			))}
			{secrets && !secrets.length && <p className="empty-note">No secrets.</p>}
			{draft ? (
				<form
					className="stack env-form"
					onSubmit={(event) => {
						event.preventDefault();
						if (!service) return;
						const target = sandbox;
						void run(target, () =>
							service.set(
								{
									sandbox: target,
									name: draft.name.trim(),
									...(draft.value ? { value: draft.value } : {}),
									hosts,
									...(draft.preset !== "custom" ? { preset: draft.preset } : {}),
									addHosts: true,
								},
								BACKGROUND_CONTEXT,
							),
						);
					}}
				>
					{!draft.existing && (
						<label className="field">
							<span className="label">Name (the environment variable)</span>
							<input
								className="input mono"
								value={draft.name}
								onChange={(event) => setDraft({ ...draft, name: event.target.value.toUpperCase() })}
								{...NO_AUTOCORRECT}
							/>
						</label>
					)}
					<label className="field">
						<span className="label">
							{draft.existing ? `New value for ${draft.name} (empty: keep)` : "Value"}
						</span>
						<input
							className="input mono"
							type="password"
							autoComplete="off"
							value={draft.value}
							onChange={(event) => setDraft({ ...draft, value: event.target.value })}
							{...NO_AUTOCORRECT}
						/>
					</label>
					<label className="field">
						<span className="label">Sent only to (one host per line)</span>
						<textarea
							className="input mono"
							rows={2}
							value={draft.hosts}
							onChange={(event) => setDraft({ ...draft, hosts: event.target.value })}
							{...NO_AUTOCORRECT}
						/>
						<span className="muted small">
							Hosts the sandbox does not allow yet are added to its allowed hosts.
						</span>
					</label>
					{preset && <p className="muted small">{preset.hint}</p>}
					<div className="inline-form">
						<button
							type="submit"
							className="button primary"
							disabled={busy || !draft.name.trim() || !hosts.length || (!draft.existing && !draft.value)}
						>
							{busy ? "Saving…" : "Save"}
						</button>
						{draft.existing && service && (
							<button
								type="button"
								className="text-action danger"
								disabled={busy}
								onClick={() => {
									const target = sandbox;
									void run(target, () =>
										service.delete({ sandbox: target, name: draft.name }, BACKGROUND_CONTEXT),
									);
								}}
							>
								Delete secret
							</button>
						)}
						<button type="button" className="text-action" onClick={() => setDraft(undefined)}>
							Cancel
						</button>
					</div>
				</form>
			) : (
				<label className="field">
					<span className="label">Add secret</span>
					<select className="input" value="" onChange={(event) => choose(event.target.value)}>
						<option value="">Choose a preset…</option>
						{SECRET_PRESETS.map((entry) => (
							<option key={entry.id} value={entry.id}>
								{entry.label}
							</option>
						))}
					</select>
				</label>
			)}
			{error && (
				<p className="notice error" role="alert">
					{error}
				</p>
			)}
		</div>
	);
}
