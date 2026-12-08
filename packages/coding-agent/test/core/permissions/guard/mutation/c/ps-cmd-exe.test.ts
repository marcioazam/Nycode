// Mutation tests targeting src/core/permissions/guard/ps/cmd-exe.ts: cmd.exe payload findings.
import { describe, expect, it } from "vitest";
import { checkCmdPayload } from "../../../../../../src/core/permissions/guard/ps/cmd-exe.ts";

const levels = (payload: string): string[] => checkCmdPayload(payload).map(([level]) => level);
const denies = (payload: string): boolean => levels(payload).includes("deny");
const asks = (payload: string): boolean => levels(payload).includes("ask");
const clean = (payload: string): boolean => levels(payload).length === 0;
const POWER = "shut" + "down";

describe("checkCmdPayload recursive deletes", () => {
	it("denies recursive delete of root, drives and home", () => {
		expect(denies("rd /s /q C:\\")).toBe(true);
		expect(denies("rmdir /s C:\\Windows")).toBe(true);
		expect(denies("del /s /q /")).toBe(true);
		expect(denies("rd /s ~")).toBe(true);
	});

	it("denies forced recursive delete anywhere", () => {
		expect(denies("rd /s /q C:\\temp\\x")).toBe(true);
		expect(denies("del /s /f somedir")).toBe(true);
	});

	it("asks for recursive delete without force", () => {
		expect(asks("rd /s C:\\temp\\x")).toBe(true);
		expect(denies("rd /s C:\\temp\\x")).toBe(false);
		expect(asks("erase /s subdir")).toBe(true);
	});

	it("ignores non-recursive deletes and non-delete commands", () => {
		expect(clean("rd C:\\temp\\x")).toBe(true);
		expect(clean("del file.txt")).toBe(true);
		expect(clean("echo /s /q")).toBe(true);
		expect(clean("")).toBe(true);
	});

	it("treats packed and separate switches alike but not paths", () => {
		expect(denies("rd /s/q C:\\temp\\x")).toBe(true);
		expect(clean("rd /sq C:\\temp\\x")).toBe(true);
		expect(clean("rd /home x")).toBe(true);
	});

	it("handles cmd.exe of any spelling", () => {
		expect(asks("rmdir.exe /s x")).toBe(true);
		expect(asks("C:\\Windows\\System32\\rmdir.exe /s x")).toBe(true);
	});
});

describe("checkCmdPayload disk and power commands", () => {
	it("denies format and diskpart", () => {
		expect(denies("format C:")).toBe(true);
		expect(denies("format")).toBe(true);
		expect(denies("diskpart")).toBe(true);
		expect(denies("diskpart /s script.txt")).toBe(true);
	});

	it("denies power commands with power switches", () => {
		for (const flag of ["/s", "/r", "/p", "/h", "/g", "/l"]) {
			expect(denies(`${POWER} ${flag}`), flag).toBe(true);
		}
		expect(clean(`${POWER} /a`)).toBe(true);
		expect(clean(POWER)).toBe(true);
	});

	it("splits segments at cmd operators", () => {
		expect(denies("echo hi & format C:")).toBe(true);
		expect(denies("echo hi && diskpart")).toBe(true);
		expect(denies("echo hi | format C:")).toBe(true);
		expect(denies("echo hi || rd /s /q /")).toBe(true);
		expect(clean("echo a & echo b")).toBe(true);
	});

	it("strips quotes before reading commands and targets", () => {
		expect(denies('"format" C:')).toBe(true);
		expect(asks('rd /s "C:\\temp\\x"')).toBe(true);
	});

	it("ignores empty segments and tokens", () => {
		expect(clean("   ")).toBe(true);
		expect(clean("&")).toBe(true);
		expect(asks("  rd   /s   x  ")).toBe(true);
	});
});

describe("checkCmdPayload target and token details", () => {
	it("denies when any target is catastrophic even among others", () => {
		expect(denies("rd /s C:\\ x")).toBe(true);
		expect(denies("rd /s x C:\\")).toBe(true);
		expect(asks("rd /s x y")).toBe(true);
		expect(denies("rd /s x y")).toBe(false);
	});

	it("drops empty quoted tokens before reading the command", () => {
		expect(asks('"" rd /s x')).toBe(true);
		expect(asks("'' rd /s x")).toBe(true);
	});

	it("reads tab-separated tokens", () => {
		expect(asks("rd\t/s\tx")).toBe(true);
	});
});
