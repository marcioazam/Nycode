// The test of the things plugin's tests (testing.md, rule 9; the prototype's `mutations.ts`, ported): one deliberate
// bug at a time goes into a copy of p3 under /tmp, and the plugin's tests must fail for each. The copy gets its own
// package links: `/tmp/.../node_modules/@nycode/p3` is the copy, every other entry the repository's.
// Run from apps/p3 with Node 26:
//   node --conditions=source --disable-warning=ExperimentalWarning plugins/things/test/mutations/mutations.ts [word ...]
// (only the mutations whose name contains a word given).

import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { ACCESS } from "./access.ts";
import { KIND } from "./kind.ts";
import { PEOPLE } from "./people.ts";
import { STORE } from "./store.ts";
import { WORKSPACE } from "./workspace.ts";

// Left out as equivalent (no test can see it): a removed group's members not told (every entry and grant naming the
// group goes in the same commit, so a person's stale membership in it names a party present nowhere).

/** One bug: in `file` (of the plugin), the text to find (exactly once) and what to put there instead. */
export type Mutation = { readonly name: string; readonly file: string; readonly find: string; readonly put: string };

const MUTATIONS: readonly Mutation[] = [...ACCESS, ...KIND, ...PEOPLE, ...WORKSPACE, ...STORE];

/** The plugin's tests every mutation runs. */
const TESTS = [
	"access/reference",
	"access/mechanics",
	"access/rules",
	"access/admission",
	"store/create",
	"store/writes",
	"store/plans",
	"store/server",
	"kind/kind",
	"kind/migration",
	"workspaces/scenarios",
	"workspaces/rounds",
	"people/scenarios",
	"people/rounds",
].map((name) => `plugins/things/test/${name}.test.ts`);

const P3 = resolve(import.meta.dirname, "../../../..");
const REPOSITORY = resolve(P3, "../..");

/** A copy of p3 in a directory of its own, linked to the repository's packages, with `mutation` applied. */
function copyWith(mutation: Mutation): string {
	const root = mkdtempSync(join(tmpdir(), "p3-things-mutation-"));
	const p3 = join(root, "apps", "p3");
	cpSync(P3, p3, { recursive: true, filter: (path) => !path.includes("/.git") });
	const modules = join(root, "node_modules");
	mkdirSync(join(modules, "@earendil-works"), { recursive: true });
	for (const entry of readdirSync(join(REPOSITORY, "node_modules"))) {
		if (entry !== "@earendil-works") symlinkSync(join(REPOSITORY, "node_modules", entry), join(modules, entry));
	}
	for (const entry of readdirSync(join(REPOSITORY, "node_modules", "@earendil-works"))) {
		const target = entry === "p3" ? p3 : join(REPOSITORY, "node_modules", "@earendil-works", entry);
		symlinkSync(target, join(modules, "@earendil-works", entry));
	}
	const file = join(p3, "plugins", "things", mutation.file);
	const original = readFileSync(file, "utf8");
	if (original.split(mutation.find).length !== 2)
		throw new Error(`"${mutation.name}": its text is not in ${mutation.file} once`);
	writeFileSync(
		file,
		original.replace(mutation.find, () => mutation.put),
	);
	return root;
}

/** The test files that fail with `mutation` (`["a hang"]` when they never end). */
function failing(mutation: Mutation): Promise<string[]> {
	const root = copyWith(mutation);
	const args = [
		"--conditions=source",
		"--disable-warning=ExperimentalWarning",
		"--test",
		"--test-reporter=spec",
		...TESTS,
	];
	return new Promise((done) => {
		const child = spawn(process.execPath, args, { cwd: join(root, "apps", "p3"), detached: true });
		let output = "";
		child.stdout.on("data", (chunk: Buffer) => {
			output += chunk.toString();
		});
		child.stderr.on("data", (chunk: Buffer) => {
			output += chunk.toString();
		});
		const tooLong = setTimeout(() => process.kill(-(child.pid as number), "SIGKILL"), 300_000);
		child.on("close", (code) => {
			clearTimeout(tooLong);
			rmSync(root, { recursive: true, force: true });
			if (code === null) return done(["a hang"]);
			if (process.env.P3_MUTATION_OUTPUT) console.log(output);
			const files = TESTS.filter((test) => output.includes(`test at ${test}`));
			done(code === 0 ? [] : files.length > 0 ? files.map((file) => file.split("/").at(-1)!) : ["(failed)"]);
		});
	});
}

// Every mutation's text first, so a stale one fails at once (all of them named).
const stale = MUTATIONS.filter(
	(mutation) => readFileSync(join(P3, "plugins", "things", mutation.file), "utf8").split(mutation.find).length !== 2,
);
if (stale.length > 0)
	throw new Error(stale.map((mutation) => `"${mutation.name}": its text is not in ${mutation.file} once`).join("\n"));

const words = process.argv.slice(2);
const chosen = MUTATIONS.filter((mutation) => words.length === 0 || words.some((word) => mutation.name.includes(word)));
const waiting = [...chosen];
const outcomes = new Map<Mutation, string[]>();
const worker = async (): Promise<void> => {
	for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) outcomes.set(next, await failing(next));
};
await Promise.all(Array.from({ length: 8 }, worker));
console.log("| Bug | Caught by |\n| --- | --- |");
for (const mutation of chosen)
	console.log(`| ${mutation.name} | ${outcomes.get(mutation)!.join(", ") || "**MISSED**"} |`);
const missed = chosen.filter((mutation) => outcomes.get(mutation)!.length === 0);
console.log(`\n${chosen.length - missed.length} of ${chosen.length} caught.`);
process.exitCode = missed.length === 0 ? 0 : 1;
