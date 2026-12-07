import type { EnvSummary, EnvTest, MachineListing, RadiusMachine, SandboxStatus } from "../../contract.ts";
import type {
	EnvConfig,
	GondolinEnvConfig,
	RadiusEnvConfig,
	SandboxMount,
	SshEnvConfig,
} from "../../manager/schema.ts";

export type SshDraft = {
	name: string;
	host: string;
	user: string;
	port: string;
	identityFile: string;
	shellPath: string;
	loginShell: boolean;
	shellEnv: string;
};
export const EMPTY: SshDraft = {
	name: "",
	host: "",
	user: "",
	port: "",
	identityFile: "",
	shellPath: "",
	loginShell: false,
	shellEnv: "",
};
function sshDraftOf(name: string, config: SshEnvConfig): SshDraft {
	return {
		name,
		host: config.host,
		user: config.user ?? "",
		port: config.port === undefined ? "" : String(config.port),
		identityFile: config.identityFile ?? "",
		shellPath: config.shellPath ?? "",
		loginShell: config.loginShell ?? false,
		shellEnv: shellEnvText(config.shellEnv),
	};
}
/** `KEY=value` lines as the form shows them. */
const shellEnvText = (shellEnv: Record<string, string> | undefined): string =>
	Object.entries(shellEnv ?? {})
		.map(([key, value]) => `${key}=${value}`)
		.join("\n");
/** The form's `KEY=value` lines. */
function parseShellEnv(text: string): Record<string, string> {
	const shellEnv: Record<string, string> = {};
	for (const line of text.split("\n")) {
		if (!line.trim()) continue;
		const separator = line.indexOf("=");
		if (separator < 1) throw new Error(`Environment variables are KEY=value lines: ${line}`);
		shellEnv[line.slice(0, separator).trim()] = line.slice(separator + 1);
	}
	return shellEnv;
}
export function sshConfigOf(draft: SshDraft): EnvConfig {
	const shellEnv = parseShellEnv(draft.shellEnv);
	if (draft.port && !/^\d+$/.test(draft.port.trim())) throw new Error("Port must be a number");
	return {
		type: "ssh",
		host: draft.host.trim(),
		...(draft.user.trim() ? { user: draft.user.trim() } : {}),
		...(draft.port.trim() ? { port: Number(draft.port) } : {}),
		...(draft.identityFile.trim() ? { identityFile: draft.identityFile.trim() } : {}),
		...(draft.shellPath.trim() ? { shellPath: draft.shellPath.trim() } : {}),
		...(draft.loginShell ? { loginShell: true } : {}),
		...(Object.keys(shellEnv).length ? { shellEnv } : {}),
	};
}
/** A machine running `nycode-env agent`, reached through Radius: its server and the shell settings commands get. */
export type RadiusDraft = { name: string; server: string; shellPath: string; loginShell: boolean; shellEnv: string };
function radiusDraftOf(name: string, config: RadiusEnvConfig): RadiusDraft {
	return {
		name,
		server: config.server,
		shellPath: config.shellPath ?? "",
		loginShell: config.loginShell ?? false,
		shellEnv: shellEnvText(config.shellEnv),
	};
}
export function radiusConfigOf(draft: RadiusDraft): EnvConfig {
	const shellEnv = parseShellEnv(draft.shellEnv);
	return {
		type: "radius",
		server: draft.server,
		...(draft.shellPath.trim() ? { shellPath: draft.shellPath.trim() } : {}),
		...(draft.loginShell ? { loginShell: true } : {}),
		...(Object.keys(shellEnv).length ? { shellEnv } : {}),
	};
}
/** Machine `server` as the last listing has it; `removed` once a complete listing no longer has it. */
export type MachineState = { kind: "listed"; machine: RadiusMachine } | { kind: "removed" } | { kind: "unknown" };
export function machineState(listing: MachineListing | undefined, server: string): MachineState {
	if (listing?.kind !== "listed") return { kind: "unknown" };
	const machine = listing.machines.find((each) => each.server === server);
	return machine ? { kind: "listed", machine } : { kind: "removed" };
}
/** A list row's word on a Radius machine: offline or removed as Radius says, else its last test. */
export function machineSummary(state: MachineState, test: EnvTest | undefined): string {
	if (state.kind === "removed") return "Removed from Radius";
	if (state.kind === "listed" && state.machine.status === "offline") return "Offline";
	return testSummary(test);
}

/** An environment saved or deleted while its call is in flight. */
export type EnvGuess =
	| { readonly kind: "save"; readonly name: string; readonly config: EnvConfig }
	| { readonly kind: "delete"; readonly name: string };

/** The list with a save (a new row, or the row's new configuration) or a deletion applied. */
export function applyEnv(envs: EnvSummary[] | undefined, guess: EnvGuess): EnvSummary[] | undefined {
	if (!envs) return envs;
	if (guess.kind === "delete") return envs.filter((env) => env.name !== guess.name);
	const saved = envs.find((env) => env.name === guess.name);
	return saved
		? envs.map((env) => (env === saved ? { ...env, config: guess.config } : env))
		: [...envs, { name: guess.name, config: guess.config, sessions: 0 }];
}

export type SandboxDraft = {
	name: string;
	host: string;
	image: string;
	mounts: SandboxMount[];
	allowHosts: string;
	cpus: string;
	memoryMb: string;
	diskGb: string;
};
export function sandboxDraftOf(name: string, config: GondolinEnvConfig): SandboxDraft {
	return {
		name,
		host: config.host,
		image: config.image ?? "",
		mounts: config.mounts ?? [],
		allowHosts: (config.allowHosts ?? []).join("\n"),
		cpus: config.cpus === undefined ? "" : String(config.cpus),
		memoryMb: config.memoryMb === undefined ? "" : String(config.memoryMb),
		diskGb: config.diskGb === undefined ? "" : String(config.diskGb),
	};
}
export function sandboxConfigOf(draft: SandboxDraft): EnvConfig {
	const number = (value: string, label: string) => {
		if (!/^\d+$/.test(value.trim())) throw new Error(`${label} must be a number`);
		return Number(value.trim());
	};
	const allowHosts = draft.allowHosts
		.split("\n")
		.map((line) => line.trim())
		.filter(Boolean);
	return {
		type: "gondolin",
		host: draft.host,
		...(draft.image.trim() ? { image: draft.image.trim() } : {}),
		...(draft.mounts.length ? { mounts: draft.mounts } : {}),
		...(allowHosts.length ? { allowHosts } : {}),
		...(draft.cpus.trim() ? { cpus: number(draft.cpus, "CPUs") } : {}),
		...(draft.memoryMb.trim() ? { memoryMb: number(draft.memoryMb, "Memory") } : {}),
		...(draft.diskGb.trim() ? { diskGb: number(draft.diskGb, "Disk") } : {}),
	};
}

/** The edited screen: an SSH environment, a sandbox or a Radius machine, new or saved. */
export type Editing =
	| { kind: "ssh"; draft: SshDraft; existing: boolean }
	| { kind: "gondolin"; draft: SandboxDraft; existing: boolean }
	| { kind: "radius"; draft: RadiusDraft; existing: boolean };
export function editingOf(env: EnvSummary): Editing {
	if (env.config.type === "ssh") return { kind: "ssh", draft: sshDraftOf(env.name, env.config), existing: true };
	if (env.config.type === "radius")
		return { kind: "radius", draft: radiusDraftOf(env.name, env.config), existing: true };
	return { kind: "gondolin", draft: sandboxDraftOf(env.name, env.config), existing: true };
}
/** Locator prefix of a new sandbox's screen, followed by its preset host (env names cannot start with `+`). */
export const NEW_SANDBOX = "+sandbox:";

/** A sandbox's VM as last read; `unknown` when reading it failed. */
export type VmState = SandboxStatus | { state: "unknown"; error: string };

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
export function uptime(startedAt: number): string {
	const minutes = Math.floor((Date.now() - startedAt) / 60_000);
	if (minutes < 1) return "less than a minute";
	if (minutes < 60) return `${minutes} min`;
	if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h`;
	return `${Math.floor(minutes / 1440)} d`;
}
/** A list row's word on an environment's last test. */
export const testSummary = (test: EnvTest | undefined): string =>
	test === undefined ? "Not tested" : test.ok ? `${test.platform} · ${test.latencyMs} ms` : "Failed";

/** Whether an SSH env's last test found a runtime for sandboxes. */
export function hostsSandboxes(env: EnvSummary): boolean {
	return env.test?.ok === true && env.test.sandboxes !== undefined && env.test.sandboxes.runtime !== "none";
}

/** The reducer of long work without a guess: the value stays as it is until the work's state arrives. */
export const keep = (value: null): null => value;
