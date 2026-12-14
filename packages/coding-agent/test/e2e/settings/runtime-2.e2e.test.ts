// Runtime settings of docs/settings.md, part 2 (TUI-only effects): collapseChangelog, enableSkillCommands and
// warnings.anthropicExtraUsage. Each reads the screen of the interactive app in a private tmux server.
import { describe, expect, test } from "vitest";
import { fakeProviders } from "../support/sandbox.ts";
import { idle, squash, useRig } from "../tui/helpers.ts";

const SKILL = "---\nname: pdf-tools\ndescription: Extract PDF text. Use for PDFs.\n---\n\n# PDF tools\n";
const OAT_KEY = "sk-ant-oat01-e2e-fake-subscription-key";

describe("collapseChangelog", () => {
	const rig = useRig();

	test("a version seen before the current one shows the changelog entries in full, not the condensed line", async () => {
		rig.box.setSettings({ lastChangelogVersion: "2.0.3" });
		const tui = await rig.start();
		// The entries are long and scroll the "What's New" header off the pane; their bullets fill it.
		const screen = await tui.waitFor("changelog entries", (s) => /^ - .{20}/m.test(s));
		expect(screen).not.toContain("Use /changelog to view full changelog");
	});

	test("with collapseChangelog the screen carries the condensed line and not the entries", async () => {
		rig.box.setSettings({ lastChangelogVersion: "2.0.3", collapseChangelog: true });
		const tui = await rig.start();
		const screen = await tui.waitFor("the condensed changelog", (s) => s.includes("Updated to v"));
		expect(squash(screen)).toContain("Updated to v2.1.0. Use /changelog to view full changelog.");
		expect(screen).not.toMatch(/^ - .{20}/m);
	});

	test("a current last seen version shows no changelog at all", async () => {
		rig.box.setSettings({ lastChangelogVersion: "999.0.0" });
		const tui = await rig.start();
		await tui.waitFor("idle", idle);
		expect(tui.pane()).not.toMatch(/What's New|Updated to v/);
	});
});

describe("enableSkillCommands", () => {
	const rig = useRig();

	test("the /skill:<name> entry is offered by autocomplete", async () => {
		rig.box.writeAgent("skills/pdf-tools/SKILL.md", SKILL);
		const tui = await rig.start();
		tui.type("/skill:pdf");
		await tui.waitFor("the skill command", (s) => s.includes("skill:pdf-tools"));
	});

	test("enableSkillCommands false leaves the skill out of autocomplete, while a normal command still shows", async () => {
		rig.box.writeAgent("skills/pdf-tools/SKILL.md", SKILL);
		rig.box.setSettings({ enableSkillCommands: false });
		const tui = await rig.start();
		tui.type("/skill:pdf");
		await tui.waitFor("the typed text", (s) => s.includes("❯ /skill:pdf"));
		tui.keys("C-u");
		tui.type("/sett");
		await tui.waitFor("a builtin command", (s) => s.includes("settings"));
		expect(tui.pane()).not.toContain("skill:pdf-tools");
	});
});

describe("warnings.anthropicExtraUsage", () => {
	const rig = useRig();
	/** `anthropic` served by the fake provider, authenticated with a subscription-shaped (sk-ant-oat) key. */
	function useSubscriptionKey(warnings?: Record<string, unknown>): void {
		const fake = fakeProviders(rig.llm) as Record<string, { models: unknown[] }>;
		rig.box.writeAgent(
			"models.json",
			`${JSON.stringify({
				providers: {
					...fake,
					anthropic: {
						baseUrl: rig.llm.url,
						api: "anthropic-messages",
						apiKey: OAT_KEY,
						models: fake.fakeant?.models,
					},
				},
			})}\n`,
		);
		rig.box.setSettings({ defaultProvider: "anthropic", defaultModel: "a1", ...(warnings ? { warnings } : {}) });
	}

	test("a subscription key on the anthropic provider warns about extra usage once the app is up", async () => {
		useSubscriptionKey();
		const tui = await rig.start();
		const screen = await tui.waitFor("the warning", (s) => s.includes("extra usage"));
		expect(squash(screen)).toContain("Anthropic subscription auth is active");
	});

	test("warnings.anthropicExtraUsage false keeps the same setup silent", async () => {
		useSubscriptionKey({ anthropicExtraUsage: false });
		const tui = await rig.start();
		await tui.waitFor("idle", idle);
		expect(tui.pane()).not.toContain("extra usage");
	});
});
