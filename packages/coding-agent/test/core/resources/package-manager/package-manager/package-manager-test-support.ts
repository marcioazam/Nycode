// The temporary agent dir, settings and DefaultPackageManager (set before and removed after each test) shared by the DefaultPackageManager tests of this directory.

import { EventEmitter } from "node:events";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, beforeEach, vi } from "vitest";
import { DefaultPackageManager, type ResolvedResource } from "../../../../../src/core/resources/package-manager.ts";
import { SettingsManager } from "../../../../../src/core/settings/settings-manager.ts";

function normalizeForMatch(value: string): string {
	return value.replace(/\\/g, "/");
}

export function pathEndsWith(actualPath: string, suffix: string): boolean {
	return normalizeForMatch(actualPath).endsWith(normalizeForMatch(suffix));
}

export class MockSpawnedProcess extends EventEmitter {
	stdout = new PassThrough();
	stderr = new PassThrough();

	kill(): boolean {
		this.emit("close", null, "SIGTERM");
		return true;
	}
}

export interface PackageManagerInternals {
	runCommand(command: string, args: string[], options?: { cwd?: string }): Promise<void>;
	getPackageManagerName(): string;
	getGitDependencyInstallArgs(): string[];
	runCommandCapture(
		command: string,
		args: string[],
		options?: { cwd?: string; timeoutMs?: number; env?: Record<string, string> },
	): Promise<string>;
	getLocalGitUpdateTarget(installedPath: string): Promise<{ ref: string; head: string; fetchArgs: string[] }>;
	parseSource(
		source: string,
	):
		| { type: "npm"; spec: string; name: string; pinned: boolean }
		| { type: "git"; repo: string; host: string; path: string; pinned: boolean; ref?: string }
		| { type: "local"; path: string };
	getNpmInstallPath(
		source: { type: "npm"; spec: string; name: string; pinned: boolean },
		scope: "user" | "project" | "temporary",
	): string;
	getGitInstallPath(
		source: { type: "git"; repo: string; host: string; path: string; pinned: boolean; ref?: string },
		scope: "user" | "project" | "temporary",
	): string;
}

// Helper to check if a resource is enabled
export const isEnabled = (r: ResolvedResource, pathMatch: string, matchFn: "endsWith" | "includes" = "endsWith") => {
	const normalizedPath = normalizeForMatch(r.path);
	const normalizedMatch = normalizeForMatch(pathMatch);
	return matchFn === "endsWith"
		? normalizedPath.endsWith(normalizedMatch) && r.enabled
		: normalizedPath.includes(normalizedMatch) && r.enabled;
};

export const isDisabled = (r: ResolvedResource, pathMatch: string, matchFn: "endsWith" | "includes" = "endsWith") => {
	const normalizedPath = normalizeForMatch(r.path);
	const normalizedMatch = normalizeForMatch(pathMatch);
	return matchFn === "endsWith"
		? normalizedPath.endsWith(normalizedMatch) && !r.enabled
		: normalizedPath.includes(normalizedMatch) && !r.enabled;
};

export let tempDir: string;

export let agentDir: string;

export let settingsManager: SettingsManager;

/** Replaces `settingsManager` for the rest of the test (a module importing it cannot assign it). */
export function setSettingsManager(value: SettingsManager): void {
	settingsManager = value;
}

export let packageManager: DefaultPackageManager;

/** Replaces `packageManager` for the rest of the test (a module importing it cannot assign it). */
export function setPackageManager(value: DefaultPackageManager): void {
	packageManager = value;
}

let previousOfflineEnv: string | undefined;

beforeEach(() => {
	previousOfflineEnv = process.env.NYCODE_OFFLINE;
	delete process.env.NYCODE_OFFLINE;
	tempDir = join(tmpdir(), `pm-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
	mkdirSync(tempDir, { recursive: true });
	agentDir = join(tempDir, "agent");
	mkdirSync(agentDir, { recursive: true });

	settingsManager = SettingsManager.inMemory();
	packageManager = new DefaultPackageManager({
		cwd: tempDir,
		agentDir,
		settingsManager,
	});
});

afterEach(() => {
	if (previousOfflineEnv === undefined) {
		delete process.env.NYCODE_OFFLINE;
	} else {
		process.env.NYCODE_OFFLINE = previousOfflineEnv;
	}
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
	rmSync(tempDir, { recursive: true, force: true });
});
