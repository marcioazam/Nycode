// Copying code: the clickable "⧉ copiar" button of a fenced block (fullscreen, OSC 8 link) and the /copy-code command.
// tmux runs with set-clipboard on and the sandbox has no display, so the app's OSC 52 copy lands in a tmux paste
// buffer (`tui.buffer()`), never in the real clipboard.
import { describe, expect, test } from "vitest";
import { waitFor } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import { idle, squash, submit, useRig } from "./helpers.ts";

const rig = useRig();
const FENCE = "```";
const ONE_BLOCK = `Here is code:\n\n${FENCE}python\nprint(1)\nprint(2)\n${FENCE}\nAll done.`;
const TWO_BLOCKS = `${FENCE}python\nfirst()\n${FENCE}\n\nand then\n\n${FENCE}sh\nsecond --flag\n${FENCE}\nBoth shown.`;

describe("the copy button of a code block", () => {
	test("clicking the button puts exactly the block's code in the clipboard", async () => {
		const tui = await rig.start({ cols: 100, env: { NYCODE_HYPERLINKS: "1" } });
		rig.llm.script(reply(ONE_BLOCK));
		await submit(tui, "show code");
		const screen = await tui.waitFor("the finished reply", (s) => s.includes("All done.") && idle(s));
		const lines = screen.split("\n");
		const row = lines.findIndex((line) => line.includes("⧉ copiar"));
		// Fullscreen headers must offer the button; the "/copy-code" fallback is the regression this test guards.
		expect(row, `no copy button on screen:\n${screen}`).toBeGreaterThanOrEqual(0);
		const header = lines[row] ?? "";
		const col = [...header.slice(0, header.indexOf("⧉"))].length;
		tui.click(col + 1, row + 1);
		await waitFor("the copied code in the tmux buffer", () => tui.buffer() === "print(1)\nprint(2)");
		expect(tui.buffer()).toBe("print(1)\nprint(2)");
		await tui.waitFor("the copy notice", (s) => s.includes("Código copiado (2 linhas)"));
	});

	test("a terminal without hyperlinks gets the /copy-code hint instead of the button", async () => {
		const tui = await rig.start({ cols: 100, env: { NYCODE_HYPERLINKS: "0" } });
		rig.llm.script(reply(ONE_BLOCK));
		await submit(tui, "show code");
		const screen = await tui.waitFor("the finished reply", (s) => s.includes("All done.") && idle(s));
		const header = screen.split("\n").find((line) => line.includes("python")) ?? "";
		expect(header, `no block header on screen:\n${screen}`).toContain("/copy-code");
		expect(screen).not.toContain("⧉ copiar");
		expect(tui.buffer()).toBeUndefined();
	});
});

describe("/copy-code", () => {
	test("copies the code of the last answer's block", async () => {
		const tui = await rig.start();
		rig.llm.script(reply(ONE_BLOCK));
		await submit(tui, "show code");
		await tui.waitFor("the reply", (s) => s.includes("All done."));
		await submit(tui, "/copy-code");
		await tui.waitFor("the copy notice", (s) => s.includes("Bloco 1 copiado (2 linhas)"));
		expect(tui.buffer()).toBe("print(1)\nprint(2)");
	});

	test("/copy-code N picks the Nth block when the answer has several", async () => {
		const tui = await rig.start();
		rig.llm.script(reply(TWO_BLOCKS));
		await submit(tui, "show code");
		await tui.waitFor("the reply", (s) => s.includes("Both shown."));
		await submit(tui, "/copy-code 2");
		await tui.waitFor("the copy notice", (s) => s.includes("Bloco 2 copiado (1 linha)"));
		expect(tui.buffer()).toBe("second --flag");
	});

	test("an out-of-range block number warns and copies nothing", async () => {
		const tui = await rig.start();
		rig.llm.script(reply(TWO_BLOCKS));
		await submit(tui, "show code");
		await tui.waitFor("the reply", (s) => s.includes("Both shown."));
		await submit(tui, "/copy-code 9");
		const screen = await tui.waitFor("the warning", (s) =>
			squash(s).includes('Bloco inválido "9". Use um número de 1 a 2.'),
		);
		expect(screen).not.toContain("copiado");
		expect(tui.buffer()).toBeUndefined();
	});

	test("an answer without a code block says so and copies nothing", async () => {
		const tui = await rig.start();
		rig.llm.script(reply("just prose, no code here"));
		await submit(tui, "no code please");
		await tui.waitFor("the reply", (s) => s.includes("just prose, no code here"));
		await submit(tui, "/copy-code");
		await tui.waitFor("the message", (s) => squash(s).includes("A última resposta não tem blocos de código."));
		expect(tui.buffer()).toBeUndefined();
	});

	test("with no assistant answer yet it says so and copies nothing", async () => {
		const tui = await rig.start();
		await submit(tui, "/copy-code");
		await tui.waitFor("the message", (s) => squash(s).includes("Nenhuma resposta do assistente nesta conversa."));
		expect(tui.buffer()).toBeUndefined();
		expect(rig.llm.requests).toHaveLength(0);
	});
});
