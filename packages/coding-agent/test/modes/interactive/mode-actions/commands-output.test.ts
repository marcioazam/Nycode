import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Container } from "@nycode/tui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENV_AGENT_DIR, getDebugLogPath } from "../../../../src/config.ts";
import type { InteractiveMode } from "../../../../src/modes/interactive/interactive-mode.ts";
import { commandMethods } from "../../../../src/modes/interactive/mode-actions/commands.ts";
import { initTheme } from "../../../../src/modes/interactive/theme/theme.ts";

describe("slash command output", () => {
	let agentDir: string;

	beforeEach(() => {
		agentDir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-commands-test-"));
		vi.stubEnv(ENV_AGENT_DIR, agentDir);
		initTheme("dark");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		fs.rmSync(agentDir, { recursive: true, force: true });
	});

	it("/debug leaves the log readable by its owner only, also when an older log had the default mode", () => {
		const logPath = getDebugLogPath();
		fs.writeFileSync(logPath, "old", { mode: 0o644 });
		const mode = {
			ui: { terminal: { columns: 80, rows: 24 }, render: () => ["line"], requestRender: vi.fn() },
			session: { messages: [] },
			chatContainer: new Container(),
		};

		commandMethods.handleDebugCommand.call(mode as unknown as InteractiveMode);

		// Red without the chmod: an existing file keeps 0o644 (writeFileSync applies `mode` to new files only).
		if (process.platform !== "win32") expect(fs.statSync(logPath).mode & 0o777).toBe(0o600);
		expect(fs.readFileSync(logPath, "utf8")).toContain("Total lines: 1");
	});

	it("redacts secrets in the /debug dump", () => {
		const bearer = `Bearer ${"a".repeat(20)}`;
		const apiKey = `sk-${"b".repeat(24)}`;
		const mode = {
			ui: { terminal: { columns: 80, rows: 24 }, render: () => [`auth ${bearer}`], requestRender: vi.fn() },
			session: { messages: [{ role: "user", content: `my key is ${apiKey}` }] },
			chatContainer: new Container(),
		};

		commandMethods.handleDebugCommand.call(mode as unknown as InteractiveMode);

		// Red without the redaction: the screen line and the message reach the file as they are.
		const dump = fs.readFileSync(getDebugLogPath(), "utf8");
		expect(dump).not.toContain("a".repeat(20));
		expect(dump).not.toContain(apiKey);
		expect(dump).toContain("auth Bearer <redacted>");
		expect(dump).toContain("my key is <redacted>");
	});

	// Review finding of the 2026-12-10 observability change.
	it("/debug redacts secret-named JSON fields and lines whose highlighting splits a key from its value", () => {
		const secret = ["hunter2", "secret", "value"].join("-");
		const plainLine = "\u001b[1mplain line\u001b[22m";
		const mode = {
			ui: {
				terminal: { columns: 80, rows: 24 },
				// A highlighted `password: "…"`: escape codes between the key, the colon and the value.
				render: () => [`\u001b[33mpassword\u001b[39m: \u001b[32m"${secret}"\u001b[39m`, plainLine],
				requestRender: vi.fn(),
			},
			session: {
				messages: [
					{ role: "assistant", content: [{ type: "toolCall", name: "connect", arguments: { password: secret } }] },
					{ role: "toolResult", content: [{ type: "text", text: `{"api_key": "${secret}"}` }] },
				],
			},
			chatContainer: new Container(),
		};

		commandMethods.handleDebugCommand.call(mode as unknown as InteractiveMode);

		// Red with the text redactor over the stringified message: JSON quoting and escape codes hide the `key: value` shape.
		const dump = fs.readFileSync(getDebugLogPath(), "utf8");
		expect(dump).not.toContain(secret);
		// A line without a secret keeps its escape codes: they are what /debug is for.
		expect(dump).toContain(JSON.stringify(plainLine));
	});

	it("/name shows a session name from the session file without its terminal escape sequences", () => {
		const mode = {
			ui: { requestRender: vi.fn() },
			sessionManager: { getSessionName: () => "plan\u001b]52;c;ZXZpbA==\u0007B" },
			chatContainer: new Container(),
			showWarning: vi.fn(),
		};

		commandMethods.handleNameCommand.call(mode as unknown as InteractiveMode, "/name");

		// Red without the sanitizer: the OSC 52 clipboard write reaches the rendered row.
		const output = mode.chatContainer.render(80).join("\n");
		expect(output).not.toContain("]52");
		expect(output).toContain("Session name: planB");
	});

	it("/session shows the session file path without terminal escape sequences, keeping the path itself", () => {
		const mode = {
			ui: { requestRender: vi.fn() },
			session: {
				getSessionStats: () => ({
					sessionFile: "/home/u/.nycode/sessions/--proj\u001b]52;c;ZXZpbA==\u0007x--/s.jsonl",
					sessionId: "id-1",
					totalMessages: 0,
					userMessages: 0,
					assistantMessages: 0,
					toolCalls: 0,
					toolResults: 0,
					tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
					cost: 0,
				}),
				modelRuntime: undefined,
				cacheWarmingStatus: undefined,
				model: undefined,
			},
			sessionManager: { getSessionName: () => undefined, getEntries: () => [] },
			settingsManager: { getCacheWarmingMode: () => "off" },
			chatContainer: new Container(),
		};

		commandMethods.handleSessionCommand.call(mode as unknown as InteractiveMode);

		// Red without the sanitizer: the OSC 52 clipboard write reaches the rendered row.
		const output = mode.chatContainer.render(200).join("\n");
		expect(output).not.toContain("]52");
		expect(output).toContain("/home/u/.nycode/sessions/--proj");
		expect(output).toContain("x--/s.jsonl");
	});
});
