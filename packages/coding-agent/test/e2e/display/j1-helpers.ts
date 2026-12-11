// Pieces shared by the J1 display files: scenarios that run several TUIs at once, the raw bytes a TUI wrote (tmux
// pipe-pane), a generated PNG and a fake external editor.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import type { Sandbox } from "../support/sandbox.ts";
import type { Tui } from "../support/tmux.ts";
import { startTui, type TuiOptions } from "../support/tmux.ts";
import { type OpenRig, openRig } from "../tui-ui/helpers.ts";

/** One isolated rig (fake provider, sandbox, private tmux) for `run`, disposed afterwards. Calls run concurrently. */
export async function scenario<T>(settings: Record<string, unknown>, run: (rig: OpenRig) => Promise<T>): Promise<T> {
	const rig = await openRig({ settings });
	try {
		return await run(rig);
	} finally {
		await rig.dispose();
	}
}

/**
 * Starts recording every byte the app writes from now on (OSC 8, OSC 9;4, kitty graphics, SGR, cursor modes) into a
 * file under the sandbox: `capture-pane` drops most of those. Returns a reader of what was written so far.
 */
export function recordOutput(box: Sandbox, tui: Tui): () => string {
	const file = join(box.root, "raw.out");
	writeFileSync(file, "");
	const result = spawnSync("tmux", ["-S", tui.socket, "pipe-pane", "-t", "main", "-O", `cat >> '${file}'`], {
		env: box.env(),
		encoding: "utf8",
	});
	if (result.status !== 0) throw new Error(`tmux pipe-pane failed: ${result.stderr}`);
	return () => readFileSync(file, "latin1");
}

/** A valid solid-color RGB PNG of `width` x `height` pixels. */
export function makePng(width: number, height: number): Buffer {
	const chunk = (type: string, data: Buffer): Buffer => {
		const head = Buffer.alloc(8);
		head.writeUInt32BE(data.length, 0);
		head.write(type, 4, "latin1");
		const tail = Buffer.alloc(4);
		tail.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "latin1"), data])), 0);
		return Buffer.concat([head, data, tail]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr.writeUInt8(8, 8); // bit depth
	ihdr.writeUInt8(2, 9); // RGB
	const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x80)]);
	const raw = Buffer.concat(Array.from({ length: height }, () => row));
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk("IHDR", ihdr),
		chunk("IDAT", deflateSync(raw)),
		chunk("IEND", Buffer.alloc(0)),
	]);
}

/** Width in pixels read from a PNG's IHDR. */
export const pngWidth = (png: Buffer): number => png.readUInt32BE(16);

/**
 * An executable `name` in `<sandbox>/bin` running `body` (a /bin/sh script). Returns the bin directory, to put in front
 * of PATH, and the script's absolute path.
 */
export function fakeBinary(box: Sandbox, name: string, body: string): { dir: string; path: string } {
	const dir = join(box.root, "bin");
	mkdirSync(dir, { recursive: true });
	const path = join(dir, name);
	writeFileSync(path, `#!/bin/sh\n${body}\n`);
	chmodSync(path, 0o755);
	return { dir, path };
}

/** A drag-select with the mouse: SGR press, two motions and the release, over 1-based cells of one row. */
export function drag(tui: Tui, row: number, fromCol: number, toCol: number): void {
	tui.type(`\x1b[<0;${fromCol};${row}M`);
	tui.type(`\x1b[<32;${fromCol + 1};${row}M`);
	tui.type(`\x1b[<32;${toCol};${row}M`);
	tui.type(`\x1b[<0;${toCol};${row}m`);
}

/**
 * The core terminal UI (`-ne`: no extensions, so no capsule editor, code-block renderer or command palette). It has
 * none of the capsule that `ready` looks for, so this waits for the status footer instead.
 */
export async function startCoreTui(rig: OpenRig, options: TuiOptions = {}): Promise<Tui> {
	const tui = startTui(rig.box, { ...options, args: ["-ne", ...(options.args ?? [])] });
	await tui.waitFor("the core editor", (s) => /─{20}[\s\S]*─{20}[\s\S]*\(auto\)/.test(s), 40_000);
	return tui;
}

/** Types `text` into the core editor and presses Enter once the screen shows it. */
export async function sendCore(tui: Tui, text: string): Promise<void> {
	tui.type(text);
	await tui.waitFor(`"${text}" typed`, (s) => s.includes(text));
	tui.keys("Enter");
}
