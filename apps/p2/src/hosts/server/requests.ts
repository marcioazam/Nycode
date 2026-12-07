// The server's HTTP request handling: who sent a request (the access chain) and the routes the server answers itself
// (health, dev commands, the TUI bundle, the pages), everything else to the plugins' routes.
import type { IncomingMessage, ServerResponse } from "node:http";
import { BACKGROUND_CONTEXT } from "@nycode/chord/context";
import type { Ctx, Host } from "../../runtime/chord.ts";
import type { DevCommand, DevResult } from "../../runtime/net/dev-protocol.ts";
import { fromOrigin, sendJson } from "../../runtime/net/http.ts";
import { isGuest, isOwner, type P2Principal } from "../../runtime/principals.ts";
import {
	Authenticators,
	findRoute,
	PageCookies,
	type RequestAccess,
	type RequestOrigin,
	RequestResolvers,
	Routes,
} from "../../runtime/server/server.ts";
import { signIn } from "../../runtime/web/page.ts";
import { type TuiBundle, tuiManifest } from "../bundles.ts";
import type { devControl } from "../dev/dev.ts";
import { readDevCommand } from "../dev/dev-channel.ts";
import type { createWeb } from "../web.ts";
import { isAppPage, isPublicFile } from "../web.ts";
import {
	contentSecurityPolicy,
	foreignBrowserRequest,
	pageNavigation,
	requestOrigin,
	sameOrigin,
} from "./principals.ts";

/**
 * Who sent a request: an owner session cookie (a local one only on loopback), a guest cookie, a Radius user. An owner
 * wins over a guest cookie in the same browser. Loopback alone proves nothing (any user of the machine reaches it):
 * the local owner is whoever proved to run as the server's user (`src/runtime/owner/local-owner.ts`) or redeemed an owner
 * link on loopback, and holds that local session cookie. Another site's requests lose every principal in
 * `resolveAccess`.
 */
export function createAccessResolver({
	host,
	allowedHosts,
}: {
	readonly host: Host;
	readonly allowedHosts: readonly string[];
}): { readonly resolveAccess: (request: IncomingMessage, ctx: Ctx) => Promise<RequestAccess | undefined> } {
	const authenticate = async (
		request: IncomingMessage,
		origin: RequestOrigin,
		ctx: Ctx,
	): Promise<P2Principal | undefined> => {
		let authenticated: P2Principal | undefined;
		for (const authenticator of (await host.registry(Authenticators, ctx)).value.values()) {
			const principal = await authenticator(request, origin, ctx);
			if (isOwner(principal)) return principal;
			authenticated ??= principal;
		}
		return authenticated;
	};
	const credentialAccess = async (request: IncomingMessage, ctx: Ctx): Promise<RequestAccess | undefined> => {
		for (const resolve of (await host.registry(RequestResolvers, ctx)).value.values()) {
			const access = resolve(request, ctx);
			if (
				access?.principal === undefined &&
				(access?.origin.relayUser !== undefined || access?.origin.relayGuest !== undefined)
			)
				return { principal: await authenticate(request, access.origin, ctx), origin: access.origin };
			if (access !== undefined) return access;
		}
		const origin = requestOrigin(request, allowedHosts);
		if (origin === undefined) return undefined;
		return { principal: await authenticate(request, origin, ctx), origin };
	};
	/**
	 * A browser request another site made (Fetch Metadata: cross-site, or same-site such as a page on another local
	 * port, whose cookies SameSite does not separate) gets no principal from any credential: no fetch, module, upload
	 * or WebSocket of a foreign page can read or drive p2 with the owner's or a guest's cookie. Only a top-level
	 * navigation to an app page authenticates, so links into p2 open it normally. Radius-relayed requests are
	 * authenticated per channel by Radius (and framed by its shell), not by browser cookies; requests without Fetch
	 * Metadata (the TUI, scripts) are unaffected.
	 */
	const resolveAccess = async (request: IncomingMessage, ctx: Ctx): Promise<RequestAccess | undefined> => {
		const access = await credentialAccess(request, ctx);
		if (
			access?.principal !== undefined &&
			access.origin.relayShellOrigin === undefined &&
			foreignBrowserRequest(request) &&
			!pageNavigation(request)
		)
			return { ...access, principal: undefined };
		return access;
	};
	return { resolveAccess };
}

/** The request handler's dependencies, all captured where the server starts. */
export type RequestHandlerParts = {
	readonly nonce: string;
	readonly web: ReturnType<typeof createWeb> | undefined;
	readonly host: Host;
	readonly resolveAccess: (request: IncomingMessage, ctx: Ctx) => Promise<RequestAccess | undefined>;
	readonly watcher: ReturnType<typeof devControl> | undefined;
	/** Running under the npm run dev supervisor. */
	readonly supervised: boolean;
	readonly execute: (command: DevCommand) => Promise<DevResult>;
	readonly getTuiBundle: () => Promise<TuiBundle>;
	/** The current plugin selection (a reload replaces it). */
	readonly plugins: () => readonly string[];
};

/** The server's HTTP request handler (`http.on("request")`). */
export function createRequestHandler({
	nonce,
	web,
	host,
	resolveAccess,
	watcher,
	supervised,
	execute,
	getTuiBundle,
	plugins,
}: RequestHandlerParts): (request: IncomingMessage, response: ServerResponse) => void {
	return (request: IncomingMessage, response: ServerResponse): void => {
		response.setHeader("Cache-Control", "no-store");
		response.setHeader("X-Content-Type-Options", "nosniff");
		response.setHeader("Referrer-Policy", "no-referrer");
		// Nothing frames the app (a response with its own CSP, e.g. an artifact preview, sets its own frame-ancestors).
		response.setHeader("Content-Security-Policy", contentSecurityPolicy(nonce, undefined));
		response.setHeader("X-Frame-Options", "DENY");
		const path = new URL(request.url ?? "/", "http://localhost").pathname;
		void host
			.root(async (ctx) => {
				const access = await resolveAccess(request, ctx);
				if (access !== undefined) {
					response.setHeader("Content-Security-Policy", contentSecurityPolicy(nonce, access.origin));
					// The Radius shell frames the relayed UI; X-Frame-Options cannot name another origin.
					if (access.origin.relayShellOrigin !== undefined) response.removeHeader("X-Frame-Options");
				}
				if (access === undefined || !sameOrigin(request, access.origin)) {
					response.writeHead(403, { "Content-Type": "text/plain" });
					response.end(access === undefined ? "Localhost only" : "Invalid origin");
					return;
				}
				const { principal, origin } = access;
				// Unauthenticated readiness (Nycode Mobile's /health, polled by launchers); known Hosts only.
				if (path === "/health" && (request.method === "GET" || request.method === "HEAD")) {
					response.writeHead(200, { "Content-Type": "application/json" });
					response.end(request.method === "HEAD" ? undefined : JSON.stringify({ ok: true, name: "p2" }));
					return;
				}
				// The installable app's public files (web.ts `PUBLIC_FILES`), for home screens that fetch them without
				// cookies (same-origin, or without browser site headers). Not for another site's page: an image there
				// loading p2's icon would tell it a p2 runs at that address (on localhost above all).
				if (
					web !== undefined &&
					isPublicFile(path) &&
					(request.method === "GET" || request.method === "HEAD") &&
					!foreignBrowserRequest(request)
				)
					return web.handle(request, response);
				if (path === "/__p2_dev") {
					if (!isOwner(principal) || (request.method === "POST" && !fromOrigin(request, origin))) {
						response.writeHead(403);
						response.end();
					} else if (request.method === "POST") {
						try {
							const command = await readDevCommand(request);
							// A supervised restart stops this server before the supervisor answers, which cancels this request
							// (the client saw an empty 500). Answer first; the outcome arrives as the supervisor's dev notice.
							if (command.action === "restart" && watcher && supervised) {
								sendJson(response, 202, { ok: true, message: "Restarting server" });
								void execute(command);
								return;
							}
							const result = await execute(command);
							sendJson(response, result.ok ? 200 : 409, result);
						} catch {
							sendJson(response, 400, { ok: false, message: "Dev command failed" });
						}
					} else {
						sendJson(
							response,
							200,
							watcher ? { ...watcher.status(), hasLogs: plugins().includes("logs") } : null,
						);
					}
					return;
				}
				if (path === "/__p2_tui" || /^\/__p2_tui\/[a-f0-9]{64}\.mjs$/.test(path)) {
					if (
						(isOwner(principal) || isGuest(principal)) &&
						(request.method === "GET" || request.method === "HEAD")
					) {
						const bundle = await getTuiBundle();
						const tui = tuiManifest(bundle);
						if (path !== "/__p2_tui" && path !== tui.bundle) {
							response.writeHead(404);
							response.end();
							return;
						}
						const manifest = path === "/__p2_tui";
						response.writeHead(200, {
							"Content-Type": manifest ? "application/json" : "text/javascript; charset=utf-8",
						});
						response.end(request.method === "HEAD" ? undefined : manifest ? JSON.stringify(tui) : bundle.source);
						return;
					}
					if (isGuest(principal)) {
						response.writeHead(403);
						response.end();
					} else signIn(request, response, 401);
					return;
				}
				const route = findRoute((await host.registry(Routes, ctx)).value, request.method ?? "GET", path);
				if (route !== undefined) return route(request, response, { principal, origin }, ctx);
				// An owner loading the app may get renewed cookies (a local session in use does not expire).
				if (isOwner(principal) && (request.method === "GET" || request.method === "HEAD") && isAppPage(path)) {
					const cookies = [...(await host.registry(PageCookies, ctx)).value.values()].flatMap(
						(cookie) => cookie(request, { principal, origin }) ?? [],
					);
					if (cookies.length) response.setHeader("Set-Cookie", cookies);
				}
				if (isOwner(principal) || (isGuest(principal) && (await web?.guestMayLoad(request, principal)))) {
					if (web !== undefined)
						return web.handle(request, response, { principal, shellOrigin: origin.relayShellOrigin });
					response.writeHead(404, { "Content-Type": "text/plain" });
					response.end("Not found");
					return;
				}
				if (isGuest(principal)) {
					response.writeHead(403, { "Content-Type": "text/plain" });
					response.end("Forbidden");
					return;
				}
				request.resume();
				// A Radius user or guest is signed in already; owner sign-in is not for them.
				if (origin.relayUser !== undefined || origin.relayGuest !== undefined) {
					response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
					response.end("Nothing on this brain is shared with you. Ask its owner for a share link.\n");
					return;
				}
				// A link from another site may arrive without the owner's cookie (Chrome launching an installed app sent
				// none): the page loads itself once more from this origin, which sends it.
				signIn(request, response, 401, { reload: foreignBrowserRequest(request) && pageNavigation(request) });
			}, BACKGROUND_CONTEXT)
			.catch((error: unknown) => {
				console.error("p2 server: request failed", error);
				if (!response.headersSent) response.writeHead(500, { "Content-Type": "text/plain" });
				response.end();
			});
	};
}
