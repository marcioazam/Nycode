#!/usr/bin/env node
// Entry of the standalone binary: the launcher only. It holds the supervisor (core/lifecycle) and nothing else, so an
// interactive supervisor, which never runs the CLI, does not carry the CLI's modules. The CLI is the second embedded
// entrypoint, `cli-main`. State shared with the CLI (config.ts, @nycode/ai, the OAuth registry) must never be imported
// here: the two bundles would each get their own copy. runtime-setup.ts therefore lives in cli-main.ts only.
import "./sandbox-env-setup.ts";
import { launchWith } from "../core/lifecycle/supervisor.ts";

// Computed on purpose: a literal specifier would make Bun inline the CLI into this bundle. The binary embeds the
// entrypoints at their path relative to the common directory of all of them (the package root, because of the worker
// entrypoints), so `dist/bun/cli-main.js` sits next to the main entry `file:///$bunfs/root/nycode`, which has no
// extension. Keep the entrypoint list of `build:binary` and scripts/build-binaries.sh in step with this path.
const cliMain = new URL(import.meta.url.endsWith(".ts") ? "./cli-main.ts" : "./dist/bun/cli-main.js", import.meta.url)
	.href;

launchWith(process.argv.slice(2), () => import(cliMain));
