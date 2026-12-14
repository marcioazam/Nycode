// Extension slash commands that need the terminal UI: the /claude-plugins toggle list, the /guided-goal interview,
// the /subagents-setup modal, the /bypass status line and /imagem opening the image a click selected. Their RPC
// refusals are in extension.e2e.test.ts.
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { MET, scriptVerdicts } from "../agentic/helpers.ts";
import { sessionFiles } from "../sessions/session-helpers.ts";
import { jsonLines, waitFor } from "../support/cli.ts";
import { lastUserText, reply, toolCall } from "../support/fake-llm.ts";
import type { Tui } from "../support/tmux.ts";
import { command, settled, squash, submit, useUiRig } from "../tui-ui/helpers.ts";

const said = (tui: Tui, text: string) => tui.waitFor(`"${text}"`, (s) => squash(s).includes(text));

describe("/claude-plugins in the terminal UI", () => {
	const rig = useUiRig({ settings: { enabledPlugins: { "on@mk": true } } });

	test("K1-17 Enter toggles the plugin and saves enabledPlugins in settings.json; closing says to /reload", async () => {
		rig.box.writeAgent("plugins/cache/mk/on/1.0.0/.claude-plugin/plugin.json", "{}");
		const tui = await rig.start();
		await command(tui, "/claude-plugins");
		await tui.waitFor(
			"the plugin row",
			(s) => squash(s).includes("on@mk") && squash(s).includes("Currently from user settings"),
		);
		tui.keys("Enter");
		await tui.waitFor("the saved state", () => {
			const saved = JSON.parse(readFileSync(join(rig.box.agentDir, "settings.json"), "utf8"));
			return saved.enabledPlugins?.["on@mk"] === false;
		});
		tui.keys("Escape");
		await said(tui, "Plugin changes saved. Run /reload to apply them.");
		expect(JSON.parse(readFileSync(join(rig.box.agentDir, "settings.json"), "utf8"))).toMatchObject({
			defaultProvider: "fake",
			enabledPlugins: { "on@mk": false },
		});
		expect(rig.llm.turns()).toHaveLength(0);
	});
});

describe("/guided-goal in the terminal UI", () => {
	const rig = useUiRig();

	test("K1-18 four answers become one /goal with the check, the constraints and the token budget; the kickoff turn carries them", async () => {
		scriptVerdicts(rig.llm, MET("done"));
		rig.llm.script(reply("KICKOFF-DONE"));
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/guided-goal");
		const answers = ["ship the report", "report.md exists", "no new deps", "2k"];
		const questions = [
			"Objetivo: o que deve estar feito?",
			"Como verificar que terminou",
			"Restrições",
			"Orçamento de tokens",
		];
		for (const [i, answer] of answers.entries()) {
			await said(tui, questions[i] as string);
			tui.type(answer);
			await tui.waitFor(`"${answer}" typed`, (s) => squash(s).includes(answer));
			tui.keys("Enter");
		}
		await tui.waitFor("the kickoff turn", () => rig.llm.turns().length > 0);
		const kickoff = lastUserText(rig.llm.turns()[0] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>);
		// The "2k" answer is the goal's token budget, kept in the session's goal entry. A session a command starts has no
		// user message, so its file appears only once the first reply is recorded, after the kickoff request reached the
		// provider: wait for the entry, reading complete lines only (the file may be mid-write).
		const goal = await waitFor("the goal entry in the session file", () =>
			sessionFiles(rig.box.root)
				.flatMap((file) => jsonLines(readFileSync(file, "utf8").replace(/[^\n]*$/, "")))
				.find((e) => e.customType === "goal" && JSON.stringify(e.data).includes("ship the report")),
		);
		expect(goal.data).toMatchObject({ state: "active", budget: { tokens: 2000 } });
		expect(kickoff).toContain('condition: "ship the report. Done when: report.md exists. Constraints: no new deps"');
	});

	test("K1-18 an empty first answer cancels the interview: nothing is set and no turn runs", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/guided-goal");
		await said(tui, "Objetivo: o que deve estar feito?");
		tui.keys("Enter");
		await said(tui, "Objetivo guiado cancelado.");
		await tui.waitFor("the editor idle", settled);
		expect(rig.llm.turns()).toHaveLength(0);
	});
});

describe("/subagents-setup and /bypass in the terminal UI", () => {
	const rig = useUiRig();

	test("K1-19 /subagents-setup walks the modal to a saved policy; Esc leaves it untouched", async () => {
		const tui = await rig.start({ rows: 40 });
		const file = join(rig.box.agentDir, "subagent-routing.json");
		await command(tui, "/subagents-setup");
		await said(tui, "Subagentes · quais modelos podem usar");
		tui.keys("Escape");
		await said(tui, "Subagent routing unchanged.");
		expect(existsSync(file)).toBe(false);

		await tui.waitFor("the editor idle", settled);
		await command(tui, "/subagents-setup");
		await said(tui, "passo 1 · 0 marcados");
		tui.keys("Space");
		await said(tui, "passo 1 · 1 marcado");
		tui.keys("Enter");
		await said(tui, "passo 2");
		tui.keys("Enter");
		await said(tui, `Subagent routing: on (${file})`);
		const policy = JSON.parse(readFileSync(file, "utf8"));
		expect(policy).toMatchObject({ version: 1 });
		expect(Object.keys(policy.models)).toEqual(["fake/m1"]);
		expect(policy.models["fake/m1"].length).toBeGreaterThan(0);
	});

	test("K1-20 /bypass on shows the bypass indicator in the footer, /bypass off removes it", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/bypass on");
		await said(tui, "bypass ligado");
		await tui.waitFor("the editor idle", settled);
		await command(tui, "/bypass off");
		await tui.waitFor("the indicator gone", (s) => !squash(s).includes("▲ bypass ligado"));
	});
});

describe("/imagem in the terminal UI", () => {
	const rig = useUiRig({ settings: { permissions: { allow: ["Read"] } } });
	// A 1x1 PNG the read tool returns as an image block.
	const PNG = Buffer.from(
		"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==",
		"base64",
	);

	/** Starts the app with the kitty image protocol (so the transcript holds an Image) and `opener` as the viewer. */
	async function startWithImage(opener: string): Promise<Tui> {
		const { box, llm } = rig;
		writeFileSync(join(box.work, "p.png"), PNG);
		// The image temp dir lives under TMPDIR and is only removed on a clean exit: keep it in the sandbox.
		mkdirSync(join(box.root, "tmp"));
		llm.script(toolCall("read", { path: "p.png" }), reply("SAW-IMAGE"));
		const tui = await rig.start({
			rows: 40,
			env: { NYCODE_IMAGE_PROTOCOL: "kitty", NYCODE_IMAGE_OPENER: opener, TMPDIR: join(box.root, "tmp") },
		});
		await submit(tui, "look");
		await tui.waitFor("the answer", (s) => s.includes("SAW-IMAGE"));
		await tui.waitFor("the editor idle", settled);
		return tui;
	}

	/** Clicks inside the image: its rows are blank (tmux drops the graphics) right below the read card. */
	function clickImage(tui: Tui): void {
		const lines = tui.pane().split("\n");
		const read = lines.findIndex((l) => l.includes("read · p.png"));
		expect(read, "the read row").toBeGreaterThanOrEqual(0);
		tui.click(20, read + 6);
	}

	test("K1-21 a click on the image opens it in the viewer; /imagem opens the same file again", async () => {
		const log = join(rig.box.root, "opener.log");
		const opener = rig.box.write("bin/opener", `#!/bin/sh\necho "$@" >> '${log}'\n`);
		chmodSync(opener, 0o755);
		const tui = await startWithImage(opener);
		const lines = () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []);
		clickImage(tui);
		await tui.waitFor("the viewer called", () => lines().length === 1);
		const [file] = lines() as [string];
		expect(file).toMatch(/\/nycode-images-\d+-\d+\/[0-9a-f]{24}\.png$/);
		expect(readFileSync(file).equals(PNG)).toBe(true);
		await command(tui, "/imagem");
		await tui.waitFor("the viewer called again", () => lines().length === 2);
		expect(lines()[1]).toBe(file);
		expect(rig.llm.turns()).toHaveLength(2); // the read and its answer; the command ran no turn
	});

	test("K1-21 a viewer that cannot start is reported on screen", async () => {
		const tui = await startWithImage(join(rig.box.root, "no-such-viewer"));
		clickImage(tui);
		await said(tui, "não abriu a imagem: spawn");
	});
});
