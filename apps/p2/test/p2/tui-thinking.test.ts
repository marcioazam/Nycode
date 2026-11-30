// Regression test for S05B1-002: opening the thinking selector outside a session must
// offer the default model's thinking levels from the catalog, not only ["off"].
import assert from "node:assert/strict";
import { test } from "node:test";
import { stripTerminalSequences } from "@nycode/tui";
import { Models } from "../../plugins/models/contract.ts";
import modelsTui from "../../plugins/models/tui.ts";
import { poll } from "./helpers.ts";
import { type Stub, topology } from "./tui-fixture.ts";

test("thinking selector outside a session offers the default model's catalog thinking levels", async (t) => {
	const setDefaults: { provider: string; modelId: string; thinkingLevel: string }[] = [];
	const server: Stub[] = [
		[
			Models,
			(_input, _principal, self) => ({
				variant: "owner",
				models: self.state([
					{
						provider: "faux",
						modelId: "faux-reason",
						name: "Faux Reasoner",
						thinkingLevels: ["off", "low", "medium", "high"],
						contextWindow: 128_000,
					},
				]),
				resources: self.state({}),
				defaultModel: self.state({ provider: "faux", modelId: "faux-reason", thinkingLevel: "low" }),
				errors: self.state([]),
				enabledModels: self.state([]),
				scopedModels: self.state([]),
				setDefault: (choice: { provider: string; modelId: string; thinkingLevel: string }) => {
					setDefaults.push(choice);
				},
				setEnabledModels: () => {},
			}),
		],
	];

	const ui = await topology(t, { server, worker: [], facets: [modelsTui] });
	// Leave the session so state.model is null (outside a session, choosing defaults).
	ui.runtime.navigate("sessions", undefined);
	await poll(
		() => {
			const state = ui.runtime.ctx.surface("service:models") as { catalog?: unknown[] } | undefined;
			return (state?.catalog?.length ?? 0) > 0;
		},
		3_000,
		"models catalog loads",
	);

	ui.runtime.commands.run("p2.thinking.select");
	await poll(
		async () => {
			const text = stripTerminalSequences(await ui.screen());
			return text.includes("off");
		},
		3_000,
		"thinking selector opens",
	);
	const rendered = stripTerminalSequences(await ui.screen());
	assert.match(rendered, /\blow\b/, "selector should offer default model's 'low' level");
	assert.match(rendered, /\bmedium\b/, "selector should offer default model's 'medium' level");
	assert.match(rendered, /\bhigh\b/, "selector should offer default model's 'high' level");
});
