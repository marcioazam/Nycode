import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { exportFromFile, exportSessionToHtml } from "../../../src/core/export-html/index.ts";
import { exportSessionToJsonl } from "../../../src/core/session/session-export.ts";
import {
	CURRENT_SESSION_VERSION,
	type SessionHeader,
	SessionManager,
} from "../../../src/core/session/session-manager.ts";

describe("exportSessionToJsonl", () => {
	const roots: string[] = [];

	afterEach(() => {
		for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
	});

	// L3-04: the export holds the whole conversation; it and the directories made for it got the umask's mode.
	it.skipIf(process.platform === "win32")("writes a new export owner-only in owner-only new directories", () => {
		const root = mkdtempSync(join(tmpdir(), "session-export-"));
		roots.push(root);
		const output = join(root, "exports", "nested", "session.jsonl");

		const previousUmask = process.umask(0o022); // the modes below must not depend on the runner's umask
		try {
			const written = exportSessionToJsonl(SessionManager.inMemory(root), output);

			expect(written).toBe(output);
			expect(statSync(output).mode & 0o777).toBe(0o600);
			expect(statSync(join(root, "exports")).mode & 0o777).toBe(0o700);
			expect(statSync(join(root, "exports", "nested")).mode & 0o777).toBe(0o700);
		} finally {
			process.umask(previousUmask);
		}
	});
});

describe("HTML session export", () => {
	const roots: string[] = [];

	afterEach(() => {
		for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
	});

	// L3-04 (review): the HTML export holds the whole conversation; it was created with the umask's mode.
	it.skipIf(process.platform === "win32")(
		"writes new HTML exports owner-only, from a file and from a session",
		async () => {
			const root = mkdtempSync(join(tmpdir(), "session-html-export-"));
			roots.push(root);
			const header: SessionHeader = {
				type: "session",
				version: CURRENT_SESSION_VERSION,
				id: "html-export-mode",
				timestamp: new Date(0).toISOString(),
				cwd: root,
			};
			const sessionPath = join(root, "session.jsonl");
			writeFileSync(sessionPath, `${JSON.stringify(header)}\n`);
			const fromFile = join(root, "from-file.html");
			const fromSession = join(root, "from-session.html");
			const session = SessionManager.open(sessionPath, undefined, undefined, { readOnly: true });

			const previousUmask = process.umask(0o022); // the modes below must not depend on the runner's umask
			try {
				await exportFromFile(sessionPath, fromFile);
				// The /export command's path.
				await exportSessionToHtml(session, undefined, fromSession);

				expect(statSync(fromFile).mode & 0o777).toBe(0o600);
				expect(statSync(fromSession).mode & 0o777).toBe(0o600);
			} finally {
				process.umask(previousUmask);
			}
		},
	);
});
