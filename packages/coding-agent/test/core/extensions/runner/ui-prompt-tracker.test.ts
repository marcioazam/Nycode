// F4-5: a partial UI spreads noOpUIContext; only the dialogs it really implements emit ui_prompt events.
import { describe, expect, it } from "vitest";
import { noOpUIContext } from "../../../../src/core/extensions/runner/no-op-ui.ts";
import { UIPromptTracker } from "../../../../src/core/extensions/runner/ui-prompt-tracker.ts";

describe("UIPromptTracker.wrap", () => {
	it("emits events for an implemented dialog but not for the no-op ones", async () => {
		const events: string[] = [];
		const tracker = new UIPromptTracker((event) => events.push(`${event.type}:${event.kind}`));
		const ui = tracker.wrap({ ...noOpUIContext, confirm: async () => true });

		await ui.input("Name");
		await ui.editor("Edit");
		await ui.custom(() => ({ render: () => [], invalidate: () => {} }));
		await ui.select("Pick", ["a"]);
		await Promise.resolve();
		expect(events).toEqual([]);
		expect(tracker.isOpen).toBe(false);

		await ui.confirm("Sure?", "really");
		await Promise.resolve();
		expect(events).toEqual(["ui_prompt_start:confirm", "ui_prompt_end:confirm"]);
	});

	it("keeps the no-op functions by identity, so callers can detect a UI that cannot ask", () => {
		const ui = new UIPromptTracker(() => {}).wrap({ ...noOpUIContext });
		expect(ui.input).toBe(noOpUIContext.input);
		expect(ui.editor).toBe(noOpUIContext.editor);
		expect(ui.custom).toBe(noOpUIContext.custom);
		expect(ui.confirm).toBe(noOpUIContext.confirm);
	});

	// The other half of the contract: only the no-op dialogs pass through; a real editor or custom dialog is tracked.
	it("still emits events for an implemented editor and custom dialog", async () => {
		const events: string[] = [];
		const tracker = new UIPromptTracker((event) => events.push(`${event.type}:${event.kind}`));
		const ui = tracker.wrap({ ...noOpUIContext, editor: async () => "edited", custom: async () => undefined });

		expect(await ui.editor("Edit", "draft")).toBe("edited");
		await ui.custom(() => ({ render: () => [], invalidate: () => {} }));
		await Promise.resolve();
		expect(events).toEqual([
			"ui_prompt_start:editor",
			"ui_prompt_end:editor",
			"ui_prompt_start:custom",
			"ui_prompt_end:custom",
		]);
		expect(tracker.isOpen).toBe(false);
	});
});
