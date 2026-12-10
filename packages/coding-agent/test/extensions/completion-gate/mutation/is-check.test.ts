// Mutation tests targeting src/extensions/completion-gate/index.ts: isCheckCommand matching and wrapper peeling.
import { describe, expect, it } from "vitest";
import { isCheckCommand } from "../../../../src/extensions/completion-gate/index.ts";

describe("isCheckCommand direct runners", () => {
	it("matches test and lint runners at the start of a segment", () => {
		for (const cmd of [
			"pytest",
			"pytest tests/",
			"mypy src",
			"ruff check .",
			"vitest run",
			"jest",
			"tsc",
			"eslint src",
			"biome check",
			"shellcheck x.sh",
			"phpunit",
			"rspec",
			"tflint",
			"pyright",
			"pylint x",
			"flake8 x",
			"tox",
			"nox",
			"golangci-lint run",
			"staticcheck ./...",
			"oxlint",
			"tsgo",
			"py_compile x.py",
			"unittest discover",
		]) {
			expect(isCheckCommand(cmd), cmd).toBe(true);
		}
	});

	it("matches compound command patterns", () => {
		for (const cmd of [
			"go test ./...",
			"go vet ./...",
			"go build ./...",
			"cargo test",
			"cargo check",
			"cargo clippy",
			"cargo build",
			"cargo nextest run",
			"npm test",
			"npm run test",
			"npm run lint",
			"npm run build",
			"npm run check",
			"npm run typecheck",
			"npm t",
			"pnpm test",
			"yarn build",
			"bun test",
			"playwright test",
			"prettier --check .",
			"make test",
			"make check",
			"just lint",
			"task verify",
			"gradle test",
			"gradlew build",
			"mvn test",
			"mvnw verify",
			"dotnet test",
			"dotnet build",
			"terraform validate",
			"tofu validate",
			"sh -n x.sh",
			"bash -n x.sh",
			"node --test",
			"node --check x.js",
			"deno test",
			"deno lint",
			"php -l x.php",
			"swift test",
			"swift build",
			"buf lint",
			"python3 structure.py",
			"python check-foo.py",
			"python3 test_bar.py",
		]) {
			expect(isCheckCommand(cmd), cmd).toBe(true);
		}
	});

	it("does not match non-checks", () => {
		for (const cmd of [
			"ls -la",
			"cat eslint.config.js",
			"rg pytest",
			"echo go test",
			"git log",
			"python3 script.py",
			"python3 structure.txt",
			"node server.js",
			"go run main.go",
			"cargo run",
			"npm install",
			"npm run dev",
			"vim test.py",
		]) {
			expect(isCheckCommand(cmd), cmd).toBe(false);
		}
	});

	it("matches after command separators", () => {
		expect(isCheckCommand("cd x && pytest")).toBe(true);
		expect(isCheckCommand("cd x; pytest")).toBe(true);
		expect(isCheckCommand("cd x | pytest")).toBe(true);
		expect(isCheckCommand("cd x || pytest")).toBe(true);
		expect(isCheckCommand("(pytest)")).toBe(true);
		expect(isCheckCommand("cd x\npytest")).toBe(true);
	});

	it("a check in a later segment counts", () => {
		expect(isCheckCommand("ls && ls && vitest run")).toBe(true);
		expect(isCheckCommand("false || npm test")).toBe(true);
	});
});

describe("isCheckCommand wrapper peeling", () => {
	it("peels env assignments and env wrappers", () => {
		expect(isCheckCommand("A=1 pytest")).toBe(true);
		expect(isCheckCommand("env pytest")).toBe(true);
		expect(isCheckCommand("env A=1 pytest")).toBe(true);
	});

	it("peels npx, time, nice, sudo, timeout", () => {
		expect(isCheckCommand("npx vitest run")).toBe(true);
		expect(isCheckCommand("time pytest")).toBe(true);
		expect(isCheckCommand("nice pytest")).toBe(true);
		expect(isCheckCommand("sudo pytest")).toBe(true);
		expect(isCheckCommand("timeout 60 pytest")).toBe(true);
		expect(isCheckCommand("bunx vitest")).toBe(true);
	});

	it("peels python -m and poetry/pipenv/uv run", () => {
		expect(isCheckCommand("python -m pytest")).toBe(true);
		expect(isCheckCommand("python3 -m pytest")).toBe(true);
		expect(isCheckCommand("poetry run pytest")).toBe(true);
		expect(isCheckCommand("pipenv run pytest")).toBe(true);
		expect(isCheckCommand("uv run pytest")).toBe(true);
	});

	it("peels a leading ./", () => {
		expect(isCheckCommand("./pytest")).toBe(true);
	});

	it("peels nested wrappers", () => {
		expect(isCheckCommand("sudo env A=1 npx vitest")).toBe(true);
		expect(isCheckCommand("time timeout 5 pytest")).toBe(true);
	});

	it("does not peel a wrapper into a non-check", () => {
		expect(isCheckCommand("npx cowsay")).toBe(false);
		expect(isCheckCommand("env ls")).toBe(false);
	});

	it("git-deliver counts as a check", () => {
		expect(isCheckCommand("git-deliver")).toBe(true);
		expect(isCheckCommand("bash bin/git-deliver")).toBe(false);
		expect(isCheckCommand("node scripts/git-deliver x")).toBe(false);
		expect(isCheckCommand("python3 git-deliver.py")).toBe(false);
	});
});

describe("isCheckCommand mutation targeting", () => {
	it("matches case-insensitively", () => {
		expect(isCheckCommand("NPM test")).toBe(true);
		expect(isCheckCommand("PyTest")).toBe(true);
		expect(isCheckCommand("VITEST run")).toBe(true);
		expect(isCheckCommand("NPM RUN CHECK")).toBe(true);
	});

	it("strips ./ revealed after peeling a wrapper", () => {
		expect(isCheckCommand("env ./pytest")).toBe(true);
		expect(isCheckCommand("npx ./vitest")).toBe(true);
		expect(isCheckCommand("./npx vitest")).toBe(true);
	});

	it("an unmatched wrapper chain still detects nothing", () => {
		expect(isCheckCommand("env ./cowsay")).toBe(false);
	});

	// L13-01/02
	it("ignores separators and parentheses inside quotes while recognizing real subshells", () => {
		expect(isCheckCommand("git commit -m 'run (npm test) later'")).toBe(false);
		expect(isCheckCommand("touch '(npm test)'")).toBe(false);
		expect(isCheckCommand("(cd pkg && npm test)")).toBe(true);
	});
});
