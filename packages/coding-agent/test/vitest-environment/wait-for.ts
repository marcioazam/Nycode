// Setup file of this package's suite: `vi.waitFor` gives up after 1 s by default, and ~150 waits here use the default around work that takes a few
// milliseconds on an idle machine and more than that on a loaded one (a different test failed in each of several gates of 2026-12-22 and 23). The limit
// is only a guard against a hang: a wait ends as soon as its condition holds, and a test that asks for its own limit keeps it.
import { vi } from "vitest";

const GUARD_MS = 25_000; // below the 30 s of `testTimeout`, so the error names the condition
const waitFor = vi.waitFor;
vi.waitFor = (callback, options) =>
	waitFor(callback, typeof options === "number" ? options : { timeout: GUARD_MS, ...options });
