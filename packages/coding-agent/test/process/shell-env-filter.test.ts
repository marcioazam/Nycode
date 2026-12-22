import type * as Os from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cpuLimitEnv, getShellEnv, withoutSecretEnv } from "../../src/process/shell.ts";

// A container with a CPU quota: 1 CPU of time, 24 visible.
vi.mock("node:os", async (importOriginal) => {
	const actual = await importOriginal<typeof Os>();
	return {
		...actual,
		availableParallelism: () => 1,
		cpus: () => Array.from({ length: 24 }, () => ({}) as Os.CpuInfo),
	};
});

// Audit 11: provider keys can be kept out of the commands the model runs.
afterEach(() => {
	vi.unstubAllEnvs();
});

describe("shell environment filter", () => {
	it("drops credential-looking names and keeps operational ones", () => {
		expect(
			withoutSecretEnv({
				OPENAI_API_KEY: "a",
				GITHUB_TOKEN: "b",
				AWS_SECRET_ACCESS_KEY: "c",
				DB_PASSWORD: "d",
				PATH: "/bin",
				HOME: "/h",
				LANG: "C",
				SSH_AUTH_SOCK: "/tmp/agent",
			}),
		).toEqual({ PATH: "/bin", HOME: "/h", LANG: "C", SSH_AUTH_SOCK: "/tmp/agent" });
	});

	it("is applied only under NYCODE_SHELL_ENV_FILTER=1", () => {
		vi.stubEnv("ANTHROPIC_API_KEY", "secret");
		expect(getShellEnv().ANTHROPIC_API_KEY).toBe("secret");
		vi.stubEnv("NYCODE_SHELL_ENV_FILTER", "1");
		expect(getShellEnv().ANTHROPIC_API_KEY).toBeUndefined();
		expect(getShellEnv().PATH).toBeDefined();
	});
});

describe("shell CPU limit environment", () => {
	it("tells commands the CPU limit when the quota is below the visible CPUs", () => {
		const env = getShellEnv({ PATH: "/usr/bin" });
		expect(env.OMP_NUM_THREADS).toBe("1");
		expect(env.OMP_THREAD_LIMIT).toBe("1");
	});

	it("adds the pair only when the user set neither variable", () => {
		const count = getShellEnv({ PATH: "/usr/bin", OMP_NUM_THREADS: "4" });
		expect(count.OMP_NUM_THREADS).toBe("4");
		expect(count.OMP_THREAD_LIMIT).toBeUndefined();
		const limit = getShellEnv({ PATH: "/usr/bin", OMP_THREAD_LIMIT: "8" });
		expect(limit.OMP_THREAD_LIMIT).toBe("8");
		expect(limit.OMP_NUM_THREADS).toBeUndefined();
	});

	it("keeps an empty string the user set", () => {
		const env = getShellEnv({ PATH: "/usr/bin", OMP_NUM_THREADS: "" });
		expect(env.OMP_NUM_THREADS).toBe("");
		expect(env.OMP_THREAD_LIMIT).toBeUndefined();
	});

	it("fills keys that are present with the value undefined", () => {
		const env = getShellEnv({ PATH: "/usr/bin", OMP_NUM_THREADS: undefined, OMP_THREAD_LIMIT: undefined });
		expect(env.OMP_NUM_THREADS).toBe("1");
		expect(env.OMP_THREAD_LIMIT).toBe("1");
	});

	it("is turned off by NYCODE_SHELL_CPU_LIMIT=0, also after an earlier call", () => {
		expect(getShellEnv({ PATH: "/usr/bin" }).OMP_NUM_THREADS).toBe("1");
		vi.stubEnv("NYCODE_SHELL_CPU_LIMIT", "0");
		const env = getShellEnv({ PATH: "/usr/bin" });
		expect(env.OMP_NUM_THREADS).toBeUndefined();
		expect(env.OMP_THREAD_LIMIT).toBeUndefined();
	});

	it("cpuLimitEnv gives nothing when the counts are equal and the limit otherwise", () => {
		expect(cpuLimitEnv(24, 24)).toEqual({});
		expect(cpuLimitEnv(2, 24)).toEqual({ OMP_NUM_THREADS: "2", OMP_THREAD_LIMIT: "2" });
	});
});
