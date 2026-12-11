import { posix, win32 } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createPathWithin, getPathComparisonKey, isPathWithin } from "../../src/fs/paths.ts";

/** The comparison as it was written before the parent key was hoisted: both keys recomputed on every call. */
function referenceIsPathWithin(parent: string, child: string): boolean {
	const parentKey = getPathComparisonKey(parent);
	const childKey = getPathComparisonKey(child);
	if (childKey === parentKey) return true;
	const sep = process.platform === "win32" ? win32.sep : posix.sep;
	return childKey.startsWith(parentKey.endsWith(sep) ? parentKey : `${parentKey}${sep}`);
}

const originalPlatform = Object.getOwnPropertyDescriptor(process, "platform");
afterEach(() => {
	if (originalPlatform) Object.defineProperty(process, "platform", originalPlatform);
});

const POSIX_ROOTS = [
	"/",
	"/home/me/skills",
	"/home/me/skills/",
	"/home/me/Skills",
	"/home/me/skills/../skills",
	"/tmp/a b",
];
const POSIX_CHILDREN = [
	"/",
	"/home",
	"/home/me/skills",
	"/home/me/skills/",
	"/home/me/skills/a/SKILL.md",
	"/home/me/skills/a/../b/SKILL.md",
	"/home/me/skills2/a/SKILL.md",
	"/home/me/skills-extra",
	"/home/me/SKILLS/a",
	"/home/me/Skills/nested/deep/file.md",
	"/home/me/other/../skills/x",
	"/tmp/a b/c",
	"/tmp/a bc",
	"relative/skills/a",
];
const WIN_ROOTS = ["C:\\", "C:\\Users\\Me\\skills", "c:\\users\\me\\skills\\", "D:\\data", "\\\\server\\share"];
const WIN_CHILDREN = [
	"C:\\",
	"c:\\Users",
	"C:\\Users\\Me\\SKILLS\\a\\SKILL.md",
	"C:\\Users\\Me\\skills2\\a",
	"C:/Users/Me/skills/nested/file.md",
	"D:\\data\\x",
	"d:\\DATA",
	"E:\\data\\x",
	"\\\\SERVER\\Share\\folder",
	"\\\\server\\share2\\folder",
];

describe("createPathWithin", () => {
	it.each([
		["linux", POSIX_ROOTS, POSIX_CHILDREN],
		["win32", WIN_ROOTS, WIN_CHILDREN],
	] as const)("matches the per-call comparison for every root and child on %s", (platform, roots, children) => {
		Object.defineProperty(process, "platform", { value: platform });
		let inside = 0;
		for (const root of roots) {
			const within = createPathWithin(root);
			for (const child of children) {
				const expected = referenceIsPathWithin(root, child);
				expect(within(child), `${root} / ${child}`).toBe(expected);
				expect(isPathWithin(root, child), `${root} / ${child}`).toBe(expected);
				if (expected) inside += 1;
			}
		}
		// The matrix exercises both outcomes.
		expect(inside).toBeGreaterThan(5);
		expect(inside).toBeLessThan(roots.length * children.length);
	});

	it("does not treat a sibling that shares a name prefix as inside", () => {
		const within = createPathWithin("/a/b");
		expect(within("/a/b")).toBe(true);
		expect(within("/a/b/c")).toBe(true);
		expect(within("/a/bc")).toBe(false);
	});
});
