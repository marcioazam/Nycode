import { describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../src/core/extensions/types.ts";
import ponytailExtension, { getPonytailArgumentCompletions } from "../../src/extensions/ponytail/index.ts";

describe("ponytail completions and session_tree sync", () => {
	it("filters argument completions for empty, 't', 'def', and unmatched prefixes", () => {
		const all = getPonytailArgumentCompletions("") ?? [];
		expect(all.map((i) => i.value)).toEqual(["off", "terse", "medium", "verbose", "ultra", "status", "default"]);

		const tItems = getPonytailArgumentCompletions("t") ?? [];
		expect(tItems.map((i) => i.value)).toEqual(["terse"]);

		const defItems = getPonytailArgumentCompletions("def") ?? [];
		expect(defItems.map((i) => i.value)).toEqual(["default"]);

		expect(getPonytailArgumentCompletions("zzz")).toBeNull();
	});

	it("registers getArgumentCompletions on /ponytail and restores currentMode & status bar on session_tree", async () => {
		type Handler = (event: unknown, ctx: unknown) => Promise<unknown> | unknown;
		const handlers = new Map<string, Handler[]>();
		let registeredCommand:
			| {
					getArgumentCompletions?: (prefix: string) => unknown;
					handler: (args: string, ctx: unknown) => Promise<void>;
			  }
			| undefined;

		ponytailExtension({
			on: (event: string, fn: Handler) => {
				handlers.set(event, [...(handlers.get(event) ?? []), fn]);
				return () => {};
			},
			registerCommand: (name: string, cmd: typeof registeredCommand) => {
				if (name === "ponytail") registeredCommand = cmd;
			},
			appendEntry: () => {},
			sendUserMessage: () => {},
		} as unknown as ExtensionAPI);

		expect(registeredCommand?.getArgumentCompletions?.("u")).toEqual([
			{ value: "ultra", label: "ultra", description: expect.any(String) },
		]);

		let branchEntries: unknown[] = [{ type: "custom", customType: "ponytail-mode", data: { mode: "ultra" } }];
		const setStatus = vi.fn();
		const ctx = {
			hasUI: true,
			isIdle: () => true,
			ui: { notify: vi.fn(), setStatus, theme: { fg: (_c: string, t: string) => t } },
			sessionManager: { getBranch: () => branchEntries },
		};

		const run = async (eventName: string, event: unknown = {}) => {
			for (const fn of handlers.get(eventName) ?? []) await fn(event, ctx);
		};

		await run("session_start");
		const sectionsBefore: Record<string, string> = {};
		await run("before_agent_start", { systemPromptOptions: { sections: sectionsBefore } });
		expect(sectionsBefore.ponytail).toContain("level: ultra");
		expect(setStatus.mock.calls.at(-1)?.[1]).toContain("ULTRA");

		// Switch tree to a branch where mode was "lite"
		branchEntries = [{ type: "custom", customType: "ponytail-mode", data: { mode: "lite" } }];
		await run("session_tree", { newLeafId: "leaf-2", oldLeafId: "leaf-1" });
		const sectionsAfterLite: Record<string, string> = {};
		await run("before_agent_start", { systemPromptOptions: { sections: sectionsAfterLite } });
		expect(sectionsAfterLite.ponytail).toContain("level: lite");
		expect(setStatus.mock.calls.at(-1)?.[1]).toContain("LITE");

		// Switch tree to a branch where mode was "off"
		branchEntries = [{ type: "custom", customType: "ponytail-mode", data: { mode: "off" } }];
		await run("session_tree", { newLeafId: "leaf-3", oldLeafId: "leaf-2" });
		const sectionsAfterOff: Record<string, string> = {};
		await run("before_agent_start", { systemPromptOptions: { sections: sectionsAfterOff } });
		expect(sectionsAfterOff.ponytail).toBeUndefined();
		expect(setStatus.mock.calls.at(-1)).toEqual(["ponytail", ""]);
	});
});
