// The Bypass Permissions state of the running process. The environment variable is the state: the native gate reads it, the
// subagents started later inherit it, and the `/bypass` command and the native permission gate go through here.

import { readManagedSettings } from "../../extensions/_shared/settings/managed-settings.ts";
import { isRecord } from "../../extensions/_shared/util/values.ts";

const VAR = "NYCODE_BYPASS_PERMISSIONS";
const MODE_VAR = "NYCODE_PERMISSION_MODE";
let epoch = 0;

let bypassDisabledByCli = false;

/** Locks bypass permissions off for the current process (e.g. `--restricted`). */
export function setBypassDisabledByCli(disabled: boolean): void {
	bypassDisabledByCli = disabled;
	if (disabled) process.env[VAR] = "0";
}

/** Whether managed policy (`disableBypassPermissionsMode: "disable"`) or CLI policy disables bypass. */
export function isBypassDisabledByPolicy(): boolean {
	if (bypassDisabledByCli) return true;
	const managed = readManagedSettings();
	if (managed.disableBypassPermissionsMode === "disable") return true;
	if (isRecord(managed.permissions) && managed.permissions.disableBypassPermissionsMode === "disable") return true;
	return false;
}

/** Whether permission prompts are auto-approved now. */
export function isBypassOn(): boolean {
	if (isBypassDisabledByPolicy()) return false;
	return ["1", "true", "on", "yes"].includes((process.env[VAR] ?? "").toLowerCase());
}

/** Sets Bypass Permissions for this process (startup flag, `/bypass`, plan execution). */
export function setBypassState(on: boolean): void {
	if (on && isBypassDisabledByPolicy()) {
		process.env[VAR] = "0";
		return;
	}
	process.env[VAR] = on ? "1" : "0";
	epoch++;
}

/** Records that the permission mode or the bypass changed (the mode controller calls it on every real change). */
export function bumpPermissionEpoch(): void {
	epoch++;
}

/**
 * The permission state as one comparable value: the change counter plus the two variables, so a change made through
 * the environment alone is caught too. The gate compares it across a confirmation prompt (TOCTOU).
 */
export function permissionStateToken(): string {
	return `${epoch}|${process.env[MODE_VAR] ?? ""}|${process.env[VAR] ?? ""}`;
}
