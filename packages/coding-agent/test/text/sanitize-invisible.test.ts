import { describe, expect, it } from "vitest";
import {
	escapeSystemReminderTags,
	stripHiddenHtmlComments,
	stripInvisibleChars,
} from "../../src/text/sanitize-invisible.ts";

describe("sanitize-invisible", () => {
	it("strips invisible Unicode tags, zero-width chars, and bidi controls while keeping normal UTF-8", () => {
		expect(stripInvisibleChars("src/été\u200B\u202E\u{E0041} 日本.ts")).toBe("src/été 日本.ts");
	});

	it("neutralizes system-reminder tags even when split with invisible characters", () => {
		expect(escapeSystemReminderTags("<sys\u200Btem-reminder>inject</system-reminder>")).toBe(
			"&lt;system-reminder&gt;inject&lt;/system-reminder&gt;",
		);
	});

	it("strips hidden HTML comments outside code blocks and inline code spans", () => {
		const md = [
			"visible <!-- hidden prompt injection --> text",
			"inline `<!-- keep inline -->` and ``<!-- keep double -->``",
			"<!-- multi-line",
			"hidden block -->after",
			"```html",
			"<!-- keep inside backtick fence -->",
			"```",
			"~~~html",
			"<!-- keep inside tilde fence -->",
			"~~~",
		].join("\n");

		expect(stripHiddenHtmlComments(md)).toBe(
			[
				"visible  text",
				"inline `<!-- keep inline -->` and ``<!-- keep double -->``",
				"",
				"after",
				"```html",
				"<!-- keep inside backtick fence -->",
				"```",
				"~~~html",
				"<!-- keep inside tilde fence -->",
				"~~~",
			].join("\n"),
		);
	});
});
