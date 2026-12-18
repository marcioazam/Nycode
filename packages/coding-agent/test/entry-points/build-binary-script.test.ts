// `npm run build:binary` must build, before coding-agent itself, every workspace package coding-agent depends on, each
// after its own workspace dependencies: on 2026-12-17 a fresh checkout failed in `@nycode/ai` ("Cannot find module
// '@nycode/schema'") because the script skipped schema, codemode and mcp.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

interface PackageJson {
	name: string;
	scripts?: Record<string, string>;
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
}

const packagesUrl = new URL("../../../", import.meta.url);
const read = (dir: string): PackageJson =>
	JSON.parse(readFileSync(new URL(`${dir}/package.json`, packagesUrl), "utf8")) as PackageJson;

/** Workspace package name -> its directory under packages/. */
const dirByName = new Map(
	readdirSync(packagesUrl, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.flatMap((entry) => {
			try {
				return [[read(entry.name).name, entry.name] as const];
			} catch (error) {
				// A directory without package.json is not a workspace package; a malformed one fails the test.
				if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
				throw error;
			}
		}),
);

/** The workspace packages `dir` depends on at runtime or build time (not itself). */
const workspaceDeps = (dir: string): string[] => {
	const pkg = read(dir);
	return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).flatMap((name) => {
		const depDir = dirByName.get(name);
		return depDir && depDir !== dir ? [depDir] : [];
	});
};

/** The package directories `build:binary` builds with `npm --prefix ../<dir> run build`, in order. */
const builtBefore = (script: string): string[] =>
	[...script.matchAll(/npm --prefix \.\.\/([\w-]+) run build\b/g)].map((match) => match[1] ?? "");

describe("build:binary", () => {
	const script = read("coding-agent").scripts?.["build:binary"] ?? "";
	const order = builtBefore(script);

	test("builds every workspace dependency of coding-agent, directly or through another one", () => {
		const closure = new Set<string>();
		const visit = (dir: string): void => {
			for (const dep of workspaceDeps(dir)) {
				if (closure.has(dep)) continue;
				closure.add(dep);
				visit(dep);
			}
		};
		visit("coding-agent");
		expect([...closure].filter((dir) => !order.includes(dir)).sort()).toEqual([]);
	});

	test("builds each package after its own workspace dependencies", () => {
		const late = order.flatMap((dir, index) =>
			workspaceDeps(dir)
				.filter((dep) => order.indexOf(dep) > index)
				.map((dep) => `${dir} before ${dep}`),
		);
		expect(late).toEqual([]);
	});
});
