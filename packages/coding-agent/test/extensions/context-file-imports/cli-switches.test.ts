// The CLI switches context-imports honors. BUG-N: `nycode --managed-only` aborted with "Unknown option": the CLI
// hands the flag on as this extension's flag (cli/startup/startup-flags.ts) and the extension never registered it.
// BUG-M: `--bare` (NYCODE_BARE) still loaded the user's CLAUDE.md, CLAUDE.local.md, ./.claude/CLAUDE.md and the
// nested CLAUDE.md files, all auto-discovered.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import contextFileImportsExtension from "../../../src/extensions/context-file-imports/index.ts";

type Handler = (event: unknown, ctx: unknown) => unknown;
type CliFlags = Record<string, boolean | string>;

const MARKERS = ["USER-MARKER", "LOCAL-MARKER", "DOTCLAUDE-MARKER"];

let tmp = "";
beforeEach(() => {
	tmp = mkdtempSync(join(tmpdir(), "context-imports-switches-"));
	vi.stubEnv("NYCODE_CODING_AGENT_DIR", join(tmp, "agent"));
});
afterEach(() => {
	vi.unstubAllEnvs();
	rmSync(tmp, { recursive: true, force: true });
});

function setup(cliFlags: CliFlags) {
	const handlers = new Map<string, Handler>();
	const registered = new Map<string, { type: string }>();
	const api = {
		on: (name: string, handler: Handler) => handlers.set(name, handler),
		events: { on: () => () => {}, emit: () => {} },
		registerFlag: (name: string, options: { type: string }) => registered.set(name, options),
		// As the host does (core/extensions/loading/extension-api.ts): a flag this extension did not register reads unset.
		getFlag: (name: string) => (registered.has(name) ? cliFlags[name] : undefined),
	};
	contextFileImportsExtension(api as unknown as ExtensionAPI);
	return { handlers, registered };
}

/** A project with every auto-discovered instruction file, plus the user's own CLAUDE.md beside an AGENTS.md (with
 * no AGENTS file there, Nycode's loader reads that CLAUDE.md itself). */
function project(): string {
	const cwd = join(tmp, "project");
	mkdirSync(join(cwd, ".claude"), { recursive: true });
	mkdirSync(join(cwd, "sub"), { recursive: true });
	mkdirSync(join(tmp, "agent"), { recursive: true });
	writeFileSync(join(cwd, "CLAUDE.local.md"), "LOCAL-MARKER\n");
	writeFileSync(join(cwd, ".claude", "CLAUDE.md"), "DOTCLAUDE-MARKER\n");
	writeFileSync(join(cwd, "sub", "CLAUDE.md"), "NESTED-MARKER\n");
	writeFileSync(join(cwd, "sub", "x.txt"), "x\n");
	writeFileSync(join(tmp, "agent", "AGENTS.md"), "USER-AGENTS\n");
	writeFileSync(join(tmp, "agent", "CLAUDE.md"), "USER-MARKER\n");
	return cwd;
}

/** One session: the prompt context-imports assembles, and what a read inside sub/ attaches to its result. */
async function session(cliFlags: CliFlags, cwd: string): Promise<{ prompt: string; nested: string }> {
	const { handlers } = setup(cliFlags);
	// The project's Claude-shaped files load only once approved: a UI that confirms the trust prompt approves them.
	const ctx = { cwd, hasUI: true, ui: { notify: () => {}, confirm: async () => true }, isProjectTrusted: () => true };
	await handlers.get("session_start")?.({}, ctx);
	const started = (await handlers.get("before_agent_start")?.(
		{
			type: "before_agent_start",
			prompt: "hi",
			systemPrompt: "BASE",
			systemPromptOptions: { cwd, contextFiles: [] },
		},
		ctx,
	)) as { systemPrompt?: string } | undefined;
	const read = (await handlers.get("tool_result")?.(
		{ toolName: "read", input: { path: "sub/x.txt" }, content: [{ type: "text", text: "x" }], isError: false },
		ctx,
	)) as { content?: Array<{ text?: string }> } | undefined;
	return {
		prompt: started?.systemPrompt ?? "BASE",
		nested: (read?.content ?? []).map((part) => part.text ?? "").join("\n"),
	};
}

describe("context-imports CLI switches", () => {
	it("without a switch every auto-discovered instruction file loads (the contrast)", async () => {
		const plain = await session({}, project());
		for (const marker of MARKERS) expect(plain.prompt).toContain(marker);
		expect(plain.nested).toContain("NESTED-MARKER");
	});

	it("registers managed-only as its boolean flag, so the CLI value reaches it (BUG-N)", () => {
		expect(setup({}).registered.get("managed-only")?.type).toBe("boolean");
	});

	it("--managed-only: no user or project instruction file loads (BUG-N)", async () => {
		const managedOnly = await session({ "managed-only": true }, project());
		for (const marker of MARKERS) expect(managedOnly.prompt).not.toContain(marker);
		expect(managedOnly.nested).not.toContain("NESTED-MARKER");
	});

	it("--bare: no user or project instruction file is discovered, nested ones included (BUG-M)", async () => {
		vi.stubEnv("NYCODE_BARE", "1");
		const bare = await session({}, project());
		for (const marker of MARKERS) expect(bare.prompt).not.toContain(marker);
		expect(bare.nested).not.toContain("NESTED-MARKER");
	});
});
