// H-N18 (ADR-0061): the paths that a run named and that did not exist before it, for the verification reminder.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPathLog } from "../../../src/extensions/completion-gate/created-paths.ts";

let dir: string;
const path = (name: string) => join(dir, name);
const touch = (name: string) => writeFileSync(path(name), "x");

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "created-paths-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("createPathLog", () => {
	it("lists a path that was named before it existed and exists now", () => {
		const log = createPathLog();
		log.see(`Run it, then look at ${path("frame.bmp")}.`);
		log.see(`node vm.js > ${path("out.txt")} 2>&1; ls ${path("never-made")}`);
		touch("frame.bmp");
		touch("out.txt");
		expect(log.created()).toEqual([path("frame.bmp"), path("out.txt")]);
	});

	it("never lists a file of the user: not one that was there, not one overwritten, not one named only after it appeared", () => {
		touch("old.log");
		const log = createPathLog();
		log.see(`tail ${path("old.log")}`);
		touch("old.log"); // the run overwrote it
		touch("made.txt"); // by a command that did not name it, or by another program
		log.see(`cat ${path("made.txt")}`);
		expect(log.created()).toEqual([]);
	});

	it("never lists a link that was there, also when its target appears during the run", () => {
		symlinkSync(path("target.txt"), path("link.txt"));
		const log = createPathLog();
		log.see(`cat ${path("link.txt")}`);
		touch("target.txt");
		expect(log.created()).toEqual([]);
	});

	it("never lists a path that it could not look at: only a missing one is new", () => {
		let readable = false;
		const log = createPathLog(() => {
			if (!readable) throw Object.assign(new Error("permission denied"), { code: "EACCES" });
		});
		log.see("ls /root/secret.txt");
		readable = true;
		expect(log.created()).toEqual([]);
	});

	it("leaves out a file that is gone again", () => {
		const log = createPathLog();
		log.see(`cp a ${path("tmp.txt")}`);
		touch("tmp.txt");
		rmSync(path("tmp.txt"));
		expect(log.created()).toEqual([]);
	});

	it("names a new directory once, for all that is in it", () => {
		const log = createPathLog();
		log.see(`mkdir ${path("build")}; cc -o ${path("build/a.o")} a.c; cc -o ${path("build/b.o")} b.c`);
		mkdirSync(path("build"));
		touch("build/a.o");
		touch("build/b.o");
		expect(log.created()).toEqual([`${path("build")}/`]);
	});

	it("reads no path from a URL, a relative path, a variable or a sed expression", () => {
		const seen: string[] = [];
		const log = createPathLog((p) => void seen.push(p));
		log.see(
			"curl https://host/a/b.txt; cat src/x.ts ./y/z $D/out.txt ~/notes; sed 's/foo/bar/' f; ls /opt/tool-1.2/bin.",
		);
		expect(seen).toEqual(["/opt/tool-1.2/bin"]);
	});

	it("keeps the list short", () => {
		const log = createPathLog();
		const names = Array.from({ length: 15 }, (_, i) => `f${String(i).padStart(2, "0")}`);
		log.see(names.map(path).join(" "));
		for (const name of names) touch(name);
		expect(log.created()).toEqual([...names.slice(0, 12).map(path), "and 3 more"]);
	});
});
