// L16-01: a status script that prints many rows fills the screen under the editor; the widget shows at most 10 lines (Q7 revised: the calm `detalhe` panel draws up to 9).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import { setManagedSettingsPath } from "../../../src/extensions/_shared/settings/managed-settings.ts";
import statusLine from "../../../src/extensions/status-line/index.ts";
// @ts-expect-error the bundled renderer is plain .mjs without types
import { render } from "../../../resources/statusline/calm-statusline.mjs";
import { capStatusRows, MAX_STATUS_ROWS } from "../../../src/extensions/status-line/rows.ts";

type Handler = (event: unknown, ctx: unknown) => void;
type WidgetFactory = (
	tui: { requestRender(): void },
	theme: { fg: (c: string, s: string) => string; bold: (s: string) => string },
) => { render: (width: number) => string[] };

let tmp: string;
const savedHome = process.env.HOME;
const savedAgentDir = process.env.NYCODE_CODING_AGENT_DIR;

beforeEach(() => {
	tmp = mkdtempSync(join(tmpdir(), "nycode-statusline-cap-"));
	mkdirSync(join(tmp, "home", ".claude"), { recursive: true });
	process.env.HOME = join(tmp, "home");
	process.env.NYCODE_CODING_AGENT_DIR = join(tmp, "home", ".nycode", "agent");
	setManagedSettingsPath(join(tmp, "managed-absent.json"));
});

afterEach(() => {
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
	if (savedAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
	else process.env.NYCODE_CODING_AGENT_DIR = savedAgentDir;
	setManagedSettingsPath(undefined);
	rmSync(tmp, { recursive: true, force: true });
});

async function renderWidget(rowCount: number): Promise<string[]> {
	const script = join(tmp, "rows.sh");
	writeFileSync(script, `#!/bin/sh\nfor i in $(seq 1 ${rowCount}); do echo "row $i"; done\n`, { mode: 0o755 });
	const handlers = new Map<string, Handler[]>();
	let factory: WidgetFactory | undefined;
	const nycode = {
		on: (name: string, fn: Handler) => handlers.set(name, [...(handlers.get(name) ?? []), fn]),
		events: { on() {}, emit() {} },
		getSettings: () => ({ statusLine: { type: "command", command: script } }),
		getThinkingLevel: () => "medium",
	} as unknown as ExtensionAPI;
	statusLine(nycode);
	const ctx = {
		cwd: tmp,
		model: { id: "m", name: "M", provider: "p" },
		thinkingLevel: "medium",
		ui: {
			theme: { fg: (_c: string, s: string) => s, bold: (s: string) => s },
			setStatus() {},
			setWidget: (_key: string, f: WidgetFactory | undefined) => {
				factory = f;
			},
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
		hasUI: true,
	};
	try {
		await Promise.all((handlers.get("session_start") ?? []).map((fn) => fn({}, ctx)));
		await vi.waitFor(() => expect(factory).toBeDefined(), { timeout: 5_000 });
		const widget = factory?.({ requestRender() {} }, ctx.ui.theme);
		return (widget?.render(120) ?? []).map((line) => stripVTControlCharacters(line).trimEnd());
	} finally {
		for (const fn of handlers.get("session_shutdown") ?? []) fn({}, ctx);
	}
}

describe("capStatusRows", () => {
	it("keeps up to 10 rows as they are and cuts a longer list to 9 rows plus the marker", () => {
		expect(MAX_STATUS_ROWS).toBe(10);
		const ten = Array.from({ length: 10 }, (_, i) => String(i + 1));
		expect(capStatusRows(ten, "…")).toBe(ten);
		expect(capStatusRows([...ten, "11"], "…")).toEqual([...ten.slice(0, 9), "…"]);
		expect(capStatusRows([], "…")).toEqual([]);
	});

	it("passes the bundled calm `detalhe` output, every panel row present, uncut", () => {
		const hour = 3_600_000;
		const now = 1_800_000_000_000;
		const payload = {
			model: { id: "m", display_name: "M" },
			effort: { level: "medium" },
			cwd: "/w/p",
			workspace: { current_dir: "/w/p" },
			session_name: "status",
			cost: { total_cost_usd: 6, total_duration_ms: 2 * hour, total_lines_added: 142, total_lines_removed: 38 },
			context_window: {
				context_window_size: 1_000_000,
				used_percentage: 9,
				total_input_tokens: 90_000,
				current_usage: {
					input_tokens: 2000,
					output_tokens: 500,
					cache_read_input_tokens: 30_000,
					cache_creation_input_tokens: 100,
				},
			},
			rate_limits: {
				five_hour: { used_percentage: 8, resets_at: (now + 4 * hour) / 1000 },
				seven_day: { used_percentage: 22, resets_at: (now + 4 * 24 * hour) / 1000 },
			},
		};
		const lines: string[] = render(payload, {
			now,
			columns: 120,
			level: "detalhe",
			git: { branch: "main", dirty: true },
			reserve: 16_384,
		});
		const plain = lines.map((l) => stripVTControlCharacters(l));
		// The panel rows the brief names must all be there, so the test cannot pass on a thin payload.
		for (const label of ["Contexto", "Sessão 5h", "Semana", "Cache", "Tokens", "Alterações"]) {
			expect(
				plain.some((l) => l.startsWith(label)),
				label,
			).toBe(true);
		}
		expect(plain.some((l) => /^Sessão +status/.test(l))).toBe(true);
		expect(lines).toHaveLength(8);
		expect(capStatusRows(lines, "…")).toBe(lines);
	});
});

describe("status widget row cap", () => {
	it("shows every row of a 10-row script", async () => {
		const lines = await renderWidget(10);
		expect(lines.filter((l) => /^\s*row \d/.test(l))).toHaveLength(10);
		expect(lines.join("\n")).not.toContain("widget truncated");
	});

	it("shows 9 rows and the sibling widgets' truncation marker for a 12-row script", async () => {
		const lines = await renderWidget(12);
		expect(lines.filter((l) => /^\s*row \d/.test(l)).map((l) => l.trim())).toEqual(
			Array.from({ length: 9 }, (_, i) => `row ${i + 1}`),
		);
		expect(lines.at(-1)?.trim()).toBe("... (widget truncated)");
		expect(lines.join("\n")).not.toContain("row 12");
	});
});
