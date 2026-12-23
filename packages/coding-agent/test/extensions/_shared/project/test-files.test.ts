// What the file names of a project say about its tests: the headless prompt picks sentences by it (spec 0002).
import fs, { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testFilesOf } from "../../../../src/extensions/_shared/project/test-files.ts";

const made: string[] = [];
function files(...names: string[]): string {
	const root = mkdtempSync(join(tmpdir(), "test-files-"));
	made.push(root);
	for (const name of names) {
		mkdirSync(dirname(join(root, name)), { recursive: true });
		writeFileSync(join(root, name), "");
	}
	return root;
}
const repository = (...names: string[]) => files(".git/HEAD", ...names);
afterEach(() => {
	vi.unstubAllEnvs();
	for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("testFilesOf", () => {
	it.each([
		"src/a.test.ts",
		"src/a.spec.jsx",
		"src/app.e2e-spec.ts",
		"src/__tests__/a.js",
		"test_app.py",
		"shop/tests.py",
		"shop/unit_tests.py",
		"tests/checks.py",
		"services/api/internal/store/store_test.go",
		"tests/cli.rs",
		"src/store/tests.rs",
		"src/store_test.cc",
		"test_store.c",
		"run_tests.sh",
		"src/test/java/org/x/StoreTest.java",
		"src/org/x/TestStore.java",
		"X.Tests/StoreTests.cs",
		"spec/store_spec.rb",
		"test/store.bats",
		"t/store.t",
		"test/deep/a.scm",
	])("sees a test in %s", (name) => {
		expect(testFilesOf(repository("README.md", name))).toBe("some");
	});

	it.each([
		["nothing", []],
		["only code", ["people/cli.py", "people/store.py", "src/latest.ts", "contest/a.py", "README.md"]],
		["only tests of its dependencies", ["node_modules/x/x.test.js", ".venv/lib/test_y.py", "vendor/z/z_test.go"]],
		["the test split of a data set", ["data/test/a.json", "test/1.png", "test.csv", "a.py"]],
		["only data for tests", ["tests/Fixtures/a.py", "tests/test_data/b.py", "testdata/a_test.go", "a.go"]],
		["a specification that is code", ["api_spec.py", "task_spec.go", "a.spec.md"]],
		[
			"names that only end like a test",
			["src/Latest.java", "src/Contest.cs", "Attest.kt", "contest.rb", "Test.java", "Testimony.java", "contest.sh"],
		],
	])("a repository with %s has none", (_, names) => {
		expect(testFilesOf(repository(...names))).toBe("none");
	});

	it("looks at the whole repository, not only below the working directory", () => {
		const root = repository("src/app/main.py", "tests/test_main.py");
		expect(testFilesOf(join(root, "src/app"))).toBe("some");
		expect(testFilesOf(join(repository("src/app/main.py"), "src/app"))).toBe("none");
	});

	it("outside a repository a test can be seen, but its absence is not known", () => {
		expect(testFilesOf(files("a.py", "tests/test_a.py"))).toBe("some");
		expect(testFilesOf(files("a.py"))).toBe("unknown");
	});

	it("the home directory and / are not a project; below a home that is a repository, the working directory is", () => {
		const home = repository("tests/test_a.py", "with/tests/test_b.py", "without/a.py");
		vi.stubEnv("HOME", home);
		expect(testFilesOf(home)).toBe("unknown");
		expect(testFilesOf(join(home, "with"))).toBe("some");
		expect(testFilesOf(join(home, "without"))).toBe("unknown");
		expect(testFilesOf("/")).toBe("unknown");
	});

	it("does not follow a link out of the repository", () => {
		const root = repository("a.py");
		symlinkSync(join(files("tests/test_a.py"), "tests"), join(root, "linked"));
		expect(testFilesOf(root)).toBe("none");
	});

	it("does not know when it could not look at everything: too many entries, across directories or in one", () => {
		const dirs = repository(...Array.from({ length: 60 }, (_, i) => `d${i}/a.txt`));
		const flat = repository(...Array.from({ length: 60 }, (_, i) => `a${i}.txt`));
		for (const root of [dirs, flat]) {
			expect(testFilesOf(root, 40)).toBe("unknown");
			expect(testFilesOf(root, 400)).toBe("none");
		}
	});

	it.each([
		"readSync",
		"closeSync",
	] as const)("does not know when %s of a directory fails, but still sees a test elsewhere", (method) => {
		const root = repository("a/x.txt", "b/y.txt");
		const tested = repository("a/x.txt", "b/c/tests/test_a.py"); // `a` is read before the level of the test
		expect(testFilesOf(root)).toBe("none");
		const real = fs.opendirSync;
		const spy = vi.spyOn(fs, "opendirSync").mockImplementation((path) => {
			const dir = real(path);
			if (String(path).endsWith("/a")) {
				dir[method] = () => {
					throw new Error("EIO");
				};
			}
			return dir;
		});
		syncBuiltinESMExports();
		try {
			expect(testFilesOf(root)).toBe("unknown");
			expect(testFilesOf(tested)).toBe("some");
			expect(spy).toHaveBeenCalled();
		} finally {
			spy.mockRestore();
			syncBuiltinESMExports();
		}
	});
});
