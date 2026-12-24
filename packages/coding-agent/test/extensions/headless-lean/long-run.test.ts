// Item 18 of the headless-lean extension (docs/specs/0002-headless-lean.md): the bound a model writes on its own command. The
// session path is in test/suite/extensions/headless-long-run.test.ts.
import { describe, expect, it } from "vitest";
import { boundSeconds } from "../../../src/extensions/headless-lean/processes/long-run.ts";

describe("boundSeconds", () => {
	it.each([
		["cd /app; timeout 590 node vm.js > /tmp/out.txt 2>&1; tail -5 /tmp/out.txt", 590],
		["(timeout -k 5 10m make -j4 2>&1 | tail)", 600],
		["timeout --signal=KILL 1h ./server", 3600],
		["timeout 30 a; timeout 300 b", 300],
		["time (timeout 200s python3 interp.py)", 200],
	])("%s", (command, seconds) => {
		expect(boundSeconds(command)).toBe(seconds);
	});

	it.each([
		"make -j4",
		"npm run test -- --timeout 5000 x",
		"echo 'no timeout here'",
		"curl --max-time 600 x",
		"my-timeout 900 x",
	])("%s has none", (command) => {
		expect(boundSeconds(command)).toBe(0);
	});
});
