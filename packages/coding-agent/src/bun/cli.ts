#!/usr/bin/env node
// Entry of the standalone binary: the launcher only. It holds the supervisor (core/lifecycle) and nothing else, so an
// interactive supervisor, which never runs the CLI, does not carry the CLI's modules. The CLI is the second embedded
// entrypoint, `cli-main`. State shared with the CLI (config.ts, @nycode/ai, the OAuth registry) must never be imported
// here: the two bundles would each get their own copy. runtime-setup.ts therefore lives in cli-main.ts only.
import "./sandbox-env-setup.ts";
import { type CliLoader, launchWith } from "../core/lifecycle/supervisor.ts";
// Type only, erased before bundling: tsc checks that the module the loader imports still has the shape CliLoader needs.
import type * as CliMain from "./cli-main.ts";

/**
 * Specifier of the CLI entrypoint for this launcher's module URL. In the binary it is a relative string: the binary
 * embeds the entrypoints at their path relative to the common directory of all of them (the package root, because of
 * the worker entrypoints), so `dist/bun/cli-main.js` sits next to the main entry (`file:///$bunfs/root/nycode`), and on
 * Windows an absolute B:\~BUN URL did not map back to an embedded entrypoint (resolveCodemodeWorkerSpecifier in
 * config.ts). Outside the binary it is the file next to this one. Keep the entrypoint list of `build:binary` and
 * scripts/build-binaries.sh in step with the binary path.
 */
export function cliMainSpecifier(moduleUrl: string): string {
	const binary = moduleUrl.includes("$bunfs") || moduleUrl.includes("~BUN") || moduleUrl.includes("%7EBUN");
	if (binary) return "./dist/bun/cli-main.js";
	return new URL(moduleUrl.endsWith(".ts") ? "./cli-main.ts" : "./cli-main.js", moduleUrl).href;
}

// Computed on purpose: a literal specifier would make Bun inline the CLI into this bundle.
const loadCli: CliLoader = () => import(cliMainSpecifier(import.meta.url)) as Promise<typeof CliMain>;

launchWith(process.argv.slice(2), loadCli);
