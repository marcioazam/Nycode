import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PathMetadata } from "../../../../src/core/resources/package-manager/types.ts";
import {
	createSourceInfoFinder,
	findSourceInfoForPath,
} from "../../../../src/core/resources/resource-loader/source-resolution.ts";
import type { SourceInfo } from "../../../../src/core/resources/source-info.ts";

const state = { cwd: "/work/project", agentDir: "/home/me/.nycode/agent" };
const info = (name: string): SourceInfo => ({
	path: `/pkg/${name}`,
	source: `npm:${name}`,
	scope: "user",
	origin: "package",
	baseDir: `/pkg/${name}`,
});
const meta = (name: string): PathMetadata => ({
	source: `npm:${name}`,
	scope: "project",
	origin: "package",
	baseDir: `/meta/${name}`,
});

describe("createSourceInfoFinder", () => {
	const extra = new Map<string, SourceInfo>([
		["/ext/a", info("a")],
		["/ext/a/nested", info("nested")],
		["/ext/b", info("b")],
	]);
	const metadata = new Map<string, PathMetadata>([
		["/meta/x", meta("x")],
		["/meta/x/inner", meta("inner")],
		["/meta/y/SKILL.md", meta("y-file")],
	]);
	const paths = [
		"/ext/a/skill/SKILL.md",
		"/ext/a/nested/skill/SKILL.md",
		"/ext/b",
		"/ext/ab/SKILL.md",
		"/meta/x/inner/s/SKILL.md",
		"/meta/x/s/SKILL.md",
		"/meta/y/SKILL.md",
		"/meta/y/other.md",
		"/elsewhere/SKILL.md",
		join(state.agentDir, "skills/own/SKILL.md"),
		"builtin:skills/example",
		"<inline:1>",
		"",
	];

	it("returns what findSourceInfoForPath returns for every path, with and without the maps", () => {
		for (const [extraMap, metaMap] of [
			[extra, metadata],
			[extra, undefined],
			[undefined, metadata],
			[undefined, undefined],
		] as const) {
			const find = createSourceInfoFinder(state, extraMap, metaMap);
			for (const path of paths) {
				expect(find(path), `${path} extra=${!!extraMap} meta=${!!metaMap}`).toEqual(
					findSourceInfoForPath(state, path, extraMap, metaMap),
				);
			}
		}
	});

	it("keeps the first matching entry in map order and the exact-metadata shortcut", () => {
		const find = createSourceInfoFinder(state, extra, metadata);
		expect(find("/ext/a/nested/skill/SKILL.md")?.source).toBe("npm:a");
		expect(find("/meta/y/SKILL.md")?.source).toBe("npm:y-file");
		expect(find("/meta/x/inner/s/SKILL.md")?.source).toBe("npm:x");
		expect(find("/elsewhere/SKILL.md")).toBeUndefined();
	});
});
