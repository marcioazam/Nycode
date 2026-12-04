import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "fs";
import ignore from "ignore";
import { basename, dirname, join, relative, resolve, sep } from "path";
import { CONFIG_DIR_NAME, getAgentDir } from "../config.ts";
import { parseFrontmatter } from "../utils/frontmatter.ts";
import { isPathWithin, resolvePath } from "../utils/paths.ts";
import type { ResourceDiagnostic } from "./diagnostics.ts";
import { createSyntheticSourceInfo, getResourcePathKey, type SourceInfo } from "./source-info.ts";

/** Max name length per spec */
const MAX_NAME_LENGTH = 64;

/** Max description length per spec */
const MAX_DESCRIPTION_LENGTH = 1024;

/** Max optional compatibility field length per Agent Skills spec */
const MAX_COMPATIBILITY_LENGTH = 500;

/** Zero-width and bidi control characters stripped from skill metadata. */
const BIDI_OR_ZW_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

const IGNORE_FILE_NAMES = [".gitignore", ".ignore", ".fdignore"];
const MAX_SKILL_SCAN_DEPTH = 8;
const SKIPPED_SKILL_DIRS = new Set(["node_modules", "dist", "build", ".venv", "__pycache__", "target"]);

type IgnoreMatcher = ReturnType<typeof ignore>;

function toPosixPath(p: string): string {
	return p.split(sep).join("/");
}

function prefixIgnorePattern(line: string, prefix: string): string | null {
	const trimmed = line.trim();
	if (!trimmed) return null;
	if (trimmed.startsWith("#") && !trimmed.startsWith("\\#")) return null;

	let pattern = line;
	let negated = false;

	if (pattern.startsWith("!")) {
		negated = true;
		pattern = pattern.slice(1);
	} else if (pattern.startsWith("\\!")) {
		pattern = pattern.slice(1);
	}

	if (pattern.startsWith("/")) {
		pattern = pattern.slice(1);
	}

	const prefixed = prefix ? `${prefix}${pattern}` : pattern;
	return negated ? `!${prefixed}` : prefixed;
}

function addIgnoreRules(ig: IgnoreMatcher, dir: string, rootDir: string): void {
	const relativeDir = relative(rootDir, dir);
	const prefix = relativeDir ? `${toPosixPath(relativeDir)}/` : "";

	for (const filename of IGNORE_FILE_NAMES) {
		const ignorePath = join(dir, filename);
		if (!existsSync(ignorePath)) continue;
		try {
			const content = readFileSync(ignorePath, "utf-8");
			const patterns = content
				.split(/\r?\n/)
				.map((line) => prefixIgnorePattern(line, prefix))
				.filter((line): line is string => Boolean(line));
			if (patterns.length > 0) {
				ig.add(patterns);
			}
		} catch {}
	}
}

export interface SkillFrontmatter {
	name?: string;
	description?: string;
	"disable-model-invocation"?: boolean | string | number;
	"user-invocable"?: boolean | string | number;
	when_to_use?: string;
	"argument-hint"?: string | string[];
	"allowed-tools"?: string | string[];
	"disallowed-tools"?: string | string[];
	model?: string | number;
	effort?: string;
	context?: string;
	agent?: string;
	paths?: string | string[];
	license?: string;
	compatibility?: string;
	metadata?: Record<string, unknown>;
	[key: string]: unknown;
}

export interface Skill {
	name: string;
	description: string;
	filePath: string;
	baseDir: string;
	sourceInfo: SourceInfo;
	disableModelInvocation: boolean;
	userInvocable?: boolean;
	whenToUse?: string;
	argumentHint?: string;
	allowedTools?: string[];
	disallowedTools?: string[];
	model?: string;
	effort?: string;
	context?: "inline" | "fork";
	agent?: string;
	paths?: string[];
}

export type SkillOverrideMode = "on" | "name-only" | "user-invocable-only" | "off";

export interface FormatSkillsOptions {
	fileReadTool?: "read" | "bash" | "indirect" | "skill";
	contextWindowTokens?: number;
	budgetFraction?: number;
	/** Explicit total character budget for the rendered skills block (WP-05). */
	budgetChars?: number;
	maxDescChars?: number;
	/** Alias for `maxDescChars` (WP-05). */
	maxDescriptionChars?: number;
	skillOverrides?: Record<string, SkillOverrideMode | string>;
	useSkillTool?: boolean;
	activatedPathsSkills?: ReadonlySet<string>;
}

export interface LoadSkillsResult {
	skills: Skill[];
	diagnostics: ResourceDiagnostic[];
}

/**
 * Validate skill name per Agent Skills spec (Unicode lowercase alphanumeric + hyphens, NFKC).
 * Returns array of validation error messages (empty if valid).
 */
function validateName(name: string): string[] {
	const errors: string[] = [];
	const normalized = name.normalize("NFKC");

	if ([...normalized].length > MAX_NAME_LENGTH) {
		errors.push(`name exceeds ${MAX_NAME_LENGTH} characters (${[...normalized].length})`);
	}

	if (normalized.length === 0 || normalized !== normalized.toLowerCase() || !/^[\p{L}\p{N}-]+$/u.test(normalized)) {
		errors.push(`name contains invalid characters (must be lowercase alphanumeric and hyphens only)`);
	}

	if (normalized.startsWith("-") || normalized.endsWith("-")) {
		errors.push(`name must not start or end with a hyphen`);
	}

	if (normalized.includes("--")) {
		errors.push(`name must not contain consecutive hyphens`);
	}

	return errors;
}

/**
 * Validate description per Agent Skills spec.
 */
function validateDescription(description: unknown): string[] {
	const errors: string[] = [];

	if (typeof description !== "string" || description.trim() === "") {
		errors.push("description is required");
	} else if (description.length > MAX_DESCRIPTION_LENGTH) {
		errors.push(`description exceeds ${MAX_DESCRIPTION_LENGTH} characters (${description.length})`);
	}

	return errors;
}

/** Validate optional Agent Skills spec metadata fields (warnings only, lenient loading). */
function validateOptionalFrontmatter(frontmatter: SkillFrontmatter): string[] {
	const errors: string[] = [];
	if (frontmatter.compatibility !== undefined) {
		if (typeof frontmatter.compatibility !== "string" || frontmatter.compatibility.trim() === "") {
			errors.push("compatibility must be a non-empty string");
		} else if (frontmatter.compatibility.length > MAX_COMPATIBILITY_LENGTH) {
			errors.push(
				`compatibility exceeds ${MAX_COMPATIBILITY_LENGTH} characters (${frontmatter.compatibility.length})`,
			);
		}
	}
	if (frontmatter.license !== undefined && typeof frontmatter.license !== "string") {
		errors.push("license must be a string");
	}
	if (frontmatter.metadata !== undefined) {
		const meta = frontmatter.metadata;
		if (typeof meta !== "object" || meta === null || Array.isArray(meta)) {
			errors.push("metadata must be a YAML mapping");
		} else {
			for (const [k, v] of Object.entries(meta)) {
				if (typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") {
					errors.push(`metadata.${k} must be a scalar value`);
				}
			}
		}
	}
	return errors;
}

export interface LoadSkillsFromDirOptions {
	/** Directory to scan for skills */
	dir: string;
	/** Source identifier for these skills */
	source: string;
}

function createSkillSourceInfo(filePath: string, baseDir: string, source: string): SourceInfo {
	switch (source) {
		case "user":
			return createSyntheticSourceInfo(filePath, {
				source: "local",
				scope: "user",
				baseDir,
			});
		case "project":
			return createSyntheticSourceInfo(filePath, {
				source: "local",
				scope: "project",
				baseDir,
			});
		case "path":
			return createSyntheticSourceInfo(filePath, {
				source: "local",
				baseDir,
			});
		default:
			return createSyntheticSourceInfo(filePath, { source, baseDir });
	}
}

/**
 * Load skills from a directory.
 *
 * Discovery rules:
 * - if a directory contains SKILL.md, treat it as a skill root and do not recurse further
 * - otherwise, load direct .md children in the root
 * - recurse into subdirectories to find SKILL.md
 */
export function loadSkillsFromDir(options: LoadSkillsFromDirOptions): LoadSkillsResult {
	const { dir, source } = options;
	return loadSkillsFromDirInternal(dir, source, true);
}

function loadSkillsFromDirInternal(
	dir: string,
	source: string,
	includeRootFiles: boolean,
	ignoreMatcher?: IgnoreMatcher,
	rootDir?: string,
	depth = 0,
	visitedRealpaths = new Set<string>(),
): LoadSkillsResult {
	const skills: Skill[] = [];
	const diagnostics: ResourceDiagnostic[] = [];

	if (depth > MAX_SKILL_SCAN_DEPTH || !existsSync(dir)) {
		return { skills, diagnostics };
	}

	// A symlinked directory pointing back at an ancestor would otherwise be walked again on every level.
	try {
		const canonicalDir = realpathSync(dir);
		if (visitedRealpaths.has(canonicalDir)) {
			return { skills, diagnostics };
		}
		visitedRealpaths.add(canonicalDir);
	} catch {
		return { skills, diagnostics };
	}

	const root = rootDir ?? dir;
	const ig = ignoreMatcher ?? ignore();
	addIgnoreRules(ig, dir, root);

	try {
		const entries = readdirSync(dir, { withFileTypes: true });

		for (const entry of entries) {
			if (entry.name !== "SKILL.md") {
				continue;
			}

			const fullPath = join(dir, entry.name);

			let isFile = entry.isFile();
			if (entry.isSymbolicLink()) {
				try {
					isFile = statSync(fullPath).isFile();
				} catch {
					continue;
				}
			}

			const relPath = toPosixPath(relative(root, fullPath));
			if (!isFile || ig.ignores(relPath)) {
				continue;
			}

			const result = loadSkillFromFile(fullPath, source);
			if (result.skill) {
				skills.push(result.skill);
			}
			diagnostics.push(...result.diagnostics);
			return { skills, diagnostics };
		}

		for (const entry of entries) {
			if (entry.name.startsWith(".")) {
				continue;
			}

			// Skip heavy dependency/build directories
			if (SKIPPED_SKILL_DIRS.has(entry.name)) {
				continue;
			}

			const fullPath = join(dir, entry.name);

			// For symlinks, check if they point to a directory and follow them
			let isDirectory = entry.isDirectory();
			let isFile = entry.isFile();
			if (entry.isSymbolicLink()) {
				try {
					const stats = statSync(fullPath);
					isDirectory = stats.isDirectory();
					isFile = stats.isFile();
				} catch {
					// Broken symlink, skip it
					continue;
				}
			}

			const relPath = toPosixPath(relative(root, fullPath));
			const ignorePath = isDirectory ? `${relPath}/` : relPath;
			if (ig.ignores(ignorePath)) {
				continue;
			}

			if (isDirectory) {
				const subResult = loadSkillsFromDirInternal(fullPath, source, false, ig, root, depth + 1, visitedRealpaths);
				skills.push(...subResult.skills);
				diagnostics.push(...subResult.diagnostics);
				continue;
			}

			if (!isFile || !includeRootFiles || !entry.name.endsWith(".md")) {
				continue;
			}

			const result = loadSkillFromFile(fullPath, source);
			if (result.skill) {
				skills.push(result.skill);
			}
			diagnostics.push(...result.diagnostics);
		}
	} catch {}

	return { skills, diagnostics };
}

const SKILL_YAML_TRUE = new Set(["true", "yes", "on", "y", "1"]);
const SKILL_YAML_FALSE = new Set(["false", "no", "off", "n", "0"]);
const SKILL_BUDGET_CAP_CHARS = 8000;
const SKILL_DEFAULT_BUDGET_FRACTION = 0.01;
const SKILL_DEFAULT_MAX_DESC_CHARS = 1536;
const SKILL_OVER_BUDGET_DESC_CHARS = 250;

function parseScalarText(value: unknown): string | undefined {
	if (typeof value === "string") return value.trim() || undefined;
	if (typeof value === "number" || typeof value === "boolean") return String(value);
	return undefined;
}

function parseToolList(raw: unknown): string[] | undefined {
	if (Array.isArray(raw)) {
		const list = raw
			.filter((item): item is string => typeof item === "string")
			.map((s) => s.trim())
			.filter(Boolean);
		return list.length > 0 ? list : undefined;
	}
	if (typeof raw !== "string") return undefined;
	const entries: string[] = [];
	let current = "";
	let depth = 0;
	for (const ch of raw) {
		if (ch === "(") depth++;
		else if (ch === ")") depth = Math.max(0, depth - 1);
		if ((ch === "," || ch === " " || ch === "\t") && depth === 0) {
			if (current.trim()) entries.push(current.trim());
			current = "";
		} else {
			current += ch;
		}
	}
	if (current.trim()) entries.push(current.trim());
	return entries.length > 0 ? entries : undefined;
}

function parsePathsList(raw: unknown): string[] | undefined {
	if (Array.isArray(raw)) {
		const list = raw
			.filter((item): item is string => typeof item === "string")
			.map((s) => s.trim())
			.filter(Boolean);
		return list.length > 0 ? list : undefined;
	}
	if (typeof raw === "string") {
		const list = raw
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean);
		return list.length > 0 ? list : undefined;
	}
	return undefined;
}

function parseBoolFlag(raw: unknown, defaultValue: boolean): boolean {
	if (typeof raw === "boolean") return raw;
	const text = parseScalarText(raw)?.toLowerCase();
	if (!text) return defaultValue;
	if (SKILL_YAML_TRUE.has(text)) return true;
	if (SKILL_YAML_FALSE.has(text)) return false;
	return defaultValue;
}

/**
 * The frontmatter of a SKILL.md whose YAML failed to parse, read as one `key: value` per line, as Codex does for
 * the common `description: Deploy AWS: ECS` mistake. Undefined unless every line is such a plain pair, one value holds
 * `: `, and `name` and `description` are present.
 */
function parseFlatFrontmatter(content: string): SkillFrontmatter | undefined {
	const normalized = content.replace(/\r\n?/g, "\n");
	if (!normalized.startsWith("---\n")) return undefined;
	const end = normalized.indexOf("\n---", 3);
	if (end === -1) return undefined;
	const fields: Record<string, string> = {};
	for (const line of normalized.slice(4, end).split("\n")) {
		if (line.trim() === "") continue;
		const match = /^([A-Za-z][\w-]*):[ \t]*(.*)$/.exec(line);
		if (!match?.[1]) return undefined;
		const value = (match[2] ?? "").trim();
		// A value opening a YAML flow, quote, block or tag is genuinely malformed, not the colon mistake.
		if (/^[[{"'|>&*!%@`]/.test(value)) return undefined;
		fields[match[1]] = value;
	}
	const colonMistake = Object.values(fields).some((value) => value.includes(": "));
	return colonMistake && fields.name && fields.description ? (fields as SkillFrontmatter) : undefined;
}

function loadSkillFromFile(
	filePath: string,
	source: string,
): { skill: Skill | null; diagnostics: ResourceDiagnostic[] } {
	const diagnostics: ResourceDiagnostic[] = [];
	const isDeclaredSkill = basename(filePath) === "SKILL.md";

	let rawContent: string;
	try {
		rawContent = readFileSync(filePath, "utf-8");
	} catch (error) {
		const message = error instanceof Error ? error.message : "failed to read skill file";
		diagnostics.push({ type: "warning", message, path: filePath });
		return { skill: null, diagnostics };
	}

	let frontmatter: SkillFrontmatter;
	try {
		({ frontmatter } = parseFrontmatter<SkillFrontmatter>(rawContent));
	} catch (error) {
		const repaired = parseFlatFrontmatter(rawContent);
		if (!repaired) {
			if (isDeclaredSkill) {
				const message = error instanceof Error ? error.message : "failed to parse skill file";
				diagnostics.push({ type: "warning", message, path: filePath });
			}
			return { skill: null, diagnostics };
		}
		frontmatter = repaired;
		diagnostics.push({
			type: "warning",
			message: "frontmatter is not valid YAML (quote values containing ': '); repaired as one key per line",
			path: filePath,
		});
	}

	if (typeof frontmatter !== "object" || frontmatter === null || Array.isArray(frontmatter)) {
		if (isDeclaredSkill) {
			diagnostics.push({ type: "warning", message: "frontmatter must be a YAML mapping", path: filePath });
		}
		return { skill: null, diagnostics };
	}

	const rawDescription = frontmatter.description;
	const description = typeof rawDescription === "string" ? rawDescription.replace(BIDI_OR_ZW_RE, "") : rawDescription;
	if (typeof rawDescription === "string" && description !== rawDescription) {
		diagnostics.push({
			type: "warning",
			message: "description contained invisible zero-width or bidi control characters (stripped)",
			path: filePath,
		});
	}
	const hasDescription = typeof description === "string" && description.trim() !== "";
	if (!isDeclaredSkill && !hasDescription) {
		return { skill: null, diagnostics };
	}

	const skillDir = dirname(filePath);
	const parentDirName = basename(skillDir).trim().normalize("NFKC");

	// Validate description
	const descErrors = validateDescription(description);
	for (const error of descErrors) {
		diagnostics.push({ type: "warning", message: error, path: filePath });
	}

	// Use trimmed NFKC-normalized name from frontmatter, or fall back to parent directory name
	const rawName = typeof frontmatter.name === "string" ? frontmatter.name : undefined;
	const cleanedName = rawName?.replace(BIDI_OR_ZW_RE, "").trim().normalize("NFKC");
	if (rawName !== undefined && rawName.replace(BIDI_OR_ZW_RE, "") !== rawName) {
		diagnostics.push({
			type: "warning",
			message: "name contained invisible zero-width or bidi control characters (stripped)",
			path: filePath,
		});
	}
	const name = cleanedName && cleanedName.length > 0 ? cleanedName : parentDirName;

	// Validate name and optional Agent Skills spec metadata
	const nameErrors = validateName(name);
	for (const error of nameErrors) {
		diagnostics.push({ type: "warning", message: error, path: filePath });
	}
	for (const error of validateOptionalFrontmatter(frontmatter)) {
		diagnostics.push({ type: "warning", message: error, path: filePath });
	}

	// Still load the skill even with warnings, unless description is missing or empty.
	if (!hasDescription) {
		return { skill: null, diagnostics };
	}

	const rawContext = parseScalarText(frontmatter.context)?.toLowerCase();
	const context: "inline" | "fork" | undefined =
		rawContext === "fork" ? "fork" : rawContext === "inline" ? "inline" : undefined;
	const rawHint = frontmatter["argument-hint"];
	const argumentHint = Array.isArray(rawHint) ? `[${rawHint.map(String).join(", ")}]` : parseScalarText(rawHint);
	const whenToUse = parseScalarText(frontmatter.when_to_use);
	const allowedTools = parseToolList(frontmatter["allowed-tools"]);
	const disallowedTools = parseToolList(frontmatter["disallowed-tools"]);
	const model = parseScalarText(frontmatter.model);
	const effort = parseScalarText(frontmatter.effort)?.toLowerCase();
	const agent = parseScalarText(frontmatter.agent);
	const paths = parsePathsList(frontmatter.paths);

	return {
		skill: {
			name: copyString(name),
			description: copyString(description),
			filePath,
			baseDir: skillDir,
			sourceInfo: createSkillSourceInfo(filePath, skillDir, source),
			disableModelInvocation: parseBoolFlag(frontmatter["disable-model-invocation"], false),
			userInvocable: parseBoolFlag(frontmatter["user-invocable"], true),
			...(whenToUse ? { whenToUse } : {}),
			...(argumentHint ? { argumentHint } : {}),
			...(allowedTools ? { allowedTools } : {}),
			...(disallowedTools ? { disallowedTools } : {}),
			...(model ? { model } : {}),
			...(effort ? { effort } : {}),
			...(context ? { context } : {}),
			...(agent ? { agent } : {}),
			...(paths ? { paths } : {}),
		},
		diagnostics,
	};
}

// V8 keeps long substrings as slices of their parent, so a parsed name or description would keep the
// whole SKILL.md alive for as long as the skill lives (#12649). Slicing a concatenation forces a flat copy.
function copyString(value: string): string {
	return ` ${value}`.slice(1);
}

function truncateDesc(text: string, maxChars: number): string {
	if (text.length <= maxChars) return text;
	if (maxChars <= 1) return text.slice(0, maxChars);
	return `${text.slice(0, maxChars - 1)}…`;
}

function renderSkillEntry(skill: Skill, descText: string | undefined, includeLocation: boolean): string {
	const parts = ["  <skill>", `    <name>${escapeXml(skill.name)}</name>`];
	if (descText !== undefined) {
		parts.push(`    <description>${escapeXml(descText)}</description>`);
	}
	if (includeLocation) {
		parts.push(`    <location>${escapeXml(skill.filePath)}</location>`);
	}
	parts.push("  </skill>");
	return parts.join("\n");
}

/**
 * Format skills for inclusion in a system prompt.
 * Uses XML format per Agent Skills standard.
 * See: https://agentskills.io/integrate-skills
 *
 * Skills with disableModelInvocation=true (or skillOverrides "off" / "user-invocable-only")
 * are excluded from the prompt (they can only be invoked explicitly via /skill:name commands).
 *
 * `fileReadToolOrOptions` names the tool that loads skill files (`read` | `bash` | `indirect` | `skill`)
 * or provides structured formatting/budget options. Always preserves the
 * `The following skills provide...<available_skills>...</available_skills>` structure expected by `headless-lean`.
 */
export function formatSkillsForPrompt(
	skills: Skill[],
	fileReadToolOrOptions: "read" | "bash" | "indirect" | "skill" | FormatSkillsOptions = "read",
	extraOptions?: FormatSkillsOptions,
): string {
	const opts: FormatSkillsOptions =
		typeof fileReadToolOrOptions === "string"
			? { ...extraOptions, fileReadTool: extraOptions?.fileReadTool ?? fileReadToolOrOptions }
			: { ...fileReadToolOrOptions, ...extraOptions };
	const fileReadTool = opts.fileReadTool ?? (opts.useSkillTool ? "skill" : "read");
	const useSkillTool = opts.useSkillTool === true || fileReadTool === "skill";
	const overrides = opts.skillOverrides ?? {};
	const activatedPaths = opts.activatedPathsSkills;

	const visibleSkills = skills.filter((s) => {
		if (s.disableModelInvocation) return false;
		const override = overrides[s.name];
		if (override === "off" || override === "user-invocable-only") return false;
		if (s.paths && s.paths.length > 0 && !activatedPaths?.has(s.name)) return false;
		return true;
	});

	if (visibleSkills.length === 0) {
		return "";
	}

	const headerLines = [
		"\n\nThe following skills provide specialized instructions for specific tasks.",
		useSkillTool
			? 'Use the skill tool (skill({ skill: "<name>", args?: "..." })) to invoke a skill when the task matches its description.'
			: fileReadTool === "read"
				? "Use the read tool to load a skill's file when the task matches its description."
				: fileReadTool === "bash"
					? "Use bash to load a skill's file when the task matches its description."
					: "Load a skill's file when the task matches its description.",
		...(useSkillTool
			? []
			: [
					"Resolve relative paths against the skill's directory (parent of SKILL.md). Use absolute paths in tool calls.",
				]),
		"",
		"<available_skills>",
	];
	const header = headerLines.join("\n");
	const footer = "\n</available_skills>";
	const includeLocation = !useSkillTool;
	const maxDescChars = opts.maxDescChars ?? opts.maxDescriptionChars ?? SKILL_DEFAULT_MAX_DESC_CHARS;

	const combinedDesc = (skill: Skill, cap: number): string | undefined => {
		if (overrides[skill.name] === "name-only") return undefined;
		const full = skill.whenToUse ? `${skill.description} ${skill.whenToUse}` : skill.description;
		return truncateDesc(full, cap);
	};

	if (opts.budgetChars !== undefined) {
		const budget = opts.budgetChars;
		const entries = visibleSkills.map((skill) => {
			const desc = combinedDesc(skill, maxDescChars);
			return {
				skill,
				nameOnly: desc === undefined,
				rendered: renderSkillEntry(skill, desc, includeLocation),
			};
		});
		const joinAll = (blocks: string[], omitted = 0): string => {
			const body =
				omitted > 0
					? [...blocks, `  <!-- ${omitted} more skills omitted due to budget -->`].join("\n")
					: blocks.join("\n");
			return `${header}\n${body}${footer}`;
		};

		let rendered = joinAll(entries.map((e) => e.rendered));
		if (rendered.length <= budget) return rendered;

		// Degrade descriptions from the tail to name+location first so every skill remains discoverable.
		for (let i = entries.length - 1; i >= 0 && rendered.length > budget; i--) {
			if (entries[i].nameOnly) continue;
			entries[i].nameOnly = true;
			entries[i].rendered = renderSkillEntry(entries[i].skill, undefined, includeLocation);
			rendered = joinAll(entries.map((e) => e.rendered));
		}

		// If even name-only entries exceed the budget, drop trailing entries with a count comment.
		let omitted = 0;
		while (entries.length > 1 && rendered.length > budget) {
			entries.pop();
			omitted++;
			rendered = joinAll(
				entries.map((e) => e.rendered),
				omitted,
			);
		}

		return rendered;
	}

	const budgetFraction = opts.budgetFraction ?? SKILL_DEFAULT_BUDGET_FRACTION;
	const budgetChars =
		opts.contextWindowTokens && opts.contextWindowTokens > 0
			? Math.min(Math.floor(opts.contextWindowTokens * budgetFraction), SKILL_BUDGET_CAP_CHARS)
			: SKILL_BUDGET_CAP_CHARS;

	// The budget covers names and descriptions. A location is never dropped: without it the model could not
	// open the skill with a file reader.
	const sizeOf = (skill: Skill, desc: string | undefined) => renderSkillEntry(skill, desc, false).length + 1;
	const totalOf = (list: Array<string | undefined>) =>
		header.length + footer.length + visibleSkills.reduce((sum, skill, i) => sum + sizeOf(skill, list[i]), 0);

	let descs = visibleSkills.map((skill) => combinedDesc(skill, maxDescChars));
	let total = totalOf(descs);
	if (total > budgetChars) {
		const tightCap = Math.min(maxDescChars, SKILL_OVER_BUDGET_DESC_CHARS);
		descs = visibleSkills.map((skill) => combinedDesc(skill, tightCap));
		total = totalOf(descs);
	}
	// Drop trailing descriptions so every visible skill name stays listed.
	for (let i = descs.length - 1; i >= 0 && total > budgetChars; i--) {
		total -= sizeOf(visibleSkills[i], descs[i]) - sizeOf(visibleSkills[i], undefined);
		descs[i] = undefined;
	}
	const body = visibleSkills.map((skill, i) => renderSkillEntry(skill, descs[i], includeLocation)).join("\n");

	return `${header}\n${body}${footer}`;
}

function escapeXml(str: string): string {
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export interface LoadSkillsOptions {
	/** Working directory for project-local skills. */
	cwd: string;
	/** Agent config directory for global skills. */
	agentDir: string;
	/** Explicit skill paths (files or directories) */
	skillPaths: string[];
	/** Include default skills directories. */
	includeDefaults: boolean;
}

/**
 * Load skills from all configured locations.
 * Returns skills and any validation diagnostics.
 */
export function loadSkills(options: LoadSkillsOptions): LoadSkillsResult {
	const { agentDir, skillPaths, includeDefaults } = options;

	// Resolve agentDir - if not provided, use default from config
	const resolvedCwd = resolvePath(options.cwd);
	const resolvedAgentDir = resolvePath(agentDir ?? getAgentDir());

	const skillMap = new Map<string, Skill>();
	const realPathSet = new Set<string>();
	const allDiagnostics: ResourceDiagnostic[] = [];
	const collisionDiagnostics: ResourceDiagnostic[] = [];

	function addSkills(result: LoadSkillsResult) {
		allDiagnostics.push(...result.diagnostics);
		for (const skill of result.skills) {
			// Resolve symlinks to detect duplicate files
			const realPath = getResourcePathKey(skill.filePath);

			// Skip silently if we've already loaded this exact file (via symlink)
			if (realPathSet.has(realPath)) {
				continue;
			}

			const nameKey = skill.name.normalize("NFKC");
			const existing = skillMap.get(nameKey);
			if (existing) {
				collisionDiagnostics.push({
					type: "collision",
					message: `name "${skill.name}" collision`,
					path: skill.filePath,
					collision: {
						resourceType: "skill",
						name: skill.name,
						winnerPath: existing.filePath,
						loserPath: skill.filePath,
					},
				});
			} else {
				skillMap.set(nameKey, skill);
				realPathSet.add(realPath);
			}
		}
	}

	if (includeDefaults) {
		addSkills(loadSkillsFromDirInternal(join(resolvedAgentDir, "skills"), "user", true));
		addSkills(loadSkillsFromDirInternal(resolve(resolvedCwd, CONFIG_DIR_NAME, "skills"), "project", true));
	}

	const userSkillsDir = join(resolvedAgentDir, "skills");
	const projectSkillsDir = resolve(resolvedCwd, CONFIG_DIR_NAME, "skills");

	const getSource = (resolvedPath: string): "user" | "project" | "path" => {
		if (!includeDefaults) {
			if (isPathWithin(userSkillsDir, resolvedPath)) return "user";
			if (isPathWithin(projectSkillsDir, resolvedPath)) return "project";
		}
		return "path";
	};

	for (const rawPath of skillPaths) {
		const resolvedPath = resolvePath(rawPath, resolvedCwd, { trim: true });
		if (!existsSync(resolvedPath)) {
			allDiagnostics.push({ type: "warning", message: "skill path does not exist", path: resolvedPath });
			continue;
		}

		try {
			const stats = statSync(resolvedPath);
			const source = getSource(resolvedPath);
			if (stats.isDirectory()) {
				addSkills(loadSkillsFromDirInternal(resolvedPath, source, true));
			} else if (stats.isFile() && resolvedPath.endsWith(".md")) {
				const result = loadSkillFromFile(resolvedPath, source);
				if (result.skill) {
					addSkills({ skills: [result.skill], diagnostics: result.diagnostics });
				} else {
					allDiagnostics.push(...result.diagnostics);
				}
			} else {
				allDiagnostics.push({ type: "warning", message: "skill path is not a markdown file", path: resolvedPath });
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : "failed to read skill path";
			allDiagnostics.push({ type: "warning", message, path: resolvedPath });
		}
	}

	return {
		skills: Array.from(skillMap.values()),
		diagnostics: [...allDiagnostics, ...collisionDiagnostics],
	};
}
