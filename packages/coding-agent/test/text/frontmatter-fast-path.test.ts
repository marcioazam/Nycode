import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { parseFrontmatter, parsePlainFrontmatter } from "../../src/text/frontmatter.ts";

/** What `yaml` makes of a header, the way `parseFrontmatter` used it before the fast path; "throws" on a parse error. */
function viaYaml(header: string): unknown {
	try {
		return parse(header) ?? {};
	} catch {
		return "throws";
	}
}

describe("parsePlainFrontmatter boundary cases", () => {
	it("takes booleans and nulls in the YAML 1.2 spellings", () => {
		expect(parsePlainFrontmatter("a: true\nb: False\nc: FALSE\nd: null\ne: ~\nf:\ng:   \nh: yes\ni: Off")).toEqual({
			a: true,
			b: false,
			c: false,
			d: null,
			e: null,
			f: null,
			g: null,
			h: "yes",
			i: "Off",
		});
	});

	it("takes plain single-line string values", () => {
		expect(parsePlainFrontmatter("name: my-skill\ndescription: Does a thing, with commas (and parens)")).toEqual({
			name: "my-skill",
			description: "Does a thing, with commas (and parens)",
		});
		expect(parsePlainFrontmatter("homepage: https://example.com/x#frag\nref: a#b")).toEqual({
			homepage: "https://example.com/x#frag",
			ref: "a#b",
		});
		expect(parsePlainFrontmatter("a: x\n\nb:   y   \n")).toEqual({ a: "x", b: "y" });
		expect(parsePlainFrontmatter("tools: read, grep, bash\nmodel: sonnet\nversion-tag: it's fine")).toEqual({
			tools: "read, grep, bash",
			model: "sonnet",
			"version-tag": "it's fine",
		});
	});

	it.each([
		["a colon and a space in the value", "description: Use when: you need it"],
		["a trailing colon in the value", "description: Use when:"],
		["a double-quoted value", 'name: "quoted"'],
		["a single-quoted value", "name: 'quoted'"],
		["a comment", "name: x # note"],
		["a value that is a comment", "name: #note"],
		["a comment line", "# note\nname: x"],
		["a list", "tools:\n  - read\n  - grep"],
		["an inline list", "tools: [read, grep]"],
		["a flow map", "meta: {a: 1}"],
		["a block scalar", "description: |\n  line one\n  line two"],
		["a folded scalar", "description: >\n  line one"],
		["an anchor", "base: &a value"],
		["an alias", "copy: *a"],
		["a tag", "n: !!str 5"],
		["a mixed-case boolean", "enabled: tRue"],
		["an integer", "count: 12"],
		["a negative number", "count: -3"],
		["a float", "ratio: 0.5"],
		["a hex number", "mask: 0x1F"],
		["an exponent", "big: 1e3"],
		["infinity", "n: .inf"],
		["a multi-line plain scalar", "description: first line\n  continues here"],
		["an indented key", "  name: x"],
		["a duplicate key", "name: a\nname: b"],
		["a tab", "name: a\tb"],
		["a document marker", "---\nname: x"],
		["a non-key line", "just text"],
		["a key with a space", "my key: x"],
		["no space after the colon", "name:x"],
		["a __proto__ key", "__proto__: x"],
		["a boolean key", "true: x"],
		["an empty header", ""],
		["a blank-only header", "\n  \n"],
		["a control character", "name: a\u0001b"],
		["a leading dash", "name: - x"],
		["a leading question mark", "name: ? x"],
		["a leading at sign", "name: @x"],
		["a leading equals sign", "name: =x"],
	])("falls back for %s", (_label, header) => {
		expect(parsePlainFrontmatter(header)).toBeUndefined();
	});

	it("returns what yaml returns for every value it accepts, and parseFrontmatter always equals yaml", () => {
		const headers = [
			"name: x",
			"name: yes\nother: no\nthird: on\nfourth: off",
			"name: Null_value\nb: nullable\nc: trueish\nd: 3d-modeling",
			'name: a - b - c\nb: a, b\nc: it\'s\nd: say "hi"',
			"name: x\r\nb: y",
			"user-invocable: true\nhidden: false\nmodel:\nnote: nULL\nother: Null\nx: ~\ny: ~z",
			"a: no\nb: n\nc: y\nd: .5\ne: 0o17\nf: 1_000",
			"description: Ünïcödé — dashes … and 日本語",
			"k: v\nK: V\n_u: w\nkebab-case: z",
			"n: a#b",
			"n: [x",
			"n: a: b",
		];
		for (const header of headers) {
			const expected = viaYaml(header.replace(/\r\n/g, "\n"));
			const fast = parsePlainFrontmatter(header.replace(/\r\n/g, "\n"));
			if (fast !== undefined) expect(fast).toStrictEqual(expected);
			const content = `---\n${header}\n---\nbody`;
			if (expected === "throws") expect(() => parseFrontmatter(content)).toThrow();
			else expect(parseFrontmatter(content).frontmatter).toStrictEqual(expected);
		}
	});
});

describe("parseFrontmatter keeps YAML's whitespace and key rules on the fast path", () => {
	it.each([
		["a trailing NBSP", "a: x\u00a0"],
		["an NBSP-only value", "a: \u00a0"],
		["an NBSP-only line between keys", "a: x\n\u00a0\nb: y"],
		["a trailing U+3000", "a: x\u3000"],
		["a U+3000-only line between keys", "a: x\n\u3000\nb: y"],
		["a trailing U+2003", "a: x\u2003"],
		["a U+2003-only value", "a: \u2003"],
		["a U+1680 line between keys", "a: x\n\u1680\nb: y"],
		["a key over 1024 characters", `${"k".repeat(1100)}: v`],
		["a key of exactly 1024 characters", `${"k".repeat(1024)}: v`],
		["a key of 1025 characters", `${"k".repeat(1025)}: v`],
	])("gives what yaml gives for %s", (_label, header) => {
		const expected = viaYaml(header);
		const content = `---\n${header}\n---\nbody`;
		if (expected === "throws") expect(() => parseFrontmatter(content)).toThrow();
		else expect(parseFrontmatter(content).frontmatter).toStrictEqual(expected);
	});
});

describe("parsePlainFrontmatter runs in linear time on long runs of spaces", () => {
	// A ` +(.*)$` group or a `/ +$/` replace backtracks over the whole run of spaces when the match fails, so 100,000
	// spaces took seconds; the fast path takes about a millisecond. The 1 s bound is far from both, also under load.
	const SPACES = " ".repeat(100_000);
	it.each([
		["spaces before a line separator in the value", `k:${SPACES}x\u2028`, undefined],
		["spaces inside a value", `k: x${SPACES}y`, { k: `x${SPACES}y` }],
		["spaces after a value", `k: x${SPACES}`, { k: "x" }],
	])("parses %s in linear time", (_label, header, expected) => {
		const start = performance.now();
		const result = parsePlainFrontmatter(header);
		expect(performance.now() - start).toBeLessThan(1000);
		expect(result).toStrictEqual(expected);
		if (expected !== undefined) expect(result).toStrictEqual(viaYaml(header));
	});
});

const HEADER = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?=\r?\n|$)/;
// Symlink loops end at the depth cap.
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "coverage", ".codegraph"]);

function* markdownFiles(root: string, depth = 0): Generator<string> {
	if (depth > 8 || !existsSync(root)) return;
	for (const entry of readdirSync(root, { withFileTypes: true })) {
		if (SKIP_DIRS.has(entry.name)) continue;
		const path = join(root, entry.name);
		// stat follows symlinks: the agent home links its skills in.
		const stats = statSync(path, { throwIfNoEntry: false });
		if (stats?.isDirectory()) yield* markdownFiles(path, depth + 1);
		else if (stats?.isFile() && entry.name.endsWith(".md")) yield path;
	}
}

describe("parsePlainFrontmatter equivalence with yaml on real files", () => {
	const repoRoot = resolve(import.meta.dirname, "../../../..");
	// Extra read-only corpora (an agent home, an installed resources dir), colon-separated; the test HOME is a throwaway.
	const extraRoots = (process.env.FRONTMATTER_CORPUS ?? "").split(":").filter(Boolean);
	const roots = [repoRoot, ...extraRoots].filter((root) => existsSync(root) && statSync(root).isDirectory());

	it("gives yaml's result for every header it accepts and no wrong answer on a header yaml rejects", () => {
		let files = 0;
		let fast = 0;
		const mismatches: string[] = [];
		for (const root of roots) {
			for (const file of markdownFiles(root)) {
				const header = HEADER.exec(readFileSync(file, "utf8"))?.[1]?.replace(/\r\n/g, "\n");
				if (header === undefined) continue;
				files++;
				const plain = parsePlainFrontmatter(header);
				if (plain === undefined) continue;
				fast++;
				if (!isDeepStrictEqual(plain, viaYaml(header))) mismatches.push(file);
				else expect(plain).toStrictEqual(viaYaml(header));
			}
		}
		console.info(
			`frontmatter equivalence: ${files} files with a header, ${fast} on the fast path, ${mismatches.length} mismatches`,
		);
		expect(mismatches).toEqual([]);
		expect(files).toBeGreaterThan(0);
	});
});
