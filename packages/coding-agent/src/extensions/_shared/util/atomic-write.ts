/**
 * Synchronous atomic write helper for extensions (settings, memory, plugin stores).
 * Delegates to the shared implementation in `src/utils/atomic-write.ts`.
 */

export {
	atomicWriteFile as atomicWriteFileAsync,
	atomicWriteFileSync,
	atomicWriteFileSync as atomicWriteFile,
} from "../../../utils/atomic-write.ts";
