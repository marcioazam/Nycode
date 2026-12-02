import { join } from "node:path";

/** What the stand-in daemon of scripted-daemon.ts does once it has answered `hello`; see that file. */
export type ScriptedBehavior = "pre-features" | "silent-after-hello" | "refuse-hello" | "exit-after-hello";

/** The command of a `Connection` to the stand-in daemon; the connection adds `serve --token <hex>`. */
export function scriptedDaemon(behavior: ScriptedBehavior): string[] {
	return [process.execPath, join(import.meta.dirname, "scripted-daemon.ts"), "--behavior", behavior];
}
