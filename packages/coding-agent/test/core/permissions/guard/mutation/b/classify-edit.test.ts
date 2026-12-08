// Mutation tests for packages/coding-agent/src/core/permissions/guard/modes/classify.ts: edit classification.
import { linkSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { analyze } from "../../../../../../src/core/permissions/guard/modes/classify.ts";

const root = join(tmpdir(), `guard-classify-edit-mutation-${process.pid}`);
const proj = join(root, "proj");
const home = join(root, "home");
const outside = join(root, "outside");
let savedHome: string | undefined;

beforeEach(() => {
	savedHome = process.env.HOME;
	process.env.HOME = home;
	rmSync(root, { recursive: true, force: true });
	mkdirSync(join(proj, "sub"), { recursive: true });
	writeFileSync(join(proj, "file.txt"), "x");
	writeFileSync(join(proj, "other.txt"), "x");
	writeFileSync(join(proj, "sub", "nested.txt"), "x");
	mkdirSync(home, { recursive: true });
	mkdirSync(outside, { recursive: true });
	writeFileSync(join(outside, "out.txt"), "x");
});

afterEach(() => {
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

const noDeny = () => false;
const roots = [proj];
const kind = (cmd: unknown, readDenied: (p: string) => boolean = noDeny) => analyze(cmd, proj, roots, readDenied);

describe("sed classification", () => {
	it.each([
		{ name: "sed s without -i", cmd: "sed s/a/b/ file.txt", expected: "readonly" },
		{ name: "sed -i in scope", cmd: "sed -i s/a/b/ file.txt", expected: "edit" },
		{ name: "sed -i with suffix", cmd: "sed -i.bak s/a/b/ file.txt", expected: "edit" },
		{ name: "sed -n s", cmd: "sed -n s/a/b/ file.txt", expected: "readonly" },
		{ name: "sed -E -i", cmd: "sed -E -i s/a/b/ file.txt", expected: "edit" },
		{ name: "sed -r -i", cmd: "sed -r -i s/a/b/ file.txt", expected: "edit" },
		{ name: "sed -e script", cmd: "sed -e s/a/b/ file.txt", expected: "readonly" },
		{ name: "sed -e script -i", cmd: "sed -i -e s/a/b/ file.txt", expected: "edit" },
		{ name: "sed pipe delimiter quoted", cmd: "sed -i 's|a|b|' file.txt", expected: "edit" },
		{ name: "sed hash delimiter", cmd: "sed -i s#a#b# file.txt", expected: "edit" },
		{ name: "sed comma delimiter", cmd: "sed -i s,a,b, file.txt", expected: "edit" },
		{ name: "sed colon delimiter", cmd: "sed -i s:a:b: file.txt", expected: "edit" },
		{ name: "sed at delimiter", cmd: "sed -i s@a@b@ file.txt", expected: "edit" },
		{ name: "sed with flags", cmd: "sed -i s/a/b/g file.txt", expected: "edit" },
		{ name: "sed with I flag", cmd: "sed -i s/a/b/gI file.txt", expected: "edit" },
		{ name: "sed with number flag", cmd: "sed -i s/a/b/2 file.txt", expected: "edit" },
		{ name: "sed after double dash", cmd: "sed -i -- s/a/b/ file.txt", expected: "edit" },
	])("$name", ({ cmd, expected }) => {
		expect(kind(cmd)).toBe(expected);
	});

	it.each([
		{ name: "sed no script", cmd: "sed -i file.txt" },
		{ name: "sed not a substitution", cmd: "sed -i d file.txt" },
		{ name: "sed unknown flag", cmd: "sed -z s/a/b/ file.txt" },
		{ name: "sed -i without operands", cmd: "sed -i s/a/b/" },
		{ name: "sed target outside scope", cmd: "sed -i s/a/b/ ../outside/out.txt" },
		{ name: "sed target glob", cmd: "sed -i s/a/b/ *.txt" },
		{ name: "sed unterminated script", cmd: "sed -i s/a/b file.txt" },
		{ name: "sed -e without value", cmd: "sed -e" },
		{ name: "sed second -e", cmd: "sed -e s/a/b/ -e s/c/d/ file.txt" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});

	it("rejects a sed operand in a denied area", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		const denySsh = (p: string) => p.includes(".ssh");
		expect(kind("sed s/a/b/ .ssh/id", denySsh)).toBeUndefined();
		expect(kind("sed s/a/b/ file.txt", denySsh)).toBe("readonly");
	});

	it("rejects an edit combined with any other segment", () => {
		expect(kind("sed -i s/a/b/ file.txt && ls")).toBeUndefined();
		expect(kind("ls && sed -i s/a/b/ file.txt")).toBeUndefined();
		expect(kind("sed -i s/a/b/ file.txt | cat")).toBeUndefined();
	});
});

describe("mkdir touch rmdir", () => {
	it.each([
		{ name: "mkdir one operand", cmd: "mkdir newdir", expected: "edit" },
		{ name: "mkdir -p", cmd: "mkdir -p a/b", expected: "edit" },
		{ name: "mkdir --parents", cmd: "mkdir --parents a/b", expected: "edit" },
		{ name: "mkdir -v --verbose mix", cmd: "mkdir --verbose newdir", expected: "edit" },
		{ name: "mkdir -pv bundle", cmd: "mkdir -pv a/b", expected: "edit" },
		{ name: "touch file", cmd: "touch newfile", expected: "edit" },
		{ name: "touch two files", cmd: "touch newfile another", expected: "edit" },
		{ name: "rmdir sub", cmd: "rmdir sub", expected: "edit" },
		{ name: "rmdir -v", cmd: "rmdir -v sub", expected: "edit" },
		{ name: "mkdir after double dash", cmd: "mkdir -- -p", expected: "edit" },
		{ name: "mkdir the scope root itself", cmd: "mkdir .", expected: "edit" },
		{ name: "touch the scope root itself", cmd: "touch .", expected: "edit" },
		{ name: "rmdir --verbose long", cmd: "rmdir --verbose sub", expected: "edit" },
		{ name: "rm --verbose long", cmd: "rm --verbose file.txt", expected: "edit" },
	])("$name", ({ cmd, expected }) => {
		expect(kind(cmd)).toBe(expected);
	});

	it.each([
		{ name: "mkdir no operands", cmd: "mkdir" },
		{ name: "mkdir unknown flag", cmd: "mkdir -m 755 x" },
		{ name: "mkdir unknown long", cmd: "mkdir --mode=755 x" },
		{ name: "touch no operands", cmd: "touch" },
		{ name: "touch any flag", cmd: "touch -c x" },
		{ name: "rmdir no operands", cmd: "rmdir" },
		{ name: "rmdir the scope root itself", cmd: "rmdir ." },
		{ name: "mkdir outside scope", cmd: "mkdir ../outside/x" },
		{ name: "mkdir a glob", cmd: "mkdir x*" },
		{ name: "touch an absolute outside path", cmd: "touch /etc/x" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});
});

describe("rm classification", () => {
	it.each([
		{ name: "rm a file", cmd: "rm file.txt", expected: "edit" },
		{ name: "rm -v", cmd: "rm -v file.txt", expected: "edit" },
		{ name: "rm -r a clean tree", cmd: "rm -r sub", expected: "edit" },
		{ name: "rm -R", cmd: "rm -R sub", expected: "edit" },
		{ name: "rm --recursive", cmd: "rm --recursive sub", expected: "edit" },
		{ name: "rm -f non recursive", cmd: "rm -f file.txt", expected: "edit" },
		{ name: "rm --force", cmd: "rm --force file.txt", expected: "edit" },
		{ name: "rm -rv bundle", cmd: "rm -rv sub", expected: "edit" },
	])("$name", ({ cmd, expected }) => {
		expect(kind(cmd)).toBe(expected);
	});

	it.each([
		{ name: "rm no operands", cmd: "rm" },
		{ name: "rm -rf", cmd: "rm -rf sub" },
		{ name: "rm -fr", cmd: "rm -fr sub" },
		{ name: "rm -r --force", cmd: "rm -r --force sub" },
		{ name: "rm --recursive -f", cmd: "rm --recursive -f sub" },
		{ name: "rm unknown flag", cmd: "rm -x file.txt" },
		{ name: "rm outside scope", cmd: "rm ../outside/out.txt" },
		{ name: "rm the scope root itself", cmd: "rm ." },
		{ name: "rm -r the scope root", cmd: "rm -r ." },
		{ name: "rm -r a tree holding a protected entry", cmd: "rm -r protree", protree: true },
		{ name: "rm -r through a symlinked path", cmd: "rm -r dirlink", dirlink: true },
		{ name: "rm a glob", cmd: "rm *.txt" },
	])("$name is not classified", ({ cmd, protree, dirlink }) => {
		if (protree) {
			mkdirSync(join(proj, "protree", ".git"), { recursive: true });
		}
		if (dirlink) {
			mkdirSync(join(proj, "realdir"), { recursive: true });
			symlinkSync(join(proj, "realdir"), join(proj, "dirlink"));
		}
		expect(kind(cmd)).toBeUndefined();
	});
});

describe("cp and mv classification", () => {
	it.each([
		{ name: "cp a file onto a new path", cmd: "cp file.txt copy.txt", expected: "edit" },
		{ name: "cp -v", cmd: "cp -v file.txt copy.txt", expected: "edit" },
		{ name: "cp -npf bundle", cmd: "cp -npf file.txt copy.txt", expected: "edit" },
		{ name: "cp long flags", cmd: "cp --verbose --no-clobber --force file.txt copy.txt", expected: "edit" },
		{ name: "cp onto an existing file", cmd: "cp file.txt other.txt", expected: "edit" },
		{ name: "cp into a subdir path", cmd: "cp file.txt sub/copy.txt", expected: "edit" },
		{ name: "mv a file", cmd: "mv file.txt moved.txt", expected: "edit" },
		{ name: "mv -vnf", cmd: "mv -vnf file.txt moved.txt", expected: "edit" },
		{ name: "mv long flags", cmd: "mv --verbose --no-clobber --force file.txt moved.txt", expected: "edit" },
		{ name: "mv onto an existing file", cmd: "mv file.txt other.txt", expected: "edit" },
	])("$name", ({ cmd, expected }) => {
		expect(kind(cmd)).toBe(expected);
	});

	it.each([
		{ name: "cp one operand", cmd: "cp file.txt" },
		{ name: "mv one operand", cmd: "mv file.txt" },
		{ name: "mv no operands", cmd: "mv" },
		{ name: "mv three operands", cmd: "mv file.txt other.txt sub/nested.txt" },
		{ name: "cp three operands", cmd: "cp file.txt other.txt sub/nested.txt" },
		{ name: "cp a missing source", cmd: "cp missing.txt copy.txt" },
		{ name: "cp a symlinked source", cmd: "cp link.txt copy.txt", link: true },
		{ name: "cp -r is not in the flag set", cmd: "cp -r file.txt copy.txt" },
		{ name: "cp unknown long flag", cmd: "cp --recursive file.txt copy.txt" },
		{ name: "cp onto a directory", cmd: "cp file.txt sub" },
		{ name: "cp onto a trailing slash", cmd: "cp file.txt sub/" },
		{ name: "cp into a missing directory", cmd: "cp file.txt nodir/x" },
		{ name: "cp out of scope target", cmd: "cp file.txt ../outside/x" },
		{ name: "cp out of scope source", cmd: "cp ../outside/out.txt x" },
		{ name: "cp a glob", cmd: "cp *.txt x" },
		{ name: "cp onto a hardlinked file", cmd: "cp file.txt hard.txt", hard: true },
		{ name: "cp onto a symlink", cmd: "cp file.txt slink", slink: true },
		{ name: "mv onto a symlink", cmd: "mv file.txt slink", slink: true },
	])("$name is not classified", ({ cmd, link, hard, slink }) => {
		if (link) symlinkSync(join(proj, "file.txt"), join(proj, "link.txt"));
		if (hard) linkSync(join(proj, "file.txt"), join(proj, "hard.txt"));
		if (slink) symlinkSync(join(proj, "other.txt"), join(proj, "slink"));
		expect(kind(cmd)).toBeUndefined();
	});

	it("mv onto a hardlinked file is still edit", () => {
		linkSync(join(proj, "file.txt"), join(proj, "hard.txt"));
		expect(kind("mv file.txt hard.txt")).toBe("edit");
	});

	it("cp reads operands against the denied list", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		const denySsh = (p: string) => p.includes(".ssh");
		expect(kind("cp .ssh/id copy.txt", denySsh)).toBeUndefined();
		expect(kind("cp file.txt .ssh/id", denySsh)).toBeUndefined();
		expect(kind("cp file.txt copy.txt", denySsh)).toBe("edit");
	});
});

describe("edit segments in chains", () => {
	it("rejects two edit segments", () => {
		expect(kind("touch a && touch b")).toBeUndefined();
	});

	it("rejects one edit mixed with a readonly segment", () => {
		expect(kind("touch a ; ls")).toBeUndefined();
	});
});

describe("cp mv corner inputs", () => {
	it("rejects an unresolvable source user instead of throwing", () => {
		expect(kind("cp ~root/x copy.txt")).toBeUndefined();
		expect(kind("mv ~root/x copy.txt")).toBeUndefined();
	});

	it("accepts an absolute in-scope destination", () => {
		expect(kind(`cp file.txt ${join(proj, "copy.txt")}`)).toBe("edit");
		expect(kind(`mv file.txt ${join(proj, "moved.txt")}`)).toBe("edit");
	});

	it("does not read-check mv operands", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		const denyExact = (p: string) => p === join(proj, ".ssh", "id");
		expect(kind("mv .ssh/id moved.txt", denyExact)).toBe("edit");
		expect(kind("cp .ssh/id copy.txt", denyExact)).toBeUndefined();
	});

	it("rejects capital-R recursive force combinations", () => {
		expect(kind("rm -Rf sub")).toBeUndefined();
		expect(kind("rm -R --force sub")).toBeUndefined();
		expect(kind("rm -R sub")).toBe("edit");
	});

	it("accepts a dash operand for mkdir", () => {
		expect(kind("mkdir -")).toBe("edit");
		expect(kind("touch -")).toBe("edit");
	});
});

describe("sed read-blocked operand precision", () => {
	it("rejects when any one of several operands is denied", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		const denyExact = (p: string) => p === join(proj, ".ssh", "id");
		expect(kind("sed s/a/b/ file.txt .ssh/id", denyExact)).toBeUndefined();
		expect(kind("sed s/a/b/ file.txt other.txt", denyExact)).toBe("readonly");
	});
});

describe("criticality and recursive-walk precision", () => {
	it("rejects a recursive rm whose real path is critical even when the lexical is not", () => {
		symlinkSync(proj, join(proj, "looplink"));
		expect(kind("rm -r looplink")).toBeUndefined();
		expect(kind("rm looplink")).toBeUndefined();
		symlinkSync(join(proj, "file.txt"), join(proj, "plainlink"));
		expect(kind("rm plainlink")).toBe("edit");
	});

	it("rejects a recursive rm when any one of several operands holds a protected entry", () => {
		mkdirSync(join(proj, "protree", ".git"), { recursive: true });
		mkdirSync(join(proj, "clean"), { recursive: true });
		expect(kind("rm -r protree clean")).toBeUndefined();
		expect(kind("rm -r clean sub")).toBe("edit");
	});

	it("rejects sed with flags but no script at all", () => {
		expect(kind("sed -n")).toBeUndefined();
		expect(kind("sed -n s/a/b/ file.txt")).toBe("readonly");
	});
});

describe("sed target criticality boundary", () => {
	it("does not apply the critical check to sed targets", () => {
		expect(kind("sed s/a/b/ .")).toBe("readonly");
		expect(kind("sed -i s/a/b/ .")).toBe("edit");
	});
});

describe("sed dash operand and double-dash precision", () => {
	it("keeps a dash as a sed operand", () => {
		expect(kind("sed -i s/a/b/ -")).toBe("edit");
		expect(kind("sed s/a/b/ -")).toBe("readonly");
	});

	it("does not parse inplace flags after the double dash", () => {
		expect(kind("sed -- s/a/b/ -i")).toBe("readonly");
		expect(kind("sed -i -- s/a/b/ -z")).toBe("edit");
	});
});
