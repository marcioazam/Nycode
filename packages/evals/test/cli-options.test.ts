import { describe, expect, it } from "vitest";
import { packageRelativePath, parseEvalCli } from "../src/cli-options.ts";

describe("packageRelativePath", () => {
	const root = "/repo/packages/evals";

	it("returns the package-relative path of an eval file", () => {
		expect(packageRelativePath(root, "evals/docs/models.docs.eval.ts")).toBe("evals/docs/models.docs.eval.ts");
		expect(packageRelativePath(root, `${root}/evals/docs/models.docs.eval.ts`)).toBe(
			"evals/docs/models.docs.eval.ts",
		);
	});

	it("accepts a file whose name starts with two dots (U10F-009)", () => {
		expect(packageRelativePath(root, "..models.docs.eval.ts")).toBe("..models.docs.eval.ts");
	});

	it("rejects paths outside the package", () => {
		expect(() => packageRelativePath(root, "../coding-agent/x.docs.eval.ts")).toThrow("must be inside");
		expect(() => packageRelativePath(root, "/tmp/x.docs.eval.ts")).toThrow("must be inside");
		expect(() => packageRelativePath(root, "..")).toThrow("must be inside");
	});
});

describe("parseEvalCli", () => {
	const environment = { NYCODE_PROVIDER: " fixture ", NYCODE_MODEL: " model " };

	it("uses trimmed environment defaults and one run per variant", () => {
		expect(parseEvalCli([], environment)).toEqual({
			provider: "fixture",
			model: "model",
			runsPerVariant: 1,
			requestedFiles: [],
			discoveryArgs: [],
		});
	});

	it("prefers a complete CLI model selection and keeps files and filters apart", () => {
		expect(
			parseEvalCli(
				["--provider", "cli", "--model=m", "evals/docs/a.docs.eval.ts", "-t", "adds", "--runs-per-variant", "3"],
				environment,
			),
		).toEqual({
			provider: "cli",
			model: "m",
			runsPerVariant: 3,
			requestedFiles: ["evals/docs/a.docs.eval.ts"],
			discoveryArgs: ["-t", "adds"],
		});
		expect(parseEvalCli(["--testNamePattern=adds"], environment).discoveryArgs).toEqual(["--testNamePattern=adds"]);
	});

	it("rejects incomplete model selections", () => {
		expect(() => parseEvalCli(["--provider", "cli"], environment)).toThrow("requires both --provider and --model");
		expect(() => parseEvalCli([], { NYCODE_PROVIDER: "fixture" })).toThrow("or neither");
		expect(() => parseEvalCli([], {})).toThrow("or pass --provider and --model");
	});

	it("rejects missing values, unsupported arguments and invalid repetitions", () => {
		expect(() => parseEvalCli(["--model"], environment)).toThrow("Missing value for --model");
		expect(() => parseEvalCli(["--model", "--provider", "p"], environment)).toThrow("Missing value for --model");
		expect(() => parseEvalCli(["-t"], environment)).toThrow("Missing value for -t");
		expect(() => parseEvalCli(["--testNamePattern="], environment)).toThrow("Missing value");
		expect(() => parseEvalCli(["evals/smoke.eval.ts"], environment)).toThrow("Unsupported eval argument");
		for (const runs of ["0", "-1", "1.5", "x"]) {
			expect(() => parseEvalCli([`--runs-per-variant=${runs}`], environment)).toThrow("positive integer");
		}
		expect(() => parseEvalCli([], { ...environment, NYCODE_EVAL_RUNS_PER_VARIANT: "0" })).toThrow("positive integer");
	});
});
