// The temporary test directory (created before and removed after each test) shared by the built-in tool tests of this directory.

import { mkdirSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { afterEach, beforeEach, vi } from "vitest";

export let testDir: string;

beforeEach(() => {
	// Create a unique temporary directory for each test
	testDir = join(tmpdir(), `coding-agent-test-${Date.now()}`);
	mkdirSync(testDir, { recursive: true });
});

afterEach(() => {
	vi.restoreAllMocks();
	// Clean up test directory
	rmSync(testDir, { recursive: true, force: true });
});
