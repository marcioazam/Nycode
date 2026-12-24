// Item 18 of the headless-lean extension (docs/specs/0002-headless-lean.md): the bound a model writes on its own command. The
// session path is in test/suite/extensions/headless-long-run.test.ts.
import { describe, expect, it } from "vitest";
import { boundSeconds } from "../../../src/extensions/headless-lean/processes/long-run.ts";
import { clockReminder, clockSeconds } from "../../../src/extensions/headless-lean/processes/run-clock.ts";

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

// Item 20: the clock of the run.
describe("clockSeconds", () => {
	it.each([
		["the time left until the 20th minute", 1800, 300, 900],
		["a fraction of a second, up", 1800, 299.2, 901],
		["at least 10 minutes just before it", 1800, 1100, 600],
		["10 minutes after it", 1800, 4000, 600],
	])("holds the turn for %s", (_case, timeout, elapsed, seconds) => {
		expect(clockSeconds("bash check.sh", timeout, elapsed)).toBe(seconds);
	});

	it.each([
		["a call that ends before the 20th minute", "make", 900, 300],
		["a call of 10 minutes after it", "make", 600, 4000],
		["a call without a timeout", "make", undefined, 4000],
		["a command that is in the background already", "make &", 1800, 4000],
		["a fixed sleep", "sleep 1500", 1800, 4000],
	])("leaves %s alone", (_case, command, timeout, elapsed) => {
		expect(clockSeconds(command, timeout, elapsed)).toBeUndefined();
	});
});

describe("clockReminder", () => {
	const held = (seconds: number) =>
		`ok 1\n[bash-timeout] Still running after ${seconds} s: left running in the background`;

	it("says how long the run has taken", () => {
		const text = clockReminder(held(900), 1261);
		expect(text).toContain("This run has taken 21 minutes so far");
		expect(text).toMatch(/^<system-reminder>/);
	});

	it.each([
		["a wait that item 18 cut at 120 s", held(120), 1261],
		["a long wait before the 20th minute", held(600), 700],
		["a result without the note", "ok 1", 1261],
	])("says nothing after %s", (_case, output, elapsed) => {
		expect(clockReminder(output, elapsed)).toBeUndefined();
	});
});
