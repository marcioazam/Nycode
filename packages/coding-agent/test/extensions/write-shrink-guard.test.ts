import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionContext } from "../../src/core/extensions/types.ts";
import contentGuardsExtension, {
	evaluateShrinkGuard,
	isCuratedFilePath,
} from "../../src/extensions/content-guards/index.ts";

let tmpRoot: string;
let projectDir: string;
let plansDir: string;
let savedPlansDir: string | undefined;

const makeLines = (n: number): string => `${Array.from({ length: n }, (_, i) => `Line ${i + 1}`).join("\n")}\n`;

beforeAll(() => {
	tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "shrink-guard-"));
	projectDir = path.join(tmpRoot, "repo");
	plansDir = path.join(tmpRoot, "plans");
	fs.mkdirSync(path.join(projectDir, "docs"), { recursive: true });
	fs.mkdirSync(path.join(projectDir, "src"), { recursive: true });
	fs.mkdirSync(plansDir, { recursive: true });
	savedPlansDir = process.env.NYCODE_PLANS_DIR;
	process.env.NYCODE_PLANS_DIR = plansDir;
});

afterEach(() => {
	process.env.NYCODE_PLANS_DIR = plansDir;
});

afterAll(() => {
	if (savedPlansDir === undefined) delete process.env.NYCODE_PLANS_DIR;
	else process.env.NYCODE_PLANS_DIR = savedPlansDir;
	fs.rmSync(tmpRoot, { recursive: true, force: true });
});

describe("extensions/content-guards — write shrink guard pure evaluation", () => {
	it("identifies curated files (docs/**, plans, AGENTS/CLAUDE/MEMORY/STANDING/ROADMAP/STATE) and ignores normal code", () => {
		expect(isCuratedFilePath("docs/ADR.md", projectDir)).toBe(true);
		expect(isCuratedFilePath("docs/nested/design.md", projectDir)).toBe(true);
		expect(isCuratedFilePath(path.join(plansDir, "active-plan.md"), projectDir)).toBe(true);
		for (const name of ["AGENTS.md", "CLAUDE.md", "MEMORY.md", "STANDING.md", "ROADMAP.md", "STATE.md"]) {
			expect(isCuratedFilePath(name, projectDir)).toBe(true);
		}
		expect(isCuratedFilePath("src/app.ts", projectDir)).toBe(false);
	});

	it("blocks >60% shrink on an existing curated file with >= 40 lines", () => {
		const adr = path.join(projectDir, "docs", "ADR.md");
		fs.writeFileSync(adr, makeLines(100));

		const blocked = evaluateShrinkGuard("docs/ADR.md", makeLines(30), projectDir);
		expect(blocked.kind).toBe("block_shrink");
		if (blocked.kind === "block_shrink") {
			expect(blocked.existingLines).toBe(100);
			expect(blocked.newLines).toBe(30);
			expect(blocked.ratio).toBeCloseTo(0.3, 5);
		}

		// 50% shrink (ratio 0.50 >= 0.40) is allowed.
		expect(evaluateShrinkGuard("docs/ADR.md", makeLines(50), projectDir)).toEqual({ kind: "allow" });
	});

	it("allows new files, curated files under 40 lines, and non-curated files", () => {
		expect(evaluateShrinkGuard("docs/NEW.md", makeLines(5), projectDir)).toEqual({ kind: "allow" });

		const smallDoc = path.join(projectDir, "docs", "SMALL.md");
		fs.writeFileSync(smallDoc, makeLines(39));
		expect(evaluateShrinkGuard("docs/SMALL.md", makeLines(5), projectDir)).toEqual({ kind: "allow" });

		const srcFile = path.join(projectDir, "src", "big.ts");
		fs.writeFileSync(srcFile, makeLines(200));
		expect(evaluateShrinkGuard("src/big.ts", makeLines(10), projectDir)).toEqual({ kind: "allow" });
	});
});

describe("extensions/content-guards — tool_call hook TUI confirm vs headless fail-closed", () => {
	function setupHook() {
		const handlers = new Map<string, (...args: unknown[]) => unknown>();
		const api = {
			on(event: string, fn: (...args: unknown[]) => unknown) {
				handlers.set(event, fn);
			},
		} as unknown as ExtensionAPI;
		contentGuardsExtension(api);
		return handlers.get("tool_call")!;
	}

	it("fails closed in headless mode and prompts with ctx.ui.confirm in TUI mode", async () => {
		const roadmap = path.join(projectDir, "ROADMAP.md");
		fs.writeFileSync(roadmap, makeLines(100));
		const onToolCall = setupHook();

		const event = {
			type: "tool_call",
			toolCallId: "w1",
			toolName: "write",
			input: { path: "ROADMAP.md", content: makeLines(20) },
		};

		// Headless -> fail-closed block.
		const headlessCtx = { cwd: projectDir, hasUI: false, ui: {} } as unknown as ExtensionContext;
		const headlessRes = (await onToolCall(event, headlessCtx)) as { block?: boolean; reason?: string } | undefined;
		expect(headlessRes?.block).toBe(true);
		expect(headlessRes?.reason).toContain("100 to 20");

		// TUI declined -> block.
		const declineConfirm = vi.fn(async () => false);
		const tuiDeclineCtx = {
			cwd: projectDir,
			hasUI: true,
			ui: { confirm: declineConfirm },
		} as unknown as ExtensionContext;
		const declined = (await onToolCall(event, tuiDeclineCtx)) as { block?: boolean } | undefined;
		expect(declineConfirm).toHaveBeenCalledTimes(1);
		expect(declined?.block).toBe(true);

		// TUI confirmed -> allow.
		const acceptConfirm = vi.fn(async () => true);
		const tuiAcceptCtx = {
			cwd: projectDir,
			hasUI: true,
			ui: { confirm: acceptConfirm },
		} as unknown as ExtensionContext;
		const accepted = await onToolCall(event, tuiAcceptCtx);
		expect(acceptConfirm).toHaveBeenCalledTimes(1);
		expect(accepted).toBeUndefined();
	});
});
