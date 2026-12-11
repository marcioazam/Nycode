/**
 * Marketplace catalog resolution (`.claude-plugin/marketplace.json`),
 * `renames`, `strictKnownMarketplaces` / `blockedMarketplaces` enforcement,
 * hardened `git-subdir` clone, and SHA-256 verified `archive` fetch.
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import type { ManagedExtensionPolicy, MarketplaceMatcher } from "../extensions/types.ts";
import { extractZipSafe, verifySha256 } from "./zip-extract.ts";

export type MarketplacePluginSource =
	| { kind: "directory"; path: string }
	| { kind: "git-subdir"; url: string; subdir: string; ref?: string }
	| { kind: "archive"; url: string; sha256: string };

export interface MarketplacePluginEntry {
	name: string;
	version: string;
	description?: string;
	source: MarketplacePluginSource;
	userConfig?: Record<string, { description?: string; secret?: boolean; required?: boolean }>;
}

export interface MarketplaceManifest {
	name: string;
	plugins: MarketplacePluginEntry[];
	renames: Record<string, string>;
}

export interface MarketplaceTarget {
	name: string;
	url?: string;
	repo?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractHost(rawUrl: string | undefined): string | undefined {
	if (!rawUrl) return undefined;
	try {
		return new URL(rawUrl).hostname.toLowerCase();
	} catch {
		return undefined;
	}
}

function matchesMarketplaceMatcher(target: MarketplaceTarget, matcher: MarketplaceMatcher): boolean {
	switch (matcher.kind) {
		case "name":
			return target.name.toLowerCase() === matcher.name.toLowerCase();
		case "host": {
			const host = extractHost(target.url);
			return host !== undefined && host === matcher.host.toLowerCase();
		}
		case "prefix":
			return target.url?.startsWith(matcher.prefix) ?? false;
		case "repo":
			return target.repo !== undefined && target.repo.toLowerCase() === matcher.repo.toLowerCase();
	}
}

/**
 * Enforces `blockedMarketplaces` and `strictKnownMarketplaces` fail-closed.
 */
export function assertMarketplaceAllowed(target: MarketplaceTarget, policy: ManagedExtensionPolicy): void {
	if (process.env.NYCODE_DISABLE_MARKETPLACE_INSTALL === "1") {
		throw new Error("Marketplace installation is disabled via NYCODE_DISABLE_MARKETPLACE_INSTALL=1");
	}
	if (policy.blockedMarketplaces?.some((matcher) => matchesMarketplaceMatcher(target, matcher))) {
		throw new Error(`Marketplace "${target.name}" is blocked by managed policy (blockedMarketplaces)`);
	}
	if (policy.strictKnownMarketplaces && policy.strictKnownMarketplaces.length > 0) {
		const permitted = policy.strictKnownMarketplaces.some((matcher) => matchesMarketplaceMatcher(target, matcher));
		if (!permitted) {
			throw new Error(`Marketplace "${target.name}" is not in strictKnownMarketplaces`);
		}
	}
}

function parsePluginSource(raw: unknown, marketplaceRoot: string): MarketplacePluginSource {
	if (typeof raw === "string") {
		if (!raw.startsWith("./")) {
			throw new Error(`Relative directory source must start with "./": got "${raw}"`);
		}
		const resolved = path.resolve(marketplaceRoot, raw);
		const rel = path.relative(marketplaceRoot, resolved);
		if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
			throw new Error(`Marketplace directory source escapes marketplace root: "${raw}"`);
		}
		return { kind: "directory", path: resolved };
	}
	if (!isRecord(raw)) {
		throw new Error("Invalid plugin source entry in marketplace.json");
	}
	const kind = raw.source ?? raw.kind;
	if (kind === "git-subdir") {
		const subdir = typeof raw.subdir === "string" ? raw.subdir : typeof raw.path === "string" ? raw.path : undefined;
		if (typeof raw.url !== "string" || subdir === undefined) {
			throw new Error("git-subdir source requires string 'url' and 'subdir' (or 'path')");
		}
		const ref = typeof raw.ref === "string" ? raw.ref : undefined;
		return { kind: "git-subdir", url: raw.url, subdir, ...(ref !== undefined ? { ref } : {}) };
	}
	if (kind === "archive") {
		if (typeof raw.url !== "string" || typeof raw.sha256 !== "string" || raw.sha256.trim().length === 0) {
			throw new Error("archive source requires string 'url' and mandatory 'sha256'");
		}
		return { kind: "archive", url: raw.url, sha256: raw.sha256 };
	}
	throw new Error(`Unsupported marketplace plugin source type: "${String(kind)}"`);
}

export function readMarketplaceManifest(marketplaceRoot: string): MarketplaceManifest {
	const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
	const rawText = fs.readFileSync(manifestPath, "utf-8");
	const parsed: unknown = JSON.parse(rawText);
	if (!isRecord(parsed)) {
		throw new Error(`Invalid marketplace manifest at ${manifestPath}`);
	}
	const name =
		typeof parsed.name === "string" && parsed.name.trim().length > 0
			? parsed.name.trim()
			: path.basename(marketplaceRoot);
	const rawPlugins = Array.isArray(parsed.plugins) ? parsed.plugins : [];
	const plugins: MarketplacePluginEntry[] = [];
	for (const item of rawPlugins) {
		if (!isRecord(item) || typeof item.name !== "string") continue;
		const version = typeof item.version === "string" && item.version.length > 0 ? item.version : "0.0.0";
		const source = parsePluginSource(item.source, marketplaceRoot);
		const userConfig = isRecord(item.userConfig)
			? (item.userConfig as MarketplacePluginEntry["userConfig"])
			: undefined;
		plugins.push({
			name: item.name,
			version,
			...(typeof item.description === "string" ? { description: item.description } : {}),
			source,
			...(userConfig !== undefined ? { userConfig } : {}),
		});
	}
	const renames: Record<string, string> = {};
	if (isRecord(parsed.renames)) {
		for (const [oldName, newName] of Object.entries(parsed.renames)) {
			if (typeof newName === "string" && newName.trim().length > 0) {
				renames[oldName] = newName.trim();
			}
		}
	}
	return { name, plugins, renames };
}

/** Resolve plugin name through the marketplace `renames` table with cycle guard. */
function resolvePluginRename(requestedName: string, renames: Readonly<Record<string, string>>): string {
	let current = requestedName;
	const visited = new Set<string>([current]);
	for (let hop = 0; hop < 16; hop++) {
		const next = renames[current];
		if (!next) return current;
		if (visited.has(next)) {
			throw new Error(`Circular rename detected in marketplace manifest for "${requestedName}"`);
		}
		visited.add(next);
		current = next;
	}
	throw new Error(`Rename chain too deep for plugin "${requestedName}"`);
}

export function findMarketplacePlugin(
	manifest: MarketplaceManifest,
	requestedName: string,
): { entry: MarketplacePluginEntry; resolvedName: string; renamedFrom?: string } {
	const resolvedName = resolvePluginRename(requestedName, manifest.renames);
	const entry = manifest.plugins.find((plugin) => plugin.name === resolvedName);
	if (!entry) {
		throw new Error(`Plugin "${requestedName}" not found in marketplace "${manifest.name}"`);
	}
	return {
		entry,
		resolvedName,
		...(resolvedName !== requestedName ? { renamedFrom: requestedName } : {}),
	};
}

/**
 * The 60 s deadline and 64 MiB cap of the archive download are values decided by the orchestrator on 2026-12-11
 * (reversible; the owner may veto).
 */
const PLUGIN_DOWNLOAD_TIMEOUT_MS = 60_000;
const MAX_ARCHIVE_DOWNLOAD_BYTES = 64 * 1024 * 1024;
/**
 * Deadline of one git/npm child: 10 min, decided by the orchestrator on 2026-12-11. The sibling `package-manager` runs
 * clone and install with no deadline, and npm waits up to 5 min per HTTP request (`fetch-timeout`), so a short bound
 * would kill legitimate installs on slow links.
 */
const PLUGIN_CHILD_TIMEOUT_MS = 600_000;
/** Fetch Standard (HTTP-redirect fetch): a request fails after 20 redirects. */
const MAX_REDIRECTS = 20;

/** Options of every git/npm child: it cannot hang the install for ever (SIGKILL at the deadline). */
export const PLUGIN_CHILD_OPTIONS = { stdio: "pipe", timeout: PLUGIN_CHILD_TIMEOUT_MS, killSignal: "SIGKILL" } as const;

/**
 * Hardened `git-subdir` fetch: disables git hooks and ext protocol, performs
 * shallow sparse checkout, verifies subdir confinement, and copies into `destDir`.
 */
export function fetchGitSubdir(
	source: Extract<MarketplacePluginSource, { kind: "git-subdir" }>,
	destDir: string,
): void {
	const trimmedUrl = source.url.trim();
	if (trimmedUrl.length === 0 || trimmedUrl.startsWith("-")) {
		throw new Error(`Invalid git-subdir url: "${source.url}"`);
	}
	let trimmedRef: string | undefined;
	if (source.ref !== undefined) {
		trimmedRef = source.ref.trim();
		if (trimmedRef.length === 0 || trimmedRef.startsWith("-")) {
			throw new Error(`Invalid git-subdir ref: "${source.ref}"`);
		}
	}
	const cleanSubdir = source.subdir.replaceAll("\\", "/").replace(/^\/+/, "");
	if (cleanSubdir.length === 0 || cleanSubdir.startsWith("-") || cleanSubdir.split("/").includes("..")) {
		throw new Error(`Invalid git-subdir path: "${source.subdir}"`);
	}
	const tmpClone = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-plugin-git-"));
	try {
		const cloneArgs = [
			"clone",
			"-c",
			"core.hooksPath=/dev/null",
			"-c",
			"protocol.ext.allow=never",
			"--depth",
			"1",
			"--sparse",
			"--",
			trimmedUrl,
			tmpClone,
		];
		execFileSync("git", cloneArgs, {
			...PLUGIN_CHILD_OPTIONS,
			env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
		});
		execFileSync("git", ["-C", tmpClone, "sparse-checkout", "set", "--no-cone", "--", cleanSubdir], {
			...PLUGIN_CHILD_OPTIONS,
			env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
		});
		if (trimmedRef !== undefined) {
			execFileSync("git", ["-C", tmpClone, "-c", "core.hooksPath=/dev/null", "checkout", trimmedRef], {
				...PLUGIN_CHILD_OPTIONS,
				env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
			});
		}
		const sourceSubdir = path.resolve(tmpClone, cleanSubdir);
		const rel = path.relative(tmpClone, sourceSubdir);
		if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
			throw new Error(`git-subdir escapes clone root: "${source.subdir}"`);
		}
		const subdirLstat = fs.lstatSync(sourceSubdir, { throwIfNoEntry: false });
		if (!subdirLstat) {
			throw new Error(`git-subdir "${source.subdir}" not found in repository`);
		}
		if (subdirLstat.isSymbolicLink()) {
			throw new Error(`git-subdir "${source.subdir}" cannot be a symlink`);
		}
		if (!subdirLstat.isDirectory()) {
			throw new Error(`git-subdir "${source.subdir}" not found in repository`);
		}
		const realClone = fs.realpathSync(tmpClone);
		const realSubdir = fs.realpathSync(sourceSubdir);
		const realRel = path.relative(realClone, realSubdir);
		if (realRel === ".." || realRel.startsWith(`..${path.sep}`) || path.isAbsolute(realRel)) {
			throw new Error(`git-subdir escapes clone root: "${source.subdir}"`);
		}
		fs.mkdirSync(destDir, { recursive: true, mode: 0o700 });
		fs.cpSync(sourceSubdir, destDir, { recursive: true, dereference: false });
	} finally {
		fs.rmSync(tmpClone, { recursive: true, force: true });
	}
}

function overCap(): Error {
	return new Error(`Plugin archive exceeds the ${MAX_ARCHIVE_DOWNLOAD_BYTES / (1024 * 1024)} MiB limit`);
}

/** Read a body into memory, stopping at the cap (an announced length is only a hint: the stream is what counts). */
async function readCapped(response: Response): Promise<Buffer> {
	const announced = Number(response.headers.get("content-length"));
	if (announced > MAX_ARCHIVE_DOWNLOAD_BYTES) {
		await response.body?.cancel();
		throw overCap();
	}
	if (!response.body) return Buffer.alloc(0);
	const chunks: Uint8Array[] = [];
	let total = 0;
	const reader = response.body.getReader();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > MAX_ARCHIVE_DOWNLOAD_BYTES) {
			await reader.cancel();
			throw overCap();
		}
		chunks.push(value);
	}
	return Buffer.concat(chunks, total);
}

/** GET over https with a 60 s deadline; redirects are followed by hand so none can leave https (CWE-319). */
async function downloadArchive(url: string, doFetch: typeof fetch): Promise<Buffer> {
	const signal = AbortSignal.timeout(PLUGIN_DOWNLOAD_TIMEOUT_MS);
	let current = url;
	for (let hops = 0; hops <= MAX_REDIRECTS; hops++) {
		const response = await doFetch(current, { redirect: "manual", signal });
		if (response.status >= 300 && response.status < 400) {
			const location = response.headers.get("location");
			await response.body?.cancel();
			if (!location) throw new Error(`Plugin archive redirect without a location (${response.status}): ${current}`);
			const next = new URL(location, current);
			if (next.protocol !== "https:") {
				throw new Error(`Plugin archive redirected to a non-https URL, rejected: ${next.protocol}//${next.host}`);
			}
			current = next.href;
			continue;
		}
		if (!response.ok) {
			throw new Error(`Failed to download plugin archive (${response.status}): ${current}`);
		}
		return readCapped(response);
	}
	throw new Error(`Too many redirects downloading plugin archive: ${url}`);
}

function isInside(root: string, target: string): boolean {
	const rel = path.relative(root, target);
	return rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

/** Read a local archive: it must resolve, symlinks included, inside the marketplace root and be a regular file (CWE-22). */
function readLocalArchive(spec: string, marketplaceRoot: string | undefined): Buffer {
	if (marketplaceRoot === undefined) {
		throw new Error(`Local plugin archive "${spec}" needs a marketplace root to be confined to`);
	}
	const lexical = spec.startsWith("file://") ? fileURLToPath(spec) : path.resolve(marketplaceRoot, spec);
	let real: string;
	try {
		real = fs.realpathSync(lexical);
	} catch {
		throw new Error(`Plugin archive is not a regular file: "${spec}"`);
	}
	if (!isInside(fs.realpathSync(marketplaceRoot), real)) {
		throw new Error(`Plugin archive "${spec}" is outside the marketplace`);
	}
	const stat = fs.statSync(real);
	if (!stat.isFile()) throw new Error(`Plugin archive is not a regular file: "${spec}"`);
	if (stat.size > MAX_ARCHIVE_DOWNLOAD_BYTES) throw overCap();
	return fs.readFileSync(real);
}

/**
 * Fetch and extract a `.zip` archive with mandatory SHA-256 verification and
 * zip-slip/symlink/zip-bomb protection. Supports local file paths and `file://` (both confined to the marketplace
 * root) and `https://` (60 s, 64 MiB, https-only redirects).
 */
export async function fetchArchivePlugin(
	source: Extract<MarketplacePluginSource, { kind: "archive" }>,
	destDir: string,
	options?: { marketplaceRoot?: string; fetchImpl?: typeof fetch },
): Promise<void> {
	let archiveBytes: Buffer;
	if (source.url.startsWith("https://")) {
		archiveBytes = await downloadArchive(source.url, options?.fetchImpl ?? fetch);
	} else if (source.url.startsWith("http://")) {
		throw new Error(`Insecure http:// plugin archive URL rejected (use https://): ${source.url}`);
	} else {
		archiveBytes = readLocalArchive(source.url, options?.marketplaceRoot);
	}

	verifySha256(archiveBytes, source.sha256);
	extractZipSafe(archiveBytes, destDir);
}
