import { afterEach, describe, expect, test, vi } from "vitest";
import { InteractiveMode } from "../../../../../src/modes/interactive/interactive-mode.ts";

// An external SIGINT (`kill -INT`, a parent's process-group signal) ended the process without running any JavaScript,
// leaving the alternate screen, mouse reporting and the hidden cursor on. It must shut down like SIGTERM.
//
// What Ctrl+C does inside the TUI is unchanged: the TUI puts stdin in raw mode (`packages/tui/src/terminal/terminal.ts`
// `start()`, `setRawMode(true)`), where the terminal driver turns Ctrl+C into the byte 0x03 for `handleCtrlC` and sends
// no signal. Only a stopped TUI (cooked mode) lets Ctrl+C become a SIGINT.

type HandlerContext = {
	signalCleanupHandlers: Array<() => void>;
	isShuttingDown: boolean;
	shutdown: (options?: { fromSignal?: boolean }) => Promise<void>;
	forceExitStuckShutdown: (code: number) => void;
	unregisterSignalHandlers: () => void;
	ui: { start: () => void; stop: () => void; requestRender: (force?: boolean) => void };
	programResume?: undefined;
};

type Proto = {
	registerSignalHandlers(this: HandlerContext): void;
	unregisterSignalHandlers(this: HandlerContext): void;
	handleCtrlZ(this: HandlerContext): void;
	shutdown(this: HandlerContext, options?: { fromSignal?: boolean }): Promise<void>;
};

const proto = InteractiveMode.prototype as unknown as Proto;

function register(): { context: HandlerContext; sigint: () => void } {
	const context: HandlerContext = {
		signalCleanupHandlers: [],
		isShuttingDown: false,
		shutdown: vi.fn(async () => {}),
		forceExitStuckShutdown: vi.fn(),
		unregisterSignalHandlers: () => proto.unregisterSignalHandlers.call(context),
		ui: { start: vi.fn(), stop: vi.fn(), requestRender: vi.fn() },
	};
	const before = process.listeners("SIGINT");
	proto.registerSignalHandlers.call(context);
	const ours = process.listeners("SIGINT").find((listener) => !before.includes(listener));
	// Called directly: emitting SIGINT would also reach every listener the test runner installed.
	return { context, sigint: () => ours?.call(process, "SIGINT") };
}

describe("InteractiveMode SIGINT handling", () => {
	let context: HandlerContext | undefined;

	afterEach(() => {
		context?.unregisterSignalHandlers();
		context = undefined;
		vi.restoreAllMocks();
	});

	test("an external SIGINT starts a signal-triggered shutdown", () => {
		const registered = register();
		context = registered.context;

		registered.sigint();

		expect(context.shutdown).toHaveBeenCalledWith({ fromSignal: true });
	});

	test("the graceful path of the first external SIGINT exits with 0", async () => {
		const registered = register();
		context = registered.context;
		Object.assign(context, {
			runtimeHost: { dispose: vi.fn(async () => {}) },
			themeController: { disableAutoSync: vi.fn() },
			ui: { ...context.ui, terminal: { drainInput: vi.fn(async () => {}) } },
			stop: vi.fn(),
		});
		context.shutdown = (options) => proto.shutdown.call(context, options);
		const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as typeof process.exit);

		registered.sigint();
		await vi.waitFor(() => expect(exit).toHaveBeenCalled());

		expect(exit).toHaveBeenCalledWith(0);
		expect(context.forceExitStuckShutdown).not.toHaveBeenCalled();
	});

	test("a second SIGINT while the shutdown is stuck exits with 130", () => {
		const registered = register();
		context = registered.context;

		registered.sigint();
		context.isShuttingDown = true;
		registered.sigint();

		expect(context.forceExitStuckShutdown).toHaveBeenCalledWith(130);
	});

	test("unregister removes the SIGINT listener", () => {
		const before = process.listenerCount("SIGINT");
		const registered = register();
		context = registered.context;
		expect(process.listenerCount("SIGINT")).toBe(before + 1);

		context.unregisterSignalHandlers();

		expect(process.listenerCount("SIGINT")).toBe(before);
	});

	test("SIGINT is ignored while the process is suspended with Ctrl+Z, and counts again after SIGCONT", () => {
		const registered = register();
		context = registered.context;
		vi.spyOn(process, "kill").mockImplementation(() => true);
		vi.spyOn(globalThis, "setInterval").mockReturnValue(setTimeout(() => undefined, 0));
		vi.spyOn(globalThis, "clearInterval").mockImplementation(() => undefined);
		let sigcont: (() => void) | undefined;
		vi.spyOn(process, "once").mockImplementation(((event: string, listener: () => void) => {
			if (event === "SIGCONT") sigcont = listener;
			return process;
		}) as typeof process.once);

		proto.handleCtrlZ.call(context);
		registered.sigint();
		expect(context.shutdown).not.toHaveBeenCalled();

		sigcont?.();
		registered.sigint();
		expect(context.shutdown).toHaveBeenCalledWith({ fromSignal: true });
	});
});
