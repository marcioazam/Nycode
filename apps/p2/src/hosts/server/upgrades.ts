// WebSocket upgrade authentication and the stale-page check: a page running an older bundle is told to reload
// instead of holding a link its types no longer serve.
import type { IncomingMessage } from "node:http";
import { BACKGROUND_CONTEXT } from "@nycode/chord/context";
import type { webSurface } from "@nycode/chord/surfaces";
import type { Ctx, Host } from "../../runtime/chord.ts";
import { processLogs } from "../../runtime/net/logs.ts";
import type { P2Principal } from "../../runtime/principals.ts";
import type { RequestAccess } from "../../runtime/server/server.ts";
import { isLinkClient } from "../../runtime/server/stale-page.ts";
import { principalText } from "./logging.ts";
import { sameOrigin } from "./principals.ts";

/** A page's refused link: the base bundle it names (`null`: none, a page from older code) and the server's. */
type StalePage = { readonly sent: string | null; readonly current: string | undefined };

/** The upgrade helpers' dependencies, all captured where the server starts. */
export type UpgradeParts = {
	readonly host: Host;
	readonly resolveAccess: (request: IncomingMessage, ctx: Ctx) => Promise<RequestAccess | undefined>;
	readonly surface: ReturnType<typeof webSurface<P2Principal>> | undefined;
};

/** The WebSocket upgrade's authentication and the stale-page check and report. */
export function createUpgradeHelpers({ host, resolveAccess, surface }: UpgradeParts): {
	readonly upgradePrincipal: (request: IncomingMessage) => Promise<P2Principal | undefined>;
	readonly stalePage: (request: IncomingMessage) => Promise<StalePage | undefined>;
	readonly reportStalePage: (request: IncomingMessage, principal: P2Principal, stale: StalePage) => void;
} {
	/** The principal of an upgrade request, or undefined to refuse it. */
	const upgradePrincipal = async (request: IncomingMessage): Promise<P2Principal | undefined> => {
		return host.root(async (ctx) => {
			const access = await resolveAccess(request, ctx);
			return access !== undefined && sameOrigin(request, access.origin) ? access.principal : undefined;
		}, BACKGROUND_CONTEXT);
	};
	/**
	 * A page's link from code other than the current: its `web` query names another base bundle, or it names neither a
	 * base nor a client (`client`: the TUI, Cloud Brain's pages, scripts), a page from before pages named their base
	 * (src/runtime/server/stale-page.ts). Without the web surface no page is served here and none is asked.
	 */
	const stalePage = async (request: IncomingMessage): Promise<StalePage | undefined> => {
		const query = new URL(request.url ?? "/", "http://localhost").searchParams;
		const sent = query.get("web");
		if (surface === undefined || (sent === null && isLinkClient(query.get("client")))) return undefined;
		const current = await surface.base();
		if (sent === null) return { sent, current };
		return current !== undefined && sent !== current ? { sent, current } : undefined;
	};
	/**
	 * Stale pages already logged, by who and which version: each is logged once per server run. A log line, not a notice:
	 * the page reloads by itself, so the owner has nothing to act on.
	 */
	const staleReported = new Set<string>();
	const reportStalePage = (request: IncomingMessage, principal: P2Principal, { sent, current }: StalePage): void => {
		const who = principalText(principal);
		const agent = String(request.headers["user-agent"] ?? "unknown browser").slice(0, 200);
		const text = `A page running an older p2 (web bundle ${sent ?? "unnamed: from before 2026-11-12"}, current ${current ?? "not built"}) tried to connect and was told to reload: ${who}, ${agent}, from ${request.socket.remoteAddress ?? "unknown address"} (WebSocket /chord).`;
		const key = `${who}\n${agent}\n${sent}`;
		if (staleReported.has(key)) return;
		staleReported.add(key);
		processLogs.append("stale-pages", "event", text);
	};
	return { upgradePrincipal, stalePage, reportStalePage };
}
