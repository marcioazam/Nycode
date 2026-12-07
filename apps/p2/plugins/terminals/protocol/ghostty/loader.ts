// A loaded libghostty-vt module (../vendor/ghostty): memory, struct layouts and allocation shared by its terminals.
// Plain WebAssembly: pointers and size_t are 32-bit, struct layouts come from ghostty_type_json(), and structs passed
// by value travel as pointers (the wasm32 C ABI).

import { callback, type Fn, type Layout, OPT_COLOR_SCHEME, OPT_WRITE_PTY, SUCCESS, SYS_LOG } from "./abi.ts";
import { VtTerminal } from "./terminal.ts";
import type { TerminalOptions } from "./types.ts";

/** A loaded libghostty-vt module; terminals made from it share its memory. */
export class Ghostty {
	readonly #api: Record<string, Fn>;
	readonly #memory: WebAssembly.Memory;
	readonly #layout: Layout;
	readonly #terminals = new Map<number, VtTerminal>();
	readonly #writePty: number;
	readonly #colorScheme: number;

	private constructor(instance: WebAssembly.Instance) {
		this.#api = instance.exports as unknown as Record<string, Fn>;
		this.#memory = instance.exports.memory as WebAssembly.Memory;
		const typeJson = this.#api.ghostty_type_json;
		if (!typeJson) throw new Error("Not libghostty-vt: no ghostty_type_json");
		const json = typeJson();
		const bytes = new Uint8Array(this.#memory.buffer);
		const end = bytes.indexOf(0, json);
		const parsed = JSON.parse(new TextDecoder().decode(bytes.subarray(json, end))) as { types: Layout };
		this.#layout = parsed.types;
		const table = instance.exports.__indirect_function_table as WebAssembly.Table;
		// GhosttySysLogFn(userdata, level, scope, scope_len, message, message_len)
		const log = table.grow(1);
		table.set(
			log,
			callback(6, false, (_userdata, _level, scope, scopeLength, message, messageLength) => {
				const decoder = new TextDecoder();
				const text = decoder.decode(new Uint8Array(this.#memory.buffer, message, messageLength));
				const name = scopeLength ? decoder.decode(new Uint8Array(this.#memory.buffer, scope, scopeLength)) : "";
				// nosemgrep: javascript.lang.security.audit.unsafe-formatstring.unsafe-formatstring -- debug log of the terminal library; the scope name only labels it
				console.debug(name ? `[ghostty ${name}]` : "[ghostty]", text);
				return undefined;
			}),
		);
		this.call("ghostty_sys_set", SYS_LOG, log);
		// GhosttyTerminalWritePtyFn(terminal, userdata, data, len)
		this.#writePty = table.grow(1);
		table.set(
			this.#writePty,
			callback(4, false, (terminal, _userdata, data, length) => {
				const copy = new Uint8Array(this.#memory.buffer, data, length).slice();
				this.#terminals.get(terminal)?.reply(copy);
				return undefined;
			}),
		);
		// GhosttyTerminalColorSchemeFn(terminal, userdata, out) -> bool; GhosttyColorScheme: 0 light, 1 dark.
		this.#colorScheme = table.grow(1);
		table.set(
			this.#colorScheme,
			callback(3, true, (terminal, _userdata, out) => {
				const scheme = this.#terminals.get(terminal)?.scheme();
				if (!scheme) return 0;
				this.view().setUint32(out, scheme === "dark" ? 1 : 0, true);
				return 1;
			}),
		);
	}

	static async load(source: BufferSource | WebAssembly.Module): Promise<Ghostty> {
		const instance =
			source instanceof WebAssembly.Module
				? await WebAssembly.instantiate(source)
				: (await WebAssembly.instantiate(source)).instance;
		return new Ghostty(instance);
	}

	terminal(options: TerminalOptions): VtTerminal {
		const terminal = new VtTerminal(this, options);
		this.#terminals.set(terminal.handle, terminal);
		if (options.onReply) this.call("ghostty_terminal_set", terminal.handle, OPT_WRITE_PTY, this.#writePty);
		if (options.colorScheme) this.call("ghostty_terminal_set", terminal.handle, OPT_COLOR_SCHEME, this.#colorScheme);
		return terminal;
	}

	/** @internal */
	forget(handle: number): void {
		this.#terminals.delete(handle);
	}

	/** @internal */
	call(name: string, ...args: (number | bigint)[]): number {
		const fn = this.#api[name];
		if (!fn) throw new Error(`libghostty-vt has no ${name}`);
		return fn(...args);
	}

	/** @internal A fresh view: memory growth replaces the buffer. */
	view(): DataView {
		return new DataView(this.#memory.buffer);
	}

	/** @internal */
	bytes(pointer: number, length: number): Uint8Array {
		return new Uint8Array(this.#memory.buffer, pointer, length);
	}

	/** @internal */
	field(type: string, name: string): number {
		const field = this.#layout[type]?.fields?.[name];
		if (!field) throw new Error(`libghostty-vt has no ${type}.${name}`);
		return field.offset;
	}

	/** @internal The lowest bit of `name` in the packed bit set `type`. */
	bit(type: string, name: string): number {
		const bit = this.#layout[type]?.bits?.[name];
		if (!bit) throw new Error(`libghostty-vt has no ${type}.${name}`);
		return bit.lsb;
	}

	/** @internal */
	size(type: string): number {
		const layout = this.#layout[type];
		if (!layout) throw new Error(`libghostty-vt has no ${type}`);
		return layout.size;
	}

	/** @internal Allocate `length` zeroed bytes. */
	alloc(length: number): number {
		const pointer = this.call("ghostty_wasm_alloc", length);
		if (!pointer) throw new Error("libghostty-vt is out of memory");
		this.bytes(pointer, length).fill(0);
		return pointer;
	}

	/** @internal */
	free(pointer: number, length: number): void {
		this.call("ghostty_wasm_free", pointer, length);
	}

	/** @internal Create an object through `new(allocator, out)` and return its handle. */
	create(name: string, ...args: number[]): number {
		const out = this.alloc(4);
		try {
			const result = this.call(name, 0, out, ...args);
			if (result !== SUCCESS) throw new Error(`${name} failed (${result})`);
			return this.view().getUint32(out, true);
		} finally {
			this.free(out, 4);
		}
	}
}
