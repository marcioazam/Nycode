// Where terminals open: a tab of the workspace panel, or a panel below the chat, kept per browser, and the route
// helpers that show a session's terminal there.

import type { Route } from "@p2/app/v1/web";

/** Where terminals open: a tab of the workspace panel, or a panel below the chat. Kept per browser. */
export type TerminalPlacement = "side" | "bottom";
const PLACEMENT = "p2-terminal-position";

function terminalPlacement(): TerminalPlacement {
	try {
		return localStorage.getItem(PLACEMENT) === "bottom" ? "bottom" : "side";
	} catch {
		return "side";
	}
}

export function setTerminalPlacement(placement: TerminalPlacement): void {
	try {
		localStorage.setItem(PLACEMENT, placement);
	} catch {}
}

/** Whether `route` shows its session's terminal: below the chat, or on the workspace's Terminal tab. */
export const terminalShown = (route: Route): boolean =>
	route.terminal !== undefined || route.workspace?.tab === "terminal";

/** `route` with its session's terminal shown where the reader last had it, starting one if the session has none. */
export function withTerminal(route: Route): Route {
	return terminalPlacement() === "bottom"
		? { ...route, terminal: "", startTerminal: true }
		: { ...route, workspace: { tab: "terminal", directory: route.workspace?.directory ?? "", startTerminal: true } };
}
