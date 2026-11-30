import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CURSOR_MARKER, MaskedInput, runSecretPrompt } from "../src/index.ts";

describe("MaskedInput", () => {
	it("masks typed characters with bullets and never leaks plaintext in render", () => {
		const input = new MaskedInput({ prompt: "Key: " });
		input.focused = true;
		input.handleInput("s");
		input.handleInput("k");
		input.handleInput("-");
		input.handleInput("1");
		input.handleInput("2");

		assert.equal(input.getValue(), "sk-12");
		assert.equal(input.getLength(), 5);

		const rendered = input.render(40).join("\n");
		assert.ok(rendered.includes("•••••"), rendered);
		assert.ok(rendered.includes(CURSOR_MARKER), "focused input emits CURSOR_MARKER");
		assert.ok(!rendered.includes("sk-12"), "secret must never appear in rendered output");
		assert.ok(!rendered.includes("s") && !rendered.includes("k"));
	});

	it("supports backspace, cursor movement, forward delete, bracketed paste, and undo", () => {
		const input = new MaskedInput();
		let submitted: string | undefined;
		input.onSubmit = (value) => {
			submitted = value;
		};

		input.handleInput("a");
		input.handleInput("b");
		input.handleInput("c");
		input.handleInput("\x7f"); // backspace -> "ab"
		assert.equal(input.getValue(), "ab");

		// Bracketed paste across chunks strips newlines
		input.handleInput("\x1b[200~12\r\n");
		input.handleInput("34\x1b[201~");
		assert.equal(input.getValue(), "ab1234");

		// Undo removes pasted chunk
		input.handleInput("\x1f"); // ctrl+- default undo
		assert.equal(input.getValue(), "ab");

		// Cursor left + insert + submit
		input.handleInput("\x1b[D");
		input.handleInput("X");
		assert.equal(input.getValue(), "aXb");
		input.handleInput("\r");
		assert.equal(submitted, "aXb");
	});

	it("zeroes internal active and undo buffers on clear() and dispose()", () => {
		const input = new MaskedInput();
		input.handleInput("t");
		input.handleInput("o");
		input.handleInput("p");
		input.handleInput("secret");
		assert.equal(input.isZeroed(), false);

		input.clear();
		assert.equal(input.getValue(), "");
		assert.equal(input.getLength(), 0);
		assert.equal(input.isZeroed(), true);

		input.setValue("another-token");
		assert.equal(input.isZeroed(), false);
		input.dispose();
		assert.equal(input.getValue(), "");
		assert.equal(input.isZeroed(), true);
	});

	it("handles cancel via escape key", () => {
		const input = new MaskedInput();
		let cancelled = false;
		input.onEscape = () => {
			cancelled = true;
		};
		input.handleInput("\x1b");
		assert.equal(cancelled, true);
	});
});

describe("runSecretPrompt", () => {
	it("refuses plaintext RPC mode explicitly", async () => {
		const res = await runSecretPrompt({ mode: "rpc", hasUI: true });
		assert.deepEqual(res, { kind: "unsupported", reason: "plaintext-rpc-refused" });
	});

	it("returns unsupported no-ui when headless or missing masked runner", async () => {
		assert.deepEqual(await runSecretPrompt({ mode: "print", hasUI: false }), {
			kind: "unsupported",
			reason: "no-ui",
		});
		assert.deepEqual(await runSecretPrompt({ mode: "tui", hasUI: true }), {
			kind: "unsupported",
			reason: "no-ui",
		});
	});

	it("returns submitted or cancelled in TUI mode", async () => {
		const ok = await runSecretPrompt({
			mode: "tui",
			hasUI: true,
			runMaskedInput: async () => "secret-val",
		});
		assert.deepEqual(ok, { kind: "submitted", value: "secret-val" });

		const cancelled = await runSecretPrompt({
			mode: "tui",
			hasUI: true,
			runMaskedInput: async () => undefined,
		});
		assert.deepEqual(cancelled, { kind: "cancelled" });
	});
});
