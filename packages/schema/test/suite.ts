// Loads the vendored JSON-Schema-Test-Suite (unified `validation/tests/` layout): the test cases that apply to the
// drafts this package supports, their external schemas and the official meta-schemas.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { JsonSchema } from "../src/index.ts";

/** One test file for one draft: its path below `tests/` prefixed with the draft directory, and its applicable groups. */
export interface SuiteFile {
	readonly name: string;
	readonly draft: "2020-12" | "7";
	readonly groups: readonly SuiteGroup[];
}

/** A schema with values and whether each is valid. */
export interface SuiteGroup {
	readonly description: string;
	readonly schema: JsonSchema;
	/** The case is tagged `format-assertion`: `format` must be checked. Otherwise it is an annotation. */
	readonly assertFormat: boolean;
	/** The documents the schema references, by retrieval URI; scoped to this case, as the suite requires. */
	readonly externalSchemas: Readonly<Record<string, JsonSchema>>;
	readonly tests: readonly { readonly description: string; readonly data: unknown; readonly valid: boolean }[];
}

/** A test case as the suite stores it. */
interface RawCase {
	readonly description: string;
	readonly compatibility?: string;
	readonly tags?: readonly string[];
	readonly schema: JsonSchema;
	readonly externalSchemas?: Record<string, JsonSchema>;
	readonly tests: SuiteGroup["tests"];
}

const fixtures = join(import.meta.dirname, "fixtures");
const testsRoot = join(fixtures, "json-schema-test-suite", "validation", "tests");

// The suite numbers a dialect by its release: 7 for draft 7, the year for 2020-12.
const DIALECTS = [
	{ draft: "2020-12", dir: "draft2020-12", release: 2020 },
	{ draft: "7", dir: "draft7", release: 7 },
] as const;

/**
 * Whether a case applies to a release: the algorithm of the suite's README ("Compatibility matching"). Constraints
 * are comma-separated, smallest to largest: `N` (release N and later), `<=N`, `=N`.
 */
function isCompatible(compatibility: string | undefined, release: number): boolean {
	if (compatibility === undefined) return true;
	let valid = true;
	for (const constraint of compatibility.split(",")) {
		const [, operator = "", number = ""] = /^(<=|=)?(\d+)$/.exec(constraint) ?? [];
		const version = Number(number);
		valid = operator === "<=" ? release <= version : operator === "=" ? release === version : release >= version;
		if (release <= version) break;
	}
	return valid;
}

/** Every test file of drafts 2020-12 and 7, each with the cases that apply to its draft (optional tests included). */
export function suiteFiles(): SuiteFile[] {
	const files: SuiteFile[] = [];
	for (const { draft, dir, release } of DIALECTS) {
		for (const path of jsonFiles(testsRoot)) {
			const name = relative(testsRoot, path).replace(/\.json$/, "");
			if (name.startsWith("proposals/")) continue;
			const cases: RawCase[] = JSON.parse(readFileSync(path, "utf8")).tests;
			const groups = cases
				.filter((c) => isCompatible(c.compatibility, release))
				.map((c) => ({
					description: c.description,
					schema: c.schema,
					assertFormat: c.tags?.includes("format-assertion") ?? false,
					externalSchemas: c.externalSchemas ?? {},
					tests: c.tests,
				}));
			if (groups.length > 0) files.push({ name: `${dir}/${name}`, draft, groups });
		}
	}
	return files;
}

/** The official meta-schemas the tests reference, by URI (fresh copies); a case adds its own `externalSchemas`. */
export function suiteSchemas(): Record<string, JsonSchema> {
	const schemas: Record<string, JsonSchema> = {};
	const meta = join(fixtures, "meta-schemas");
	schemas["http://json-schema.org/draft-07/schema"] = readJson(join(meta, "draft-07-schema.json"));
	schemas["https://json-schema.org/draft/2020-12/schema"] = readJson(join(meta, "draft2020-12-schema.json"));
	for (const vocabulary of [
		"core",
		"applicator",
		"unevaluated",
		"validation",
		"meta-data",
		"format-annotation",
		"content",
	]) {
		schemas[`https://json-schema.org/draft/2020-12/meta/${vocabulary}`] = readJson(
			join(meta, `draft2020-12-meta-${vocabulary}.json`),
		);
	}
	return schemas;
}

function readJson(path: string): JsonSchema {
	return JSON.parse(readFileSync(path, "utf8"));
}

function jsonFiles(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir).sort()) {
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) out.push(...jsonFiles(path));
		else if (entry.endsWith(".json")) out.push(path);
	}
	return out;
}
