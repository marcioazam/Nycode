/**
 * Declarative write-scope enforcement (`allowed_edit_surfaces` / `## Allowed edit surfaces`)
 * with linear-time secret masking in diagnostics and child-side `tool_call` enforcement.
 */

import * as path from "node:path";

export const ALLOWED_EDIT_SURFACES_ENV = "NYCODE_ALLOWED_EDIT_SURFACES";

export type EditSurfaceValidationResult =
	| { readonly kind: "valid"; readonly surfaces: readonly string[] }
	| { readonly kind: "invalid"; readonly diagnostics: readonly string[] };

export type EditSurfaceEnforcementResult =
	| { readonly kind: "allow" }
	| { readonly kind: "block"; readonly reason: string };

/**
 * Linear-time secret masker (no nested quantifiers / catastrophic backtracking).
 * Redacts common API keys, bearer tokens, private key headers, and key=value secrets.
 */
export function maskSecrets(text: string): string {
	let out = text;
	// PEM private key blocks (single-line or multi-line header markers)
	out = out.replace(
		/-----BEGIN [A-Z0-9 ]{1,40}PRIVATE KEY-----[\s\S]{0,8192}?-----END [A-Z0-9 ]{1,40}PRIVATE KEY-----/g,
		"[REDACTED_PRIVATE_KEY]",
	);
	// Known prefixed tokens (OpenAI, Anthropic, GitHub, Slack, AWS, Google, npm, etc.)
	out = out.replace(
		/\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|npm_[A-Za-z0-9]{20,})\b/g,
		"[REDACTED_SECRET]",
	);
	// Authorization Bearer tokens
	out = out.replace(/(Bearer\s+)[A-Za-z0-9._~+/-]{12,}=*/gi, "$1[REDACTED_SECRET]");
	// Key-value secret assignments (api_key=..., token:..., secret=..., password=...)
	out = out.replace(
		/\b(api[_-]?key|access[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|password|passwd|token)\s*([:=])\s*(['"]?)([^\s'",;]{8,})\3/gi,
		"$1$2$3[REDACTED_SECRET]$3",
	);
	return out;
}

const WINDOWS_ABS_RE = /^[A-Za-z]:[\\/]/;
const UNC_ABS_RE = /^\\\\/;

/** Validate a list of relative path / glob edit surfaces. Rejects absolutes, `..`, root `.` and root wildcards. */
export function validateEditSurfaces(rawSurfaces: readonly string[]): EditSurfaceValidationResult {
	if (rawSurfaces.length === 0) {
		return {
			kind: "invalid",
			diagnostics: ["allowed_edit_surfaces must contain at least one relative path or glob."],
		};
	}

	const normalized: string[] = [];
	const diagnostics: string[] = [];

	for (const entry of rawSurfaces) {
		const trimmed = entry.trim();
		const safeEntry = maskSecrets(trimmed);
		if (!trimmed) {
			diagnostics.push("Empty edit surface entry is not allowed.");
			continue;
		}
		if (trimmed.includes("\0")) {
			diagnostics.push(`Invalid edit surface "${safeEntry}": null byte is not allowed.`);
			continue;
		}
		if (trimmed.startsWith("/") || WINDOWS_ABS_RE.test(trimmed) || UNC_ABS_RE.test(trimmed)) {
			diagnostics.push(`Invalid edit surface "${safeEntry}": absolute paths are forbidden.`);
			continue;
		}
		const posix = trimmed.replaceAll("\\", "/").replace(/^\.\//, "").replace(/\/+$/, "");
		if (!posix || posix === "." || posix === "*" || posix === "**" || posix === "**/*") {
			diagnostics.push(`Invalid edit surface "${safeEntry}": root-wide edit surface is forbidden.`);
			continue;
		}
		const segments = posix.split("/");
		if (segments.some((seg) => seg === "..")) {
			diagnostics.push(`Invalid edit surface "${safeEntry}": parent directory traversal ("..") is forbidden.`);
			continue;
		}
		if (segments.some((seg) => seg === "" || seg === ".")) {
			diagnostics.push(`Invalid edit surface "${safeEntry}": redundant path segment is not allowed.`);
			continue;
		}
		normalized.push(posix);
	}

	if (diagnostics.length > 0) {
		return { kind: "invalid", diagnostics };
	}
	return { kind: "valid", surfaces: [...new Set(normalized)] };
}

/** Extract `## Allowed edit surfaces` bullet/line items from a task prompt, if present. */
export function parseAllowedEditSurfacesSection(task: string): string[] | undefined {
	const lines = task.split(/\r?\n/);
	const headingIndex = lines.findIndex((line) => /^##\s+Allowed edit surfaces\s*$/i.test(line.trim()));
	if (headingIndex === -1) return undefined;
	const surfaces: string[] = [];
	for (let i = headingIndex + 1; i < lines.length; i++) {
		const line = lines[i].trim();
		if (/^#{1,6}\s+/.test(line)) break;
		if (!line) continue;
		const cleaned = line
			.replace(/^[-*]\s+/, "")
			.replace(/^`(.+)`$/, "$1")
			.trim();
		if (cleaned) surfaces.push(cleaned);
	}
	return surfaces;
}

/** Linear-time glob matcher supporting `*`, `?`, and `**` over POSIX-normalized relative paths. */
function matchGlobSegment(pattern: string, segment: string): boolean {
	let p = 0;
	let s = 0;
	let starIdx = -1;
	let matchIdx = 0;
	while (s < segment.length) {
		if (p < pattern.length && (pattern[p] === "?" || pattern[p] === segment[s])) {
			p++;
			s++;
		} else if (p < pattern.length && pattern[p] === "*") {
			starIdx = p;
			matchIdx = s;
			p++;
		} else if (starIdx !== -1) {
			p = starIdx + 1;
			matchIdx++;
			s = matchIdx;
		} else {
			return false;
		}
	}
	while (p < pattern.length && pattern[p] === "*") p++;
	return p === pattern.length;
}

function matchSurfacePattern(surface: string, relPosix: string): boolean {
	// Exact file or directory prefix match (when no glob wildcard is present)
	if (!surface.includes("*") && !surface.includes("?")) {
		return relPosix === surface || relPosix.startsWith(`${surface}/`);
	}
	const patSegs = surface.split("/");
	const pathSegs = relPosix.split("/");
	const memo = new Map<number, boolean>();
	const width = pathSegs.length + 1;

	const dfs = (patIdx: number, segIdx: number): boolean => {
		const key = patIdx * width + segIdx;
		const cached = memo.get(key);
		if (cached !== undefined) return cached;
		let matched = false;
		if (patIdx === patSegs.length) {
			matched = segIdx === pathSegs.length;
		} else if (patSegs[patIdx] === "**") {
			matched = dfs(patIdx + 1, segIdx) || (segIdx < pathSegs.length && dfs(patIdx, segIdx + 1));
		} else if (segIdx < pathSegs.length && matchGlobSegment(patSegs[patIdx], pathSegs[segIdx])) {
			matched = dfs(patIdx + 1, segIdx + 1);
		}
		memo.set(key, matched);
		return matched;
	};
	return dfs(0, 0);
}

/** Return true iff `targetPath` resolves inside `cwd` and matches at least one allowed surface. */
export function isPathWithinEditSurfaces(targetPath: string, cwd: string, surfaces: readonly string[]): boolean {
	if (!targetPath || targetPath.includes("\0") || surfaces.length === 0) return false;
	const resolvedCwd = path.resolve(cwd);
	const resolvedTarget = path.resolve(resolvedCwd, targetPath);
	const rel = path.relative(resolvedCwd, resolvedTarget);
	if (!rel || rel === "." || rel.startsWith("..") || path.isAbsolute(rel)) return false;
	const relPosix = rel.replaceAll("\\", "/");
	return surfaces.some((surface) => matchSurfacePattern(surface, relPosix));
}

export function serializeEditSurfacesEnv(surfaces: readonly string[]): Record<string, string> {
	return { [ALLOWED_EDIT_SURFACES_ENV]: JSON.stringify(surfaces) };
}

export function readEditSurfacesEnv(
	env: Record<string, string | undefined> = process.env,
): readonly string[] | undefined {
	const raw = env[ALLOWED_EDIT_SURFACES_ENV];
	if (!raw) return undefined;
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return undefined;
		const items = parsed.filter((item): item is string => typeof item === "string");
		const checked = validateEditSurfaces(items);
		return checked.kind === "valid" ? checked.surfaces : undefined;
	} catch {
		return undefined;
	}
}

const WRITE_TOOLS = new Set(["write", "edit", "multi_edit", "Write", "Edit", "MultiEdit"]);

/** Enforce `NYCODE_ALLOWED_EDIT_SURFACES` on write/edit tool calls inside a subagent. */
export function enforceChildEditSurface(
	toolName: string,
	input: unknown,
	cwd: string,
	env: Record<string, string | undefined> = process.env,
): EditSurfaceEnforcementResult {
	if (!WRITE_TOOLS.has(toolName)) return { kind: "allow" };
	const surfaces = readEditSurfacesEnv(env);
	if (!surfaces) return { kind: "allow" };
	const record = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : undefined;
	const rawPath =
		typeof record?.path === "string"
			? record.path
			: typeof record?.file_path === "string"
				? record.file_path
				: undefined;
	if (!rawPath) {
		return {
			kind: "block",
			reason: `Tool "${toolName}" missing target path under allowed_edit_surfaces enforcement.`,
		};
	}
	if (!isPathWithinEditSurfaces(rawPath, cwd, surfaces)) {
		return {
			kind: "block",
			reason: `Path "${maskSecrets(rawPath)}" is outside allowed_edit_surfaces: [${surfaces.join(", ")}].`,
		};
	}
	return { kind: "allow" };
}
