import { existsSync, readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

const WORKSPACE_DIST: Record<string, string> = {
	"@nycode/ai": "packages/ai/dist",
	"@nycode/codemode": "packages/codemode/dist",
	"@nycode/schema": "packages/schema/dist",
	"@nycode/telemetry": "packages/telemetry/dist",
};

const ESM_SPEC_RE = /(?:^|\n)\s*(?:import|export)\s+(?:[^;]*?\sfrom\s*)?["']([^"']+)["']/g;
/** `import("x")` with a string literal, which a bundler follows like a static import. */
const DYNAMIC_IMPORT_RE = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;

type ClosureResult = {
	files: string[];
	builtins: Set<string>;
	bare: Set<string>;
};

/** The module specifiers a compiled file names, split into runtime built-ins and the rest. */
function readSpecifiers(text: string): { builtins: string[]; others: string[] } {
	const builtins: string[] = [];
	const others: string[] = [];
	for (const match of [...text.matchAll(ESM_SPEC_RE), ...text.matchAll(DYNAMIC_IMPORT_RE)]) {
		const spec = match[1];
		if (spec === undefined) continue;
		// `isBuiltin` covers `fs` as well as `node:fs`; `cloudflare:workers` is the Workers runtime's own module.
		if (isBuiltin(spec) || spec === "cloudflare:workers") builtins.push(spec);
		else others.push(spec);
	}
	return { builtins, others };
}

/** The package a bare specifier names: `quickjs-wasi/quickjs.wasm` is `quickjs-wasi`, `@scope/pkg/sub` is `@scope/pkg`. */
function packageName(specifier: string): string {
	return specifier
		.split("/")
		.slice(0, specifier.startsWith("@") ? 2 : 1)
		.join("/");
}

/** Modules that need Node: the wasm loader, the worker-thread host and the worker itself. */
function isNodeHostModule(file: string): boolean {
	return file.endsWith("/wasm.js") || file.endsWith("/host.js") || file.endsWith("/worker.js");
}

function resolveEsmTarget(specifier: string, fromFile: string): string | null {
	if (specifier.startsWith(".")) {
		const candidate = resolve(dirname(fromFile), specifier);
		return existsSync(candidate) ? candidate : null;
	}
	for (const [pkg, distDir] of Object.entries(WORKSPACE_DIST)) {
		if (specifier === pkg) {
			const rootEntry = resolve(REPO_ROOT, distDir, "index.js");
			return existsSync(rootEntry) ? rootEntry : null;
		}
		if (specifier.startsWith(`${pkg}/`)) {
			const sub = specifier.slice(pkg.length + 1);
			for (const rel of [sub, `${sub}.js`, `${sub}/index.js`]) {
				const candidate = resolve(REPO_ROOT, distDir, rel);
				if (existsSync(candidate)) return candidate;
			}
		}
	}
	return null;
}

function walkDistClosure(entryRel: string): ClosureResult {
	const entry = resolve(REPO_ROOT, entryRel);
	const visited = new Set<string>();
	const builtins = new Set<string>();
	const bare = new Set<string>();
	const queue = [entry];

	for (let current = queue.pop(); current !== undefined; current = queue.pop()) {
		if (visited.has(current) || !existsSync(current)) continue;
		visited.add(current);
		const specifiers = readSpecifiers(readFileSync(current, "utf8"));
		for (const spec of specifiers.builtins) builtins.add(spec);
		for (const spec of specifiers.others) {
			const resolved = resolveEsmTarget(spec, current);
			if (resolved) {
				queue.push(resolved);
			} else if (!spec.startsWith(".")) {
				bare.add(spec);
			}
		}
	}

	return {
		files: [...visited].map((fp) => relative(REPO_ROOT, fp).split(sep).join("/")).sort(),
		builtins,
		bare,
	};
}

describe("compiled dist/ ESM closure invariants", () => {
	const distBuilt = existsSync(resolve(REPO_ROOT, "packages/codemode/dist/portable.js"));

	// Negative control for the scanner the walker uses: a bare `fs` and a dynamic import are built-ins too.
	it("reads static and dynamic imports and tells built-ins from packages", () => {
		const text =
			'import x from "fs";\nconst os = await import("node:os");\nexport * from "pkg";\nimport { y } from "./y.js";\n';
		expect(readSpecifiers(text)).toEqual({ builtins: ["fs", "node:os"], others: ["pkg", "./y.js"] });
		expect(["quickjs-wasi/quickjs.wasm", "@nycode/ai/models", "pkg"].map(packageName)).toEqual([
			"quickjs-wasi",
			"@nycode/ai",
			"pkg",
		]);
	});

	it.skipIf(!distBuilt)("keeps @nycode/codemode/portable free of Node built-ins and wasm host", () => {
		const portable = walkDistClosure("packages/codemode/dist/portable.js");
		expect(portable.files.length).toBeGreaterThan(0);
		expect([...portable.builtins]).toEqual([]);
		expect(portable.files.filter(isNodeHostModule)).toEqual([]);
		// A bundler for Workers installs and bundles only the package's own dependencies.
		const { dependencies } = JSON.parse(
			readFileSync(resolve(REPO_ROOT, "packages/codemode/package.json"), "utf8"),
		) as { dependencies: Record<string, string> };
		expect([...portable.bare].filter((spec) => !Object.hasOwn(dependencies, packageName(spec)))).toEqual([]);
		// The VM's engine, which also keeps the check above from passing on an empty set.
		expect([...portable.bare]).toContain("quickjs-wasi");

		// Negative control: the Node root entry must reach wasm.js/host.js with the exact same walker.
		const nodeEntry = walkDistClosure("packages/codemode/dist/index.js");
		expect(nodeEntry.files.some((f) => f.endsWith("/wasm.js") || f.endsWith("/host.js"))).toBe(true);
		expect(nodeEntry.builtins.size).toBeGreaterThan(0);
	});

	it.skipIf(!distBuilt)("keeps the declarations and source entries free of runtime imports", () => {
		for (const entry of ["packages/codemode/dist/declarations.js", "packages/codemode/dist/source.js"]) {
			const closure = walkDistClosure(entry);
			expect(closure.files, entry).toContain(entry);
			expect([...closure.builtins], entry).toEqual([]);
			expect([...closure.bare], entry).toEqual([]);
			expect(closure.files.filter(isNodeHostModule), entry).toEqual([]);
		}
	});

	it.skipIf(!distBuilt)("keeps @nycode/schema root free of vendored format validators and Node fs", () => {
		const schemaRoot = walkDistClosure("packages/schema/dist/index.js");
		expect(schemaRoot.files.length).toBeGreaterThan(0);
		expect(schemaRoot.files.some((f) => f.includes("packages/schema/dist/formats/"))).toBe(false);
		expect(schemaRoot.builtins.has("node:fs")).toBe(false);

		// Negative control: ./formats entry must reach formats/.
		const schemaFormats = walkDistClosure("packages/schema/dist/formats/index.js");
		expect(schemaFormats.files.some((f) => f.includes("packages/schema/dist/formats/"))).toBe(true);
	});

	it.skipIf(!distBuilt)("keeps @nycode/ai/models isolated from provider SDK barrels", () => {
		const aiModels = walkDistClosure("packages/ai/dist/models/models.js");
		expect(aiModels.files.length).toBeGreaterThan(0);
		expect(aiModels.files.some((f) => f.includes("packages/ai/dist/providers/"))).toBe(false);
		expect(aiModels.files.some((f) => f.endsWith("packages/ai/dist/models.generated.js"))).toBe(false);
	});
});
