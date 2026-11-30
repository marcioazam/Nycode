// The Bypass Permissions state of the running process. The environment variable is the state: the native gate reads it, the
// subagents started later inherit it, and the `/bypass` command and the native permission gate go through here.
const VAR = "NYCODE_BYPASS_PERMISSIONS";

let modeEpoch = 0;

/** Monotonic epoch incremented whenever bypass or permission mode changes, used for anti-TOCTOU checks across awaits. */
export function permissionModeEpoch(): number {
	return modeEpoch;
}

/** Explicitly advances the permission mode epoch when permission mode settings change. */
export function bumpPermissionModeEpoch(): number {
	modeEpoch += 1;
	return modeEpoch;
}

/** Whether permission prompts are auto-approved now. */
export function isBypassOn(): boolean {
	return ["1", "true", "on", "yes"].includes((process.env[VAR] ?? "").toLowerCase());
}

/** Sets Bypass Permissions for this process (startup flag, `/bypass`, plan execution). */
export function setBypassState(on: boolean): void {
	process.env[VAR] = on ? "1" : "0";
	modeEpoch += 1;
}
