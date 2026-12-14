// `globalSetup` of vitest.e2e.config.ts: runs once per E2E run in vitest's main process, before the workers start and
// after they end. It gives every CLI of the run one Node compile cache (the bundle turns the cache on, and it saves about
// a third of a CLI's start), and at the end it sweeps the roots of workers that were killed: vitest ends its workers
// with a signal, so their exit handlers do not run.
import { rmSync } from "node:fs";
import { COMPILE_CACHE_ENV, ownedRoot, sweepStaleSandboxes } from "./support/sandbox.ts";

let cache: string | undefined;

export function setup(): void {
	cache = ownedRoot();
	// The workers start after this and inherit the variable; support/sandbox.ts hands it to every CLI.
	process.env[COMPILE_CACHE_ENV] = cache;
}

export function teardown(): void {
	if (cache !== undefined) rmSync(cache, { recursive: true, force: true });
	// Every worker has ended: a root one of them left behind names a dead owner now.
	sweepStaleSandboxes();
}
