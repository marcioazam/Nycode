// The terminal host program's startup: arguments, logging, the process lock, the socket address, the shared secret
// and libghostty. Imported before anything else of the host: taking the lock and loading everything here keeps the
// order main.ts had (a second host for the same data directory exits before any other work).

import { readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { takeProcessLock } from "../../../../src/runtime/server/process-lock.ts";
import { Ghostty } from "../../protocol/ghostty/loader.ts";
import { terminalHostAddress, terminalHostToken, terminalHostVersion } from "../detached.ts";

const directoryArgument = process.argv[2];
if (!directoryArgument) throw new Error("usage: main.ts <data directory>");
export const directory = directoryArgument;
export const log = (message: string) => console.error(`${new Date().toISOString()} ${message}`);

const addressForLock = await terminalHostAddress(directory);
try {
	await takeProcessLock(`p2:terminals:${addressForLock}`);
} catch {
	// Another host serves this data directory.
	process.exit(0);
}
export const address = await terminalHostAddress(directory);
// We hold the lock: a socket file left behind is a killed host's.
if (!address.startsWith("\0") && !address.startsWith("\\\\")) await rm(address, { force: true });
/** The envs plugin's sandbox launcher (this host is a separate program, not a facet: no `pluginFile`). */
export const sandboxLauncher = fileURLToPath(new URL("../../../envs/sandbox/", import.meta.url));
export const version = await terminalHostVersion(fileURLToPath(new URL("../../../../", import.meta.url)));
/** The shared secret every connection's first frame must carry; stable in the private data directory. */
export const token = await terminalHostToken(directory);
export const ghostty = await Ghostty.load(
	await readFile(new URL("../../vendor/ghostty/ghostty-vt.wasm", import.meta.url)),
);
