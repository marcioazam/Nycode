// Vitest global setup: builds the daemon the tests run, so they never run a stale build after its source changed.

import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

/**
 * Builds ../../daemon with cargo (about two seconds when it is up to date), unless `NYCODE_ENV_DAEMON` names a built one.
 * Cargo runs in the daemon's directory: rustup and cargo read its toolchain and config only there.
 */
export default function setup(): void {
	if (process.env.NYCODE_ENV_DAEMON !== undefined) return;
	try {
		execFileSync("cargo", ["build", "--locked"], {
			cwd: resolve(import.meta.dirname, "../../daemon"),
			stdio: "inherit",
		});
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === "ENOENT") {
			throw new Error(
				"The nycode-env tests build the daemon with cargo, which is not installed: see https://rustup.rs",
			);
		}
		throw error;
	}
}
