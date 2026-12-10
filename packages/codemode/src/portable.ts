/**
 * Sandboxes that need no Node built-ins: `InlineCodemodeSandbox` runs the VM on the calling thread
 * and `RemoteCodemodeSandbox` runs it in another isolate. Neither imports `node:*` modules, so this
 * entry works in Cloudflare Workers, Durable Objects, and browsers. `CodemodeSandbox`, which uses
 * worker threads, stays in the main entry.
 */

export {
	DEFAULT_INTERRUPT_BUDGET,
	InlineCodemodeSandbox,
} from "./runtime/inline.ts";
export {
	MAX_OUTPUT_CHARS,
	MAX_OUTPUT_ITEMS,
	MAX_STORE_TOTAL_CHARS,
	MAX_STORE_VALUE_CHARS,
} from "./runtime/quickjs/prelude-source.ts";
export { RemoteCodemodeSandbox } from "./runtime/remote.ts";
export type {
	CodemodeJsonSchema,
	CodemodeResult,
	CodemodeTool,
} from "./runtime/sandbox-api.ts";
export { toCodemodeIdentifier } from "./runtime/tool-identifier.ts";
