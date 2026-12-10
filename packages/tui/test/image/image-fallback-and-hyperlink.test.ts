// Text fallback for images and OSC 8 hyperlink targets.
import assert from "node:assert";
import { homedir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { stripTerminalSequences } from "../../src/ansi-text/ansi-text.ts";
import { Image } from "../../src/image/image.ts";
import {
	hyperlink,
	imageFallback,
	isSafeHyperlinkTarget,
	renderImage,
	resetCapabilitiesCache,
	setCapabilities,
} from "../../src/image/terminal-image.ts";

describe("imageFallback", () => {
	it("shortens home-prefixed absolute paths without hyperlinks", () => {
		setCapabilities({ images: null, trueColor: false, hyperlinks: false });
		try {
			const abs = join(homedir(), ".nycode", "agent", "shot.png");
			const result = imageFallback("image/png", { widthPx: 1280, heightPx: 720 }, abs);
			assert.strictEqual(result, "[Image: ~/.nycode/agent/shot.png [image/png] 1280x720]");
		} finally {
			resetCapabilitiesCache();
		}
	});

	it("wraps shortened absolute paths in OSC 8 file links when hyperlinks are enabled", () => {
		setCapabilities({ images: null, trueColor: false, hyperlinks: true });
		try {
			const abs = join(homedir(), ".nycode", "agent", "shot.png");
			const result = imageFallback("image/png", { widthPx: 10, heightPx: 10 }, abs);
			assert.ok(result.includes("\x1b]8;;file://"), "expected OSC 8 file link");
			assert.ok(
				result.includes(abs.replaceAll("\\", "/")) || result.includes(abs),
				"file URL should target absolute path",
			);
			// Visible text must use ~/... not the expanded home path.
			const visible = result.replace(/\x1b\]8;;.*?\x1b\\/g, "");
			assert.strictEqual(visible, "[Image: ~/.nycode/agent/shot.png [image/png] 10x10]");
		} finally {
			resetCapabilitiesCache();
		}
	});

	it("leaves bare basenames unchanged and does not hyperlink them", () => {
		setCapabilities({ images: null, trueColor: false, hyperlinks: true });
		try {
			const result = imageFallback("image/png", { widthPx: 1, heightPx: 1 }, "clankolas.png");
			assert.strictEqual(result, "[Image: clankolas.png [image/png] 1x1]");
			assert.ok(!result.includes("\x1b]8;"), "basename must not be hyperlinked");
		} finally {
			resetCapabilitiesCache();
		}
	});

	it("omits filename segment when not provided", () => {
		setCapabilities({ images: null, trueColor: false, hyperlinks: false });
		try {
			assert.strictEqual(imageFallback("image/png", { widthPx: 8, heightPx: 6 }), "[Image: [image/png] 8x6]");
		} finally {
			resetCapabilitiesCache();
		}
	});

	it("strips terminal sequences and control characters from mimeType and filename", () => {
		setCapabilities({ images: null, trueColor: false, hyperlinks: false });
		try {
			const result = imageFallback("image/png\x1b]2;X\x07", undefined, "a\x1b]2;Y\x07.png");
			assert.ok(!result.includes("\x1b") && !result.includes("\x07"), result);
			assert.strictEqual(result, "[Image: a.png [image/png]]");
			const withControls = imageFallback("image/png\n", undefined, "a\r\nb.png");
			assert.strictEqual(withControls, "[Image: a b.png [image/png ]]");
		} finally {
			resetCapabilitiesCache();
		}
	});

	it("sanitizes visible text while percent-encoding control bytes in file hyperlinks", () => {
		setCapabilities({ images: null, trueColor: false, hyperlinks: true });
		try {
			const result = imageFallback("image/png", undefined, "/tmp/a\x1b]2;Y\x07.png");
			assert.ok(!result.includes("\x1b]2;") && !result.includes("\x07"), result);
			assert.ok(result.includes("\x1b]8;;file:///tmp/a%1B%5D2;Y%07.png\x1b\\"), result);
			assert.strictEqual(stripTerminalSequences(result), "[Image: /tmp/a.png [image/png]]");
		} finally {
			resetCapabilitiesCache();
		}
	});
});

describe("renderImage", () => {
	for (const protocol of ["kitty", "iterm2"] as const) {
		it(`rejects non-base64 payload and accepts valid base64 for ${protocol}`, () => {
			setCapabilities({ images: protocol, trueColor: false, hyperlinks: false });
			try {
				assert.strictEqual(renderImage("QUJD\x1b]2;PWNED\x07", { widthPx: 1, heightPx: 1 }), null);
				assert.strictEqual(renderImage("QUJD\nAAAA", { widthPx: 1, heightPx: 1 }), null);
				assert.strictEqual(renderImage("QU-D", { widthPx: 1, heightPx: 1 }), null);
				assert.strictEqual(renderImage("", { widthPx: 1, heightPx: 1 }), null);
				assert.strictEqual(renderImage("=", { widthPx: 1, heightPx: 1 }), null);
				assert.strictEqual(renderImage("QU=D", { widthPx: 1, heightPx: 1 }), null);
				assert.strictEqual(renderImage("QUJD===", { widthPx: 1, heightPx: 1 }), null);
				assert.ok(renderImage("QUJD", { widthPx: 1, heightPx: 1 }) !== null);
				assert.ok(renderImage("QUJD==", { widthPx: 1, heightPx: 1 }) !== null);
			} finally {
				resetCapabilitiesCache();
			}
		});
	}
});

describe("Image", () => {
	for (const protocol of ["kitty", "iterm2"] as const) {
		it(`falls back to sanitized text when ${protocol} image data contains escape sequences`, () => {
			setCapabilities({ images: protocol, trueColor: false, hyperlinks: false });
			try {
				const image = new Image("QUJD\x1b]2;PWNED\x07", "image/png", { fallbackColor: (value) => value });
				const lines = image.render(80);
				assert.strictEqual(lines.length, 1);
				const [line = ""] = lines;
				assert.match(line, /^\[Image: /);
				assert.ok(!line.includes("\x1b") && !line.includes("\x07"), line);
				assert.ok(!line.includes("\x1b_G") && !line.includes("\x1b]1337"), line);
			} finally {
				resetCapabilitiesCache();
			}
		});
	}
});

describe("hyperlink", () => {
	it("wraps text in OSC 8 open and close sequences", () => {
		const result = hyperlink("click me", "https://example.com");
		assert.strictEqual(result, "\x1b]8;;https://example.com\x1b\\click me\x1b]8;;\x1b\\");
	});

	it("preserves ANSI styling inside the hyperlink", () => {
		const styled = "\x1b[4m\x1b[34mclick me\x1b[0m";
		const result = hyperlink(styled, "https://example.com");
		assert.ok(result.startsWith("\x1b]8;;https://example.com\x1b\\"));
		assert.ok(result.includes(styled));
		assert.ok(result.endsWith("\x1b]8;;\x1b\\"));
	});

	it("works with empty text", () => {
		const result = hyperlink("", "https://example.com");
		assert.strictEqual(result, "\x1b]8;;https://example.com\x1b\\\x1b]8;;\x1b\\");
	});

	it("works with file:// URIs", () => {
		const result = hyperlink("README.md", "file:///home/user/README.md");
		assert.ok(result.includes("file:///home/user/README.md"));
		assert.ok(result.includes("README.md"));
	});

	// U09F-002: hosts pass a clicked target to xdg-open, open or rundll32 FileProtocolHandler, which read a
	// scheme-less target as an option or as a local file relative to their own directory.
	it("refuses targets without an allowed scheme", () => {
		for (const target of [
			"-x",
			"--help",
			"docs/readme.md",
			"/usr/bin/xterm",
			"\\\\host\\share\\run.exe",
			"C:\\run.exe",
		]) {
			assert.strictEqual(isSafeHyperlinkTarget(target), false, target);
			assert.strictEqual(hyperlink("x", target), "x", target);
		}
		for (const target of ["https://a.example", "HTTP://a.example", "file:///tmp/a.txt", "mailto:a@example.com"]) {
			assert.strictEqual(isSafeHyperlinkTarget(target), true, target);
		}
	});
});
