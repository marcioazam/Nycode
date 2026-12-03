import { createHash } from "node:crypto";
import { type Dirent, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import lockfile from "proper-lockfile";
import { CONFIG_DIR_NAME } from "../../config.ts";
import { atomicWriteFileSync } from "../../fs/atomic-write.ts";
import { canonicalizePath, pathsEqual, resolvePath } from "../../fs/paths.ts";
import { stripBom } from "../../text/bom.ts";

export type ProjectTrustDecision = boolean | null;

export interface ProjectTrustStoreEntry {
	path: string;
	decision: boolean;
}

export interface ProjectTrustUpdate {
	path: string;
	decision: ProjectTrustDecision;
}

export interface ProjectTrustOption {
	label: string;
	trusted: boolean;
	updates: ProjectTrustUpdate[];
	savedPath?: string;
}

type TrustFile = Record<string, boolean | null | undefined>;
type TrustDigestFile = Record<string, string | undefined>;

const TRUST_SCAN_SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".venv", "__pycache__", "target"]);
const MAX_TRUST_SCAN_DEPTH = 8;
/** Files above this size enter the digest by size and mtime, so a skill with large assets does not slow every check. */
const MAX_TRUST_HASHED_FILE_BYTES = 1024 * 1024;

const TRUST_REQUIRING_PROJECT_CONFIG_RESOURCES = [
	"settings.json",
	"mcp.json",
	"extensions",
	"skills",
	"prompts",
	"themes",
	"SYSTEM.md",
	"APPEND_SYSTEM.md",
	// Picks the models subagents run on (extensions/subagent/routing/policy.ts).
	"subagent-routing.json",
] as const;

const CLAUDE_TRUST_RESOURCES = [
	"settings.json",
	"settings.local.json",
	"agents",
	"commands",
	"hooks",
	"skills",
] as const;

function normalizeCwd(cwd: string): string {
	return canonicalizePath(resolvePath(cwd));
}

function collectDigestFiles(targetPath: string, out: string[], depth = 0, visited = new Set<string>()): void {
	if (depth > MAX_TRUST_SCAN_DEPTH || !existsSync(targetPath)) return;
	let stats: ReturnType<typeof statSync>;
	try {
		stats = statSync(targetPath);
	} catch {
		return;
	}
	if (stats.isFile()) {
		out.push(targetPath);
		return;
	}
	if (!stats.isDirectory()) return;
	try {
		const real = realpathSync(targetPath);
		if (visited.has(real)) return;
		visited.add(real);
	} catch {
		return;
	}
	let entries: Dirent[];
	try {
		entries = readdirSync(targetPath, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entry of entries) {
		const name = String(entry.name);
		if (TRUST_SCAN_SKIP_DIRS.has(name)) continue;
		const childPath = join(targetPath, name);
		if (entry.isDirectory() || entry.isSymbolicLink() || entry.isFile()) {
			collectDigestFiles(childPath, out, depth + 1, visited);
		}
	}
}

/**
 * Deterministic SHA-256 over all trust-sensitive project configuration files in `cwd`.
 * Mutating `.nycode/*`, `.claude/*`, or `.agents/skills/*` after trusting a folder changes this
 * digest and invalidates the saved `true` decision until re-approved.
 */
export function computeProjectTrustDigest(cwd: string): string {
	const rootDir = normalizeCwd(cwd);
	const homeDir = canonicalizePath(resolvePath(process.env.HOME || homedir()));
	const userAgentsSkillsDir = join(homeDir, ".agents", "skills");
	const files: string[] = [];

	const configDir = join(rootDir, CONFIG_DIR_NAME);
	for (const entry of TRUST_REQUIRING_PROJECT_CONFIG_RESOURCES) {
		collectDigestFiles(join(configDir, entry), files);
	}
	const claudeDir = join(rootDir, ".claude");
	for (const entry of CLAUDE_TRUST_RESOURCES) {
		collectDigestFiles(join(claudeDir, entry), files);
	}
	const agentsSkillsDir = join(rootDir, ".agents", "skills");
	if (!pathsEqual(agentsSkillsDir, userAgentsSkillsDir)) {
		collectDigestFiles(agentsSkillsDir, files);
	}

	const entries = files
		.map((filePath) => {
			try {
				const rel = relative(rootDir, filePath).split(sep).join("/");
				const stats = statSync(filePath);
				const digest =
					stats.size > MAX_TRUST_HASHED_FILE_BYTES
						? `size:${stats.size}:mtime:${stats.mtimeMs}`
						: createHash("sha256").update(readFileSync(filePath)).digest("hex");
				return `${rel}\0${digest}`;
			} catch {
				return undefined;
			}
		})
		.filter((line): line is string => line !== undefined)
		.sort();

	return createHash("sha256").update(entries.join("\n")).digest("hex");
}

/** Trust file keys naming `path`. Usually one; several on Windows when saved with different casing. */
function findTrustFileKeys(data: Record<string, unknown>, path: string): string[] {
	return Object.keys(data).filter((key) => pathsEqual(key, path));
}

function isDigestValid(digests: TrustDigestFile, key: string): boolean {
	const recorded = findTrustFileKeys(digests, key)
		.map((digestKey) => digests[digestKey])
		.find((val): val is string => typeof val === "string");
	if (recorded === undefined) return true;
	return computeProjectTrustDigest(key) === recorded;
}

function findNearestTrustEntry(data: TrustFile, digests: TrustDigestFile, cwd: string): ProjectTrustStoreEntry | null {
	let currentDir = normalizeCwd(cwd);
	while (true) {
		for (const key of findTrustFileKeys(data, currentDir)) {
			const value = data[key];
			if (value === false) {
				return { path: key, decision: false };
			}
			if (value === true) {
				if (!isDigestValid(digests, key)) {
					return null;
				}
				return { path: key, decision: true };
			}
		}

		const parentDir = dirname(currentDir);
		if (parentDir === currentDir) {
			return null;
		}
		currentDir = parentDir;
	}
}

export function getProjectTrustParentPath(cwd: string): string | undefined {
	const trustPath = normalizeCwd(cwd);
	const parentDir = dirname(trustPath);
	return parentDir === trustPath ? undefined : parentDir;
}

export function getProjectTrustOptions(
	cwd: string,
	// Read by truthiness: undefined and absent mean the same (ADR-0023).
	options?: { includeSessionOnly?: boolean | undefined },
): ProjectTrustOption[] {
	const trustPath = normalizeCwd(cwd);
	const trustOptions: ProjectTrustOption[] = [
		{ label: "Trust", trusted: true, updates: [{ path: trustPath, decision: true }], savedPath: trustPath },
	];
	const parentPath = getProjectTrustParentPath(cwd);
	if (parentPath !== undefined) {
		trustOptions.push({
			label: `Trust parent folder (${parentPath})`,
			trusted: true,
			updates: [
				{ path: parentPath, decision: true },
				{ path: trustPath, decision: null },
			],
			savedPath: parentPath,
		});
	}
	if (options?.includeSessionOnly) {
		trustOptions.push({ label: "Trust (this session only)", trusted: true, updates: [] });
	}
	trustOptions.push({
		label: "Do not trust",
		trusted: false,
		updates: [{ path: trustPath, decision: false }],
		savedPath: trustPath,
	});
	if (options?.includeSessionOnly) {
		trustOptions.push({ label: "Do not trust (this session only)", trusted: false, updates: [] });
	}
	return trustOptions;
}

function readTrustFile(path: string): TrustFile {
	if (!existsSync(path)) {
		return {};
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(stripBom(readFileSync(path, "utf-8")));
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to read trust store ${path}: ${message}`);
	}

	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		throw new Error(`Invalid trust store ${path}: expected an object`);
	}

	const data: TrustFile = {};
	for (const [key, value] of Object.entries(parsed)) {
		if (value !== true && value !== false && value !== null) {
			throw new Error(`Invalid trust store ${path}: value for ${JSON.stringify(key)} must be true, false, or null`);
		}
		data[key] = value;
	}
	return data;
}

/** Owner-only on every write: an existing file keeps its mode through an atomic replace, so a store left wider by an older version is tightened here. */
function writeTrustStoreFile(path: string, data: object): void {
	mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
	atomicWriteFileSync(path, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
}

function writeTrustFile(path: string, data: TrustFile): void {
	const sorted: TrustFile = {};
	for (const key of Object.keys(data).sort()) {
		const value = data[key];
		if (value === true || value === false || value === null) {
			sorted[key] = value;
		}
	}
	writeTrustStoreFile(path, sorted);
}

/**
 * A missing file is an empty store. A corrupt one fails like `readTrustFile`: reading it as empty would make every
 * saved `true` look like a trust saved before digests existed, and `getEntry` would re-bind it to whatever the project
 * configuration is now.
 */
function readTrustDigestFile(path: string): TrustDigestFile {
	if (!existsSync(path)) return {};
	let parsed: unknown;
	try {
		parsed = JSON.parse(stripBom(readFileSync(path, "utf-8")));
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to read trust digest store ${path}: ${message}`);
	}
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		throw new Error(`Invalid trust digest store ${path}: expected an object`);
	}
	const digests: TrustDigestFile = {};
	for (const [key, value] of Object.entries(parsed)) {
		if (typeof value !== "string") {
			throw new Error(`Invalid trust digest store ${path}: value for ${JSON.stringify(key)} must be a string`);
		}
		digests[key] = value;
	}
	return digests;
}

function writeTrustDigestFile(path: string, digests: TrustDigestFile): void {
	const sorted: TrustDigestFile = {};
	for (const key of Object.keys(digests).sort()) {
		const value = digests[key];
		if (typeof value === "string") sorted[key] = value;
	}
	writeTrustStoreFile(path, sorted);
}

function acquireTrustLockSync(path: string): () => void {
	const trustDir = dirname(path);
	mkdirSync(trustDir, { recursive: true, mode: 0o700 });
	const maxAttempts = 10;
	const delayMs = 20;
	let lastError: unknown;

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			return lockfile.lockSync(trustDir, { realpath: false, lockfilePath: `${path}.lock` });
		} catch (error) {
			const code =
				typeof error === "object" && error !== null && "code" in error
					? String((error as { code?: unknown }).code)
					: undefined;
			if (code !== "ELOCKED" || attempt === maxAttempts) {
				throw error;
			}
			lastError = error;
			const start = Date.now();
			while (Date.now() - start < delayMs) {
				// Sleep synchronously to avoid changing trust store callers to async.
			}
		}
	}

	if (lastError instanceof Error) {
		throw lastError;
	}
	throw new Error("Failed to acquire trust store lock");
}

function withTrustFileLock<T>(path: string, fn: () => T): T {
	const release = acquireTrustLockSync(path);
	try {
		return fn();
	} finally {
		release();
	}
}

/**
 * Returns true when cwd has project-local resources that must be gated by
 * project trust: trust-requiring entries under cwd/.nycode, or .agents/skills in
 * cwd or one of its ancestors. Returns false when no such project resources
 * exist. The home directory's .agents/skills is never a project resource (D-62:
 * nycode does not load it at all) and is ignored here, even when cwd is $HOME.
 */
export function hasTrustRequiringProjectResources(cwd: string): boolean {
	const homeDir = canonicalizePath(resolvePath(process.env.HOME || homedir()));
	const userAgentsSkillsDir = join(homeDir, ".agents", "skills");
	let currentDir = canonicalizePath(resolvePath(cwd));

	const configDir = join(currentDir, CONFIG_DIR_NAME);
	if (TRUST_REQUIRING_PROJECT_CONFIG_RESOURCES.some((entry) => existsSync(join(configDir, entry)))) {
		return true;
	}

	while (true) {
		const agentsSkillsDir = join(currentDir, ".agents", "skills");
		if (!pathsEqual(agentsSkillsDir, userAgentsSkillsDir) && existsSync(agentsSkillsDir)) {
			return true;
		}

		const parentDir = dirname(currentDir);
		if (parentDir === currentDir) {
			return false;
		}
		currentDir = parentDir;
	}
}

export class ProjectTrustStore {
	private trustPath: string;
	private digestPath: string;

	constructor(agentDir: string) {
		const resolvedDir = resolvePath(agentDir);
		this.trustPath = join(resolvedDir, "trust.json");
		this.digestPath = join(resolvedDir, "trust-digests.json");
	}

	get(cwd: string): ProjectTrustDecision {
		return this.getEntry(cwd)?.decision ?? null;
	}

	getEntry(cwd: string): ProjectTrustStoreEntry | null {
		return withTrustFileLock(this.trustPath, () => {
			const data = readTrustFile(this.trustPath);
			const digests = readTrustDigestFile(this.digestPath);
			const entry = findNearestTrustEntry(data, digests, cwd);
			// A trust saved before digests existed is bound to the configuration as it is now, so a later change to it
			// asks again instead of staying trusted forever.
			if (entry?.decision === true && findTrustFileKeys(digests, entry.path).length === 0) {
				digests[entry.path] = computeProjectTrustDigest(entry.path);
				writeTrustDigestFile(this.digestPath, digests);
			}
			return entry;
		});
	}

	/** Whether `cwd` (or its trusted ancestor) has a saved `true` decision whose config digest changed. */
	isDigestStale(cwd: string): boolean {
		return withTrustFileLock(this.trustPath, () => {
			const data = readTrustFile(this.trustPath);
			const digests = readTrustDigestFile(this.digestPath);
			let currentDir = normalizeCwd(cwd);
			while (true) {
				for (const key of findTrustFileKeys(data, currentDir)) {
					const value = data[key];
					if (value === false) return false;
					if (value === true) return !isDigestValid(digests, key);
				}
				const parentDir = dirname(currentDir);
				if (parentDir === currentDir) return false;
				currentDir = parentDir;
			}
		});
	}

	set(cwd: string, decision: ProjectTrustDecision): void {
		this.setMany([{ path: cwd, decision }]);
	}

	setMany(decisions: ProjectTrustUpdate[]): void {
		withTrustFileLock(this.trustPath, () => {
			const data = readTrustFile(this.trustPath);
			const digests = readTrustDigestFile(this.digestPath);
			let digestsChanged = false;
			for (const { path, decision } of decisions) {
				const key = normalizeCwd(path);
				for (const existingKey of findTrustFileKeys(data, key)) {
					delete data[existingKey];
				}
				for (const existingDigestKey of findTrustFileKeys(digests, key)) {
					delete digests[existingDigestKey];
					digestsChanged = true;
				}
				if (decision !== null) {
					data[key] = decision;
					if (decision === true) {
						digests[key] = computeProjectTrustDigest(key);
						digestsChanged = true;
					}
				}
			}
			writeTrustFile(this.trustPath, data);
			if (digestsChanged) {
				writeTrustDigestFile(this.digestPath, digests);
			}
		});
	}
}
