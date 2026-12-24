/**
 * What the file names of a project say about its tests.
 *
 * The headless prompt picks sentences by it (docs/specs/0002-headless-lean.md). It is a fact of the disk, so Nycode looks instead of asking
 * the model to judge it: told "in a project that has its own tests", the model added a test file to projects that had none.
 */
import { type Dirent, opendirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { gitRoot } from "./project-root.ts";

// Only names are read, one at a time: tests inside the source files, as in many Rust crates, are not seen.
const TEST_NAME = new RegExp(
	[
		/^test_.+\.(?:py|rb|sh|c|cc|cpp|cxx)$|^tests\.(?:py|rs)$/,
		/_tests?\.(?:py|sh|c|cc|cpp|cxx)$|_test\.(?:rb|go|rs|exs|dart)$|_spec\.rb$/,
		/[._-](?:test|spec)\.[cm]?[jt]sx?$|\.(?:bats|t)$/,
		/(?:^Test[A-Z].*|.Tests?)\.(?:java|kt|scala|cs|php|swift)$/,
	]
		.map((names) => names.source)
		.join("|"),
);
const TEST_DIR = /^(?:tests?|spec|__tests__)$/i;
/** Source code under a test directory is a test; a data file is not (`test/` can be a part of a data set). */
const CODE =
	/\.(?:py|rb|go|rs|exs|dart|[cm]?[jt]sx?|java|kt|scala|cs|php|swift|c|cc|cpp|sh|pl|lua|scm|ml|hs|clj|erl|r|jl)$/i;
/** Dependencies, build output and data for tests, in lower case; directories with a leading dot are skipped too. */
const SKIPPED = new Set(
	"node_modules vendor venv third_party site-packages dist build target out fixture fixtures testdata test_data test-data".split(
		" ",
	),
);

/** The entries of a directory, at most `max` of them; undefined when it cannot be opened, read or closed. */
function entriesOf(path: string, max: number): Dirent[] | undefined {
	const entries: Dirent[] = [];
	try {
		const dir = opendirSync(path);
		try {
			while (entries.length < max) {
				const entry = dir.readSync();
				if (!entry) break;
				entries.push(entry);
			}
		} finally {
			dir.closeSync();
		}
	} catch {
		return undefined; // no permission, or gone in the meantime
	}
	return entries;
}

const notProject = (dir: string): boolean => dir === resolve("/") || dir === resolve(homedir());

/** `unknown`: no test file seen, but not a whole look at a repository either. */
export type TestFiles = "some" | "none" | "unknown";

/**
 * Looks at the repository of `cwd`, or at `cwd` outside one, top levels first. `/` and the home directory are not a project;
 * below a home directory that is a repository (dotfiles), `cwd` is looked at. Bounded: after `maxEntries` directory entries
 * the answer is `unknown`. Links are not followed.
 */
export function testFilesOf(cwd: string, maxEntries = 10_000): TestFiles {
	const repo = gitRoot(cwd);
	const project = repo && !notProject(resolve(repo)) ? repo : undefined;
	const root = resolve(project ?? cwd);
	if (notProject(root)) return "unknown";
	let whole = project !== undefined;
	let left = maxEntries;
	const queue = [{ path: root, tests: false }];
	for (const { path, tests } of queue) {
		const entries = entriesOf(path, left + 1);
		if (!entries) whole = false;
		for (const entry of entries ?? []) {
			if (left-- <= 0) return "unknown";
			const { name } = entry;
			if (entry.isFile() && (TEST_NAME.test(name) || (tests && CODE.test(name)))) return "some";
			if (entry.isDirectory() && !name.startsWith(".") && !SKIPPED.has(name.toLowerCase())) {
				queue.push({ path: join(path, name), tests: tests || TEST_DIR.test(name) });
			}
		}
	}
	return whole ? "none" : "unknown";
}
