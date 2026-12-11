// A direct `npx vitest` run must not read or write the developer's real home, config or cache directories.
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("throwaway home", () => {
	it("points HOME, USERPROFILE and the XDG base directories into the same throwaway directory", () => {
		const home = process.env.HOME ?? "";
		expect(home).toContain("nycode-vitest-home-");
		expect(process.env.USERPROFILE).toBe(home);
		expect(process.env.XDG_CONFIG_HOME).toBe(join(home, ".config"));
		expect(process.env.XDG_CACHE_HOME).toBe(join(home, ".cache"));
	});
});
