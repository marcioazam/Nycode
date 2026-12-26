import assert from "node:assert";
import { describe, it } from "node:test";
import type { TUI } from "../../../src/tui/tui.ts";
import { TuiMainScreen } from "../../../src/tui/tui-main-screen.ts";
import { VirtualTerminal } from "../../virtual-terminal.ts";
import { BoundedWriteTerminal, InputComponent } from "./render-test-support.ts";

/** Waits for `text` on the terminal: the frame comes on a timer, which a loaded machine runs late. */
async function written(terminal: BoundedWriteTerminal, text: string): Promise<void> {
	const deadline = Date.now() + 10_000;
	while (!terminal.writes.join("").includes(text)) {
		assert.ok(
			Date.now() < deadline,
			`no ${JSON.stringify(text)} on the terminal, got: ${JSON.stringify(terminal.writes)}`,
		);
		await new Promise((resolve) => setTimeout(resolve, 5));
	}
}

describe("TUI render scheduling", () => {
	it("renders keyboard input without waiting for a throttled frame", async () => {
		const terminal = new VirtualTerminal(40, 10);
		const tui: TUI = new TuiMainScreen(terminal);
		const component = new InputComponent();
		component.lines = ["initial"];
		tui.addChild(component);
		tui.setFocus(component);
		tui.start();
		tui.renderNow();
		const renderCountBeforeInput = component.renderCount;

		// Queue a normal throttled render first. Keyboard input should preempt it.
		component.lines = ["pending"];
		tui.requestRender();
		terminal.sendInput("first");
		terminal.sendInput("second");
		terminal.sendInput("typed");
		await new Promise<void>((resolve) => process.nextTick(resolve));

		assert.strictEqual(component.renderCount, renderCountBeforeInput + 1);
		assert.deepStrictEqual(component.lines, ["typed"]);
		tui.stop();
	});

	it("renders after restart when requestRender was called while stopped", async () => {
		const terminal = new BoundedWriteTerminal();
		const tui = new TuiMainScreen(terminal);
		const component = new InputComponent();
		component.lines = ["initial frame"];
		tui.addChild(component);

		tui.start();
		await written(terminal, "initial frame");
		const rendersAfterStart = component.renderCount;

		tui.stop();
		component.lines = ["restarted frame"];
		tui.requestRender();
		await new Promise((resolve) => setTimeout(resolve, 25));

		terminal.writes.length = 0;
		tui.start();
		await written(terminal, "restarted frame");
		assert.ok(component.renderCount > rendersAfterStart, "restart should render the component tree");
		tui.stop();
	});

	it("renders after restart when requestRender(true) was called while stopped", async () => {
		const terminal = new BoundedWriteTerminal();
		const tui = new TuiMainScreen(terminal);
		const component = new InputComponent();
		component.lines = ["before stop"];
		tui.addChild(component);

		tui.start();
		await written(terminal, "before stop");

		tui.stop();
		tui.requestRender(true);
		await new Promise((resolve) => setTimeout(resolve, 25));

		terminal.writes.length = 0;
		tui.start();
		await written(terminal, "before stop");
		tui.stop();
	});
});
