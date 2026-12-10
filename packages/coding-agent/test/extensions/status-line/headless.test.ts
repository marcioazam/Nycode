// Headless sessions (ctx.hasUI === false, e.g. print/json mode and subagents) must not run the statusLine command,
// arm the refresh interval timer, or watch settings files.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import { setManagedSettingsPath } from "../../../src/extensions/_shared/settings/managed-settings.ts";
import statusLine from "../../../src/extensions/status-line/index.ts";
import { statusPendente } from "../../../src/extensions/status-line/rows.ts";

const { watchSettingsFilesSpy } = vi.hoisted(() => ({
	watchSettingsFilesSpy: vi.fn((_files: string[], _reload: () => void) => () => {}),
}));

vi.mock("../../../src/extensions/_shared/settings/settings-watch.ts", () => ({
	watchSettingsFiles: watchSettingsFilesSpy,
}));

type Handler = (event: unknown, ctx: unknown) => void;

let tmp: string;
let home: string;
let cwd: string;
const savedHome = process.env.HOME;
const savedAgentDir = process.env.NYCODE_CODING_AGENT_DIR;

function markerCommand(marker: string): string {
	const script = "require('fs').writeFileSync(process.argv[1],'x')";
	return `${JSON.stringify(process.execPath)} -e ${JSON.stringify(script)} ${JSON.stringify(marker)}`;
}

beforeEach(() => {
	tmp = mkdtempSync(join(tmpdir(), "nycode-statusline-headless-"));
	home = join(tmp, "home");
	cwd = join(tmp, "cwd");
	mkdirSync(join(home, ".claude"), { recursive: true });
	mkdirSync(cwd, { recursive: true });
	process.env.HOME = home;
	process.env.NYCODE_CODING_AGENT_DIR = join(home, ".nycode", "agent");
	setManagedSettingsPath(join(tmp, "managed-absent.json"));
	watchSettingsFilesSpy.mockClear();
});

afterEach(() => {
	vi.useRealTimers();
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
	if (savedAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
	else process.env.NYCODE_CODING_AGENT_DIR = savedAgentDir;
	setManagedSettingsPath(undefined);
	rmSync(tmp, { recursive: true, force: true });
});

function makeCtx(hasUI: boolean) {
	return {
		cwd,
		model: { id: "claude-opus-5-5", name: "Claude Opus 5.5", provider: "anthropic" },
		thinkingLevel: "medium",
		ui: {
			theme: { fg: (_c: string, s: string) => s, bold: (s: string) => s },
			setStatus() {},
			setWidget() {},
			notify() {},
		},
		sessionManager: {
			getSessionId: () => "s1",
			getSessionFile: () => undefined,
			getSessionName: () => undefined,
			getBranch: () => [],
		},
		getContextUsage: () => ({ tokens: 0, contextWindow: 200_000, percent: 0 }),
		isProjectTrusted: () => false,
		hasUI,
	};
}

function boot(ownStatusLine: unknown, hasUI: boolean) {
	const handlers = new Map<string, Handler[]>();
	const nycode = {
		on(name: string, fn: Handler) {
			const list = handlers.get(name) ?? [];
			list.push(fn);
			handlers.set(name, list);
		},
		events: { on() {}, emit() {} },
		getSettings: () => ({ statusLine: ownStatusLine }),
		getThinkingLevel: () => "medium",
	} as unknown as ExtensionAPI;
	statusLine(nycode);
	let currentCtx = makeCtx(hasUI);
	const emitSessionStart = (nextHasUI: boolean) => {
		currentCtx = makeCtx(nextHasUI);
		return Promise.all((handlers.get("session_start") ?? []).map((fn) => fn({}, currentCtx)));
	};
	const started = emitSessionStart(hasUI);
	return {
		started,
		restart: (nextHasUI: boolean) => emitSessionStart(nextHasUI),
		emitTurnEnd: () => {
			for (const fn of handlers.get("turn_end") ?? []) fn({}, currentCtx);
		},
		shutdown: () => {
			for (const fn of handlers.get("session_shutdown") ?? []) fn({}, currentCtx);
		},
	};
}

describe("statusLine headless guard (hasUI === false)", () => {
	it("does not run the statusLine command or mark status pending when hasUI is false", async () => {
		const marker = join(tmp, "marker-headless");
		const session = boot({ command: markerCommand(marker), refreshInterval: 1 }, false);
		try {
			await session.started;
			await new Promise((resolve) => setTimeout(resolve, 300));
			expect(existsSync(marker)).toBe(false);
			expect(statusPendente()).toBe(false);
		} finally {
			session.shutdown();
		}
	});

	it("arms no timers when hasUI is false", async () => {
		const marker = join(tmp, "marker-timers");
		vi.useFakeTimers();
		const session = boot({ command: markerCommand(marker), refreshInterval: 1 }, false);
		try {
			await session.started;
			expect(vi.getTimerCount()).toBe(0);
		} finally {
			session.shutdown();
			vi.useRealTimers();
		}
	});

	it("does not watch settings files when hasUI is false, and watches them once when hasUI is true", async () => {
		const headless = boot({ command: "true", refreshInterval: 1 }, false);
		try {
			await headless.started;
			expect(watchSettingsFilesSpy).not.toHaveBeenCalled();
		} finally {
			headless.shutdown();
		}

		const interactive = boot({ command: "true" }, true);
		try {
			await interactive.started;
			expect(watchSettingsFilesSpy).toHaveBeenCalledTimes(1);
		} finally {
			interactive.shutdown();
		}
	});

	it("runs the statusLine command and creates the marker when hasUI is true", async () => {
		const marker = join(tmp, "marker-ui");
		const session = boot({ command: markerCommand(marker), refreshInterval: 1 }, true);
		try {
			await session.started;
			await vi.waitFor(() => expect(existsSync(marker)).toBe(true), { timeout: 5_000 });
			await vi.waitFor(() => expect(statusPendente()).toBe(false), { timeout: 5_000 });
		} finally {
			session.shutdown();
		}
	});

	it("disposes settings watch and clears config on UI -> headless session_start transition", async () => {
		const disposeWatcher = vi.fn();
		watchSettingsFilesSpy.mockImplementationOnce(() => disposeWatcher);
		const marker = join(tmp, "marker-ui-to-headless");
		const session = boot({ command: markerCommand(marker) }, true);
		try {
			await session.started;
			await vi.waitFor(() => expect(existsSync(marker)).toBe(true), { timeout: 5_000 });
			await vi.waitFor(() => expect(statusPendente()).toBe(false), { timeout: 5_000 });

			vi.useFakeTimers();
			await session.restart(false);
			expect(disposeWatcher).toHaveBeenCalledTimes(1);

			session.emitTurnEnd();
			expect(vi.getTimerCount()).toBe(0);
		} finally {
			session.shutdown();
			vi.useRealTimers();
		}
	});

	it("installs settings watch and runs command on headless -> UI session_start transition", async () => {
		const marker = join(tmp, "marker-headless-to-ui");
		const session = boot({ command: markerCommand(marker) }, false);
		try {
			await session.started;
			expect(watchSettingsFilesSpy).not.toHaveBeenCalled();

			await session.restart(true);
			expect(watchSettingsFilesSpy).toHaveBeenCalledTimes(1);
			await vi.waitFor(() => expect(existsSync(marker)).toBe(true), { timeout: 5_000 });
			await vi.waitFor(() => expect(statusPendente()).toBe(false), { timeout: 5_000 });
		} finally {
			session.shutdown();
		}
	});
});
