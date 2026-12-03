// The lean guard of the release build (`scripts/build-release.ts`, `checkLean`): a worker's or the supervisor's
// bundle that imports or holds the server's code is refused, and every module of Chord's the guard names is a file
// of Chord's (a module that moved would leave the guard matching nothing). No build runs here.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { checkLean, REPOSITORY, SERVER_MODULES } from "../scripts/build-release.ts";

/** Chord's sources as esbuild names a bundle's inputs: relative to p3's directory. */
const CHORD = "../../packages/chord/src";

/** A build's metafile whose one output, `dist/worker.js`, imports `imports` and holds `inputs`. */
function workerBuild(imports: readonly string[], inputs: readonly string[]) {
	return {
		outputs: {
			"dist/worker.js": {
				bytes: 1,
				exports: [],
				imports: imports.map((path) => ({ path, kind: "import-statement" as const, external: true })),
				inputs: Object.fromEntries(inputs.map((input) => [input, { bytesInOutput: 1 }])),
			},
		},
	};
}

describe("the lean guard of the release build", () => {
	it("names modules that are files of Chord's", () => {
		for (const module of SERVER_MODULES) {
			assert.ok(
				existsSync(join(REPOSITORY, "packages", "chord", "src", "node", module)),
				`${module} is not a file of packages/chord/src/node`,
			);
		}
	});

	it("refuses a bundle that holds one of Chord's server modules, naming it", () => {
		for (const module of SERVER_MODULES) {
			const input = `${CHORD}/node/${module}`;
			assert.throws(() => checkLean(workerBuild([], [input]), "worker.js"), {
				message: `build-release: worker.js holds the server's ${input}`,
			});
		}
	});

	it("refuses a bundle that imports the server's packages or Node's HTTP, or holds ws", () => {
		for (const path of ["esbuild", "http", "https", "node:http", "node:https"]) {
			assert.throws(() => checkLean(workerBuild([path], []), "worker.js"), {
				message: `build-release: worker.js holds the server's ${path}`,
			});
		}
		const ws = "../../node_modules/ws/lib/websocket.js";
		assert.throws(() => checkLean(workerBuild([], [ws]), "worker.js"), {
			message: `build-release: worker.js holds the server's ${ws}`,
		});
	});

	it("counts a chunk the output loads lazily as much as its entry", () => {
		const chunk = {
			bytes: 1,
			exports: [],
			imports: [],
			inputs: { [`${CHORD}/node/http/http.ts`]: { bytesInOutput: 1 } },
		};
		const build = { outputs: { ...workerBuild([], []).outputs, "dist/chunks/lazy-X.js": chunk } };
		assert.throws(() => checkLean(build, "worker.js"), {
			message: `build-release: worker.js holds the server's ${CHORD}/node/http/http.ts`,
		});
	});

	it("accepts a bundle of what a worker needs: Node's other modules and Chord's other sources", () => {
		checkLean(
			workerBuild(["node:fs", "node:net"], [`${CHORD}/host/host.ts`, `${CHORD}/node/http/router.ts`]),
			"worker.js",
		);
	});

	it("fails when the build has no such output", () => {
		assert.throws(() => checkLean(workerBuild([], []), "supervisor.js"), {
			message: "build-release: no output supervisor.js",
		});
	});
});
