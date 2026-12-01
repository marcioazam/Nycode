/**
 * Fail-closed socket directory and 0600 peer-token management for local
 * cross-session UDS messaging.
 *
 * Security invariants:
 * - Prefers `$XDG_RUNTIME_DIR/nycode-socks`, falls back to `/tmp/nycode-socks-<uid>`.
 * - Uses `lstatSync` (never `statSync`) to reject pre-planted symlinks, non-directories,
 *   foreign ownership, or group/world permissions (`mode & 0o077 !== 0`).
 * - Never deletes, opens, or chmods a failing directory (fail-closed).
 */

import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

export class SocketDirSecurityError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "SocketDirSecurityError";
	}
}

export function currentUid(): number {
	return typeof process.getuid === "function" ? process.getuid() : 0;
}

export function resolveSocketDir(env: NodeJS.ProcessEnv = process.env, uid: number = currentUid()): string {
	const xdg = env.XDG_RUNTIME_DIR?.trim();
	if (xdg && path.isAbsolute(xdg)) {
		return path.join(xdg, "nycode-socks");
	}
	return path.join("/tmp", `nycode-socks-${uid}`);
}

/**
 * Create (if absent) and validate a private `0o700` socket directory owned by `expectedUid`.
 * Throws `SocketDirSecurityError` fail-closed on any symlink, permission, or ownership anomaly.
 */
export function ensureSecureSocketDir(dir: string, expectedUid: number = currentUid()): string {
	try {
		fs.mkdirSync(dir, { mode: 0o700 });
	} catch (err) {
		const code = (err as NodeJS.ErrnoException).code;
		if (code !== "EEXIST") {
			throw new SocketDirSecurityError(
				`Failed to create socket directory "${dir}": ${err instanceof Error ? err.message : String(err)}`,
			);
		}
	}

	let stat: fs.Stats;
	try {
		stat = fs.lstatSync(dir);
	} catch (err) {
		throw new SocketDirSecurityError(
			`Failed to inspect socket directory "${dir}": ${err instanceof Error ? err.message : String(err)}`,
		);
	}

	if (stat.isSymbolicLink()) {
		throw new SocketDirSecurityError(`Refusing to use symlink socket directory: "${dir}"`);
	}
	if (!stat.isDirectory()) {
		throw new SocketDirSecurityError(`Socket directory path is not a directory: "${dir}"`);
	}
	if (stat.uid !== expectedUid) {
		throw new SocketDirSecurityError(
			`Socket directory "${dir}" is owned by uid ${stat.uid}, expected ${expectedUid}`,
		);
	}
	if ((stat.mode & 0o077) !== 0) {
		throw new SocketDirSecurityError(
			`Socket directory "${dir}" has unsafe permissions 0o${(stat.mode & 0o777).toString(8)} (expected 0o700)`,
		);
	}
	return dir;
}

const PEER_TOKEN_FILE = "peer.token";

function validateTokenFile(tokenPath: string, expectedUid: number): void {
	const stat = fs.lstatSync(tokenPath);
	if (stat.isSymbolicLink() || !stat.isFile()) {
		throw new SocketDirSecurityError(`Peer token path "${tokenPath}" must be a regular file`);
	}
	if (stat.uid !== expectedUid) {
		throw new SocketDirSecurityError(`Peer token "${tokenPath}" owned by uid ${stat.uid}, expected ${expectedUid}`);
	}
	if ((stat.mode & 0o077) !== 0) {
		throw new SocketDirSecurityError(
			`Peer token "${tokenPath}" has unsafe permissions 0o${(stat.mode & 0o777).toString(8)} (expected 0o600)`,
		);
	}
}

/**
 * Ensure and return the 32-byte hex peer authentication token (`0o600`) inside `dir`.
 */
export function ensurePeerToken(dir: string, expectedUid: number = currentUid()): string {
	ensureSecureSocketDir(dir, expectedUid);
	const tokenPath = path.join(dir, PEER_TOKEN_FILE);
	if (!fs.existsSync(tokenPath)) {
		const token = crypto.randomBytes(32).toString("hex");
		try {
			fs.writeFileSync(tokenPath, token, { encoding: "utf-8", mode: 0o600, flag: "wx" });
			fs.chmodSync(tokenPath, 0o600);
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
		}
	}
	validateTokenFile(tokenPath, expectedUid);
	const token = fs.readFileSync(tokenPath, "utf-8").trim();
	if (!/^[0-9a-f]{64}$/.test(token)) {
		throw new SocketDirSecurityError(`Corrupt peer token in "${tokenPath}"`);
	}
	return token;
}

export function verifyPeerToken(presented: string, expected: string): boolean {
	const a = Buffer.from(presented, "utf-8");
	const b = Buffer.from(expected, "utf-8");
	return a.length === b.length && crypto.timingSafeEqual(a, b);
}
