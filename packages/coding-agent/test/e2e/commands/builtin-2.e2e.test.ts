// Builtin TUI commands, part 2: /copy, /clone, /fork, /import, /changelog and /bug, plus the claude-compat aliases that
// land on them (/copy N, /branch, /release-notes). /copy writes through OSC 52 into tmux's paste buffer, never the
// real clipboard.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, test } from "vitest";
import { CLI, waitFor } from "../support/cli.ts";
import { lastUserText, reply, userTexts } from "../support/fake-llm.ts";
import type { Tui } from "../support/tmux.ts";
import { command, exited, idle, settled, squash, submit, useUiRig } from "../tui-ui/helpers.ts";

const rig = useUiRig();

/** One answered prompt, so the session exists on disk (clone, fork and /bug need it). */
async function firstTurn(tui: Tui, prompt = "first prompt", answer = "ANSWER-1"): Promise<void> {
	rig.llm.script(reply(answer));
	await submit(tui, prompt);
	await tui.waitFor(`${answer} settled`, (s) => s.includes(answer) && idle(s));
}

/** Session files (the main `.jsonl` of each session) under the sandbox's agent dir. */
function sessionFiles(): string[] {
	const root = join(rig.box.agentDir, "sessions");
	if (!existsSync(root)) return [];
	return readdirSync(root).flatMap((dir) =>
		readdirSync(join(root, dir))
			.filter((name) => name.endsWith(".jsonl"))
			.map((name) => join(root, dir, name)),
	);
}

/** A permission-kind dialog ignores confirm keys for 400 ms after it opens (typeahead guard); wait it out by clock. */
async function answerAfterGuard(tui: Tui, title: string, keys: string[]): Promise<void> {
	await tui.waitFor(`the "${title}" dialog`, (s) => s.includes(title));
	const readyAt = Date.now() + 600;
	await waitFor("the confirm guard to pass", () => Date.now() > readyAt);
	tui.keys(...keys);
}

describe("/copy", () => {
	test("K2-6 /copy puts the last answer in the clipboard and confirms; with no answer yet it errors and copies nothing", async () => {
		const tui = await rig.start();
		await command(tui, "/copy");
		await tui.waitFor("the error", (s) => s.includes("No agent messages to copy yet."));
		expect(tui.buffer()).toBeUndefined();

		await firstTurn(tui, "first prompt", "ANSWER-ONE");
		await command(tui, "/copy");
		await tui.waitFor("the confirmation", (s) => s.includes("Copied last agent message to clipboard"));
		expect(tui.buffer()).toBe("ANSWER-ONE");
	});

	test("K2-6 /copy N (claude-compat /copy-pick) copies the Nth most recent answer; an N out of range copies nothing", async () => {
		const tui = await rig.start();
		await firstTurn(tui, "one", "ANSWER-ONE");
		await firstTurn(tui, "two", "ANSWER-TWO");
		await command(tui, "/copy 2");
		await tui.waitFor("the count", (s) => s.includes("Copiado: 10 caracteres."));
		expect(tui.buffer()).toBe("ANSWER-ONE");
		await command(tui, "/copy 9");
		const screen = await tui.waitFor("the error", (s) => squash(s).includes('N inválido "9". Use 1 a 2'));
		expect(squash(screen)).toContain("Uso: /copy [N] | /copy text [N] | /copy blocks [N]");
		expect(tui.buffer()).toBe("ANSWER-ONE"); // unchanged
	});
});

describe("/clone and /branch", () => {
	test("K2-7 /clone before any message errors; after one it writes a second session file with the same conversation", async () => {
		const tui = await rig.start();
		await command(tui, "/clone");
		await tui.waitFor("the error", (s) => squash(s).includes("This session has not been saved yet."));
		expect(sessionFiles()).toHaveLength(0);

		await firstTurn(tui);
		expect(sessionFiles()).toHaveLength(1);
		await command(tui, "/clone");
		const screen = await tui.waitFor("the notice", (s) => s.includes("Cloned to new session"));
		expect(screen).toContain("first prompt"); // the transcript came along
		expect(sessionFiles()).toHaveLength(2);

		rig.llm.script(reply("ANSWER-IN-CLONE"));
		await submit(tui, "second prompt");
		await tui.waitFor("the clone's answer", (s) => s.includes("ANSWER-IN-CLONE"));
		expect(userTexts(rig.llm.turns()[1] as NonNullable<(typeof rig.llm.requests)[0]>)).toEqual([
			"first prompt",
			"second prompt",
		]);
	});

	test("K2-7 /branch is /clone, and /branch <name> clones and names the copy; a bad name is refused", async () => {
		const tui = await rig.start({ cols: 100 });
		await firstTurn(tui);
		await command(tui, `/branch ${"x".repeat(81)}`);
		await tui.waitFor("the refusal", (s) => squash(s).includes("Nome inválido (1-80 caracteres"));
		expect(sessionFiles()).toHaveLength(1);

		await command(tui, "/branch");
		await tui.waitFor("the clone", (s) => s.includes("Cloned to new session"));
		expect(sessionFiles()).toHaveLength(2);
		await command(tui, "/branch my-copy");
		await tui.waitFor("the named clone", (s) => /my-copy ─+╮/.test(s));
		expect(sessionFiles()).toHaveLength(3);
	});
});

describe("/fork", () => {
	test("K2-8 with no message it says so; with one it lists it, and picking it opens a new session with the prompt in the editor", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/fork");
		await tui.waitFor("the notice", (s) => s.includes("No messages to fork from"));

		await firstTurn(tui);
		await command(tui, "/fork");
		const picker = await tui.waitFor("the picker", (s) => s.includes("Fork from Message"));
		expect(picker).toContain("first prompt");
		expect(picker).toContain("Message 1 of 1");
		tui.keys("Enter");
		await answerAfterGuard(tui, "Restaurar os arquivos", ["Down", "Enter"]); // keep the files as they are
		const screen = await tui.waitFor("the fork notice", (s) => s.includes("Forked to new session"));
		expect(screen).toContain("❯ first prompt"); // the picked message is back in the editor
		expect(screen).not.toContain("ANSWER-1");
		// The fork starts before the picked message: resending it gives the model that prompt alone, no earlier answer.
		rig.llm.script(reply("ANSWER-IN-FORK"));
		tui.keys("Enter");
		await tui.waitFor("the fork's answer", (s) => s.includes("ANSWER-IN-FORK"));
		const request = rig.llm.turns()[1] as NonNullable<(typeof rig.llm.requests)[0]>;
		expect(userTexts(request)).toEqual(["first prompt"]);
		expect(sessionFiles()).toHaveLength(2);
	});

	test("K2-8 failure: Esc in the picker forks nothing", async () => {
		const tui = await rig.start({ rows: 40 });
		await firstTurn(tui);
		await command(tui, "/fork");
		await tui.waitFor("the picker", (s) => s.includes("Fork from Message"));
		tui.keys("Escape");
		const closed = await tui.waitFor("the picker closed", settled);
		expect(closed).not.toContain("Forked to new session");
		expect(sessionFiles()).toHaveLength(1);
	});
});

describe("/import", () => {
	test("K2-9 /import <file> replaces the session with a saved one: the history reaches the model on the next prompt", async () => {
		const tui = await rig.start({ rows: 40 });
		await firstTurn(tui);
		const saved = join(rig.box.work, "saved.jsonl");
		copyFileSync(sessionFiles()[0] as string, saved);
		await command(tui, "/new");
		await tui.waitFor("the new session", (s) => s.includes("New session started"));

		await command(tui, "/import saved.jsonl");
		const dialog = await tui.waitFor("the confirmation", (s) =>
			s.includes("Replace current session with saved.jsonl?"),
		);
		expect(dialog).toContain("→ Yes");
		await answerAfterGuard(tui, "Import session", ["Enter"]);
		await tui.waitFor("the notice", (s) => s.includes("Session imported from: saved.jsonl"));

		rig.llm.script(reply("ANSWER-AFTER-IMPORT"));
		await submit(tui, "after import");
		await tui.waitFor("the answer", (s) => s.includes("ANSWER-AFTER-IMPORT"));
		const request = rig.llm.turns()[1] as NonNullable<(typeof rig.llm.requests)[0]>;
		expect(userTexts(request)).toEqual(["first prompt", "after import"]);
		expect(lastUserText(request)).toBe("after import");
	});

	test("K2-9 failure: no path prints the usage; answering No cancels; a missing file reports it and the session lives on", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/import");
		await tui.waitFor("the usage", (s) => s.includes("Usage: /import <path.jsonl>"));

		writeFileSync(join(rig.box.work, "x.jsonl"), "{}\n");
		await command(tui, "/import x.jsonl");
		await answerAfterGuard(tui, "Import session", ["Down", "Enter"]);
		await tui.waitFor("the cancel notice", (s) => s.includes("Import cancelled"));

		await command(tui, "/import /nonexistent.jsonl");
		await answerAfterGuard(tui, "Import session", ["Enter"]);
		await tui.waitFor("the error", (s) => s.includes("Failed to import session: File not found: /nonexistent.jsonl"));
		await firstTurn(tui); // still usable
	});

	test("K2-9 failure: a file that is not a Nycode session is a fatal import error: the crash notice shows and the app exits 1", async () => {
		const tui = await rig.start({ rows: 40 });
		writeFileSync(join(rig.box.work, "junk.jsonl"), "this is not json\n");
		await command(tui, "/import junk.jsonl");
		await answerAfterGuard(tui, "Import session", ["Enter"]);
		const screen = await tui.waitFor("the fatal notice", (s) =>
			squash(s).includes("Failed to import session: Session file is not a valid nycode session"),
		);
		expect(squash(screen)).toContain("To report this crash: run `nycode -r`");
		const status = await waitFor("the exit", () => exited(tui));
		expect(status.code).toBe(1);
		expect(rig.llm.requests).toHaveLength(0);
	});
});

describe("/changelog", () => {
	/** A package dir that links the real one except CHANGELOG.md, which the test writes (NYCODE_PACKAGE_DIR). */
	function packageWith(changelog: string | undefined): string {
		const real = dirname(dirname(dirname(CLI)));
		const pkg = join(rig.box.root, "pkg");
		mkdirSync(pkg);
		for (const entry of readdirSync(real))
			if (entry !== "CHANGELOG.md") symlinkSync(join(real, entry), join(pkg, entry));
		if (changelog !== undefined) writeFileSync(join(pkg, "CHANGELOG.md"), changelog);
		return pkg;
	}
	const LOG =
		"# Changelog\n\n## [Unreleased]\n\n- HIDDEN-UNRELEASED\n\n## [9.9.9] - 2026-01-01\n\n- NEWEST-ENTRY\n\n## [9.9.8] - 2026-01-01\n\n- OLDER-ENTRY\n";

	test("K2-10 /changelog prints every released entry under 'What's New', oldest first, without the Unreleased section; /release-notes is the same", async () => {
		const tui = await rig.start({ rows: 40, env: { NYCODE_PACKAGE_DIR: packageWith(LOG) } });
		await command(tui, "/changelog");
		const screen = await tui.waitFor("the entries", (s) => s.includes("NEWEST-ENTRY"));
		expect(screen).toContain("What's New");
		expect(screen).toContain("[9.9.8] - 2026-01-01");
		expect(screen.indexOf("OLDER-ENTRY")).toBeLessThan(screen.indexOf("NEWEST-ENTRY"));
		expect(screen).not.toContain("HIDDEN-UNRELEASED");

		await command(tui, "/release-notes");
		await tui.waitFor("the alias notice", (s) => squash(s).includes("/release-notes → /changelog"));
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("K2-10 failure: without a changelog file it says 'No changelog entries found.'", async () => {
		const tui = await rig.start({ rows: 40, env: { NYCODE_PACKAGE_DIR: packageWith(undefined) } });
		await command(tui, "/changelog");
		const screen = await tui.waitFor("the message", (s) => s.includes("No changelog entries found."));
		expect(screen).toContain("What's New");
	});
});

describe("/bug", () => {
	const zips = (): string[] => readdirSync(rig.box.work).filter((name) => name.endsWith(".zip"));
	const zipText = (zip: string, file: string): string =>
		execFileSync("unzip", ["-p", join(rig.box.work, zip), file], { encoding: "utf8", env: rig.box.env() });

	test("K2-11 /bug <hint> walks consent, transcript and delivery, then exports a zip holding the report, diagnostics and transcript", async () => {
		const tui = await rig.start({ rows: 40 });
		await firstTurn(tui);
		await command(tui, "/bug it crashed");
		const hint = await tui.waitFor("the description dialog", (s) => s.includes("Report a bug"));
		expect(squash(hint)).toContain("is not shared publicly");
		expect(hint).toContain("it crashed"); // the hint prefills the editor
		tui.keys("Enter");
		const consent = await tui.waitFor("the transcript question", (s) =>
			s.includes("Include the session transcript?"),
		);
		expect(consent).toContain("→ Yes, include the transcript");
		tui.keys("Enter");
		const delivery = await tui.waitFor("the delivery step", (s) => s.includes("Description: it crashed"));
		expect(squash(delivery)).toContain("Transcript: included");
		expect(squash(delivery)).toContain("upload needs NYCODE_RADIUS_GATEWAY");
		expect(delivery).not.toContain("Upload Report"); // offline: only the export is offered
		tui.keys("Enter"); // Export as Zip
		const done = await tui.waitFor("the export notice", (s) => squash(s).includes("Bug report exported to:"));
		expect(squash(done)).toContain("Report ID:");

		expect(zips()).toHaveLength(1);
		const listing = execFileSync("unzip", ["-Z1", join(rig.box.work, zips()[0] as string)], { encoding: "utf8" });
		expect(listing.split("\n").filter(Boolean).sort()).toEqual(["diagnostics.json", "report.json", "session.jsonl"]);
		const zip = zips()[0] as string;
		expect(JSON.parse(zipText(zip, "report.json")).hint).toBe("it crashed");
		expect(zipText(zip, "session.jsonl")).toContain("first prompt");
	});

	test("K2-11 answering No to the transcript leaves session.jsonl out of the zip", async () => {
		const tui = await rig.start({ rows: 40 });
		await firstTurn(tui);
		await command(tui, "/bug");
		await tui.waitFor("the description dialog", (s) => s.includes("Report a bug"));
		tui.keys("Enter");
		await tui.waitFor("the transcript question", (s) => s.includes("Include the session transcript?"));
		tui.keys("Down", "Enter");
		await tui.waitFor("the summary question", (s) => s.includes("Attach a summary written by"));
		tui.keys("Down", "Enter"); // no summary: no model call
		const delivery = await tui.waitFor("the delivery step", (s) => s.includes("Description: none"));
		expect(squash(delivery)).toContain("Transcript: not included");
		tui.keys("Enter");
		await tui.waitFor("the export notice", (s) => squash(s).includes("Bug report exported to:"));
		const listing = execFileSync("unzip", ["-Z1", join(rig.box.work, zips()[0] as string)], { encoding: "utf8" });
		expect(listing.split("\n").filter(Boolean).sort()).toEqual(["diagnostics.json", "report.json"]);
		expect(rig.llm.turns()).toHaveLength(1);
	});

	test("K2-11 failure: Esc in the description dialog cancels the report and writes nothing", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/bug");
		await tui.waitFor("the description dialog", (s) => s.includes("Report a bug"));
		tui.keys("Escape");
		await tui.waitFor("the cancel notice", (s) => s.includes("Bug report cancelled"));
		expect(zips()).toHaveLength(0);
	});
});
