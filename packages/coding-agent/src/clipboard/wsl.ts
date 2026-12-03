import { readFileSync } from "node:fs";

/** Windows Subsystem for Linux, where Windows executables are reachable through interop. */
export function isWSL(env: NodeJS.ProcessEnv = process.env): boolean {
	if (env.WSL_DISTRO_NAME || env.WSLENV) {
		return true;
	}

	try {
		const release = readFileSync("/proc/version", "utf-8");
		return /microsoft|wsl/i.test(release);
	} catch {
		return false;
	}
}

/**
 * A PowerShell single-quoted string literal for `value`. PowerShell also closes the literal at the typographic
 * quotes U+2018 to U+201B, so each is doubled like `'`; a path with one of them would otherwise end the string.
 */
export function quotePowerShellString(value: string): string {
	return `'${value.replace(/['\u2018\u2019\u201A\u201B]/g, (quote) => quote + quote)}'`;
}
