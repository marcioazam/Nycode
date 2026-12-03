// HTTP routes and failing wraps, reloads and close, mounting.

import { describe, expect, it } from "vitest";
import type { Ctx } from "../../../../src/host/index.ts";
import { HttpFailure } from "../../../../src/node/http/index.ts";
import { context, contributing, send, served } from "../support.ts";
import { LOOPBACK, loopback, whoami } from "./http-test-support.ts";

describe("routes and wraps failing", () => {
	it("answers a throwing route 500 without its message, a throwing wrap 500 naming its plugin, an HttpFailure its status", async () => {
		const server = await served({
			"@app/a": contributing({
				routes: {
					"GET /throws": {
						public: true,
						handler: async () => {
							throw new Error("secret");
						},
					},
					"GET /failure": {
						public: true,
						handler: async () => {
							throw new HttpFailure(422, "no");
						},
					},
				},
			}),
			"@app/b": contributing({
				routes: { "GET /wrapped": { public: true, handler: async () => ({ kind: "json", value: 1 }) } },
				wraps: [
					{
						name: "broken",
						phase: "headers",
						wrap: async () => {
							throw new Error("wrap");
						},
					},
				],
			}),
		});
		const thrown = await send(server.port, "GET", "/throws");
		expect([thrown.status, thrown.body.toString()]).toEqual([500, "Internal Server Error"]);
		expect((await send(server.port, "GET", "/failure")).status).toBe(422);
		expect((await send(server.port, "GET", "/wrapped")).status).toBe(500);
		expect(server.errors).toMatchObject([
			{ kind: "route_failed", pattern: "GET /throws", plugin: "@app/a", error: { message: "secret" } },
			{ kind: "wrap_failed", name: "broken", plugin: "@app/b", error: { message: "wrap" } },
		]);
		await server.close();
	});

	it("runs wraps outermost first around the route, in its request's scope", async () => {
		const order: string[] = [];
		const server = await served({
			"@app/a": contributing({
				routes: {
					"GET /r": {
						public: true,
						handler: async (_request, ctx) => {
							order.push(`route as ${ctx.principal?.kind ?? "anonymous"}`);
							return { kind: "json", value: 1 };
						},
					},
				},
				wraps: [
					{
						name: "inner",
						phase: "transform",
						wrap: async (request, next) => {
							order.push("transform");
							return next(request);
						},
					},
					{
						name: "outer",
						phase: "observe",
						wrap: async (request, next) => {
							order.push("observe");
							const response = await next(request);
							return { ...response, headers: { "X-Observed": "1" } };
						},
					},
				],
			}),
		});
		const answer = await send(server.port, "GET", "/r", { headers: { "x-principal": "owner" } });
		expect([order, answer.headers["x-observed"]]).toEqual([["observe", "transform", "route as owner"], "1"]);
		await server.close();
	});
});

describe("reloads and close", () => {
	it("a reload swapping a route leaves a running request on the old router; the next uses the new one", async () => {
		const gate = Promise.withResolvers<void>();
		const entered = Promise.withResolvers<void>();
		const old = contributing({
			routes: {
				"GET /v": {
					public: true,
					handler: async () => {
						entered.resolve();
						await gate.promise;
						return { kind: "html", body: "old" };
					},
				},
			},
		});
		const server = await served({ "@app/v": old });
		const running = send(server.port, "GET", "/v");
		// The request is inside the old router when the reload starts: under load it could otherwise still be on its way.
		await entered.promise;
		const next = contributing({
			routes: { "GET /v": { public: true, handler: async () => ({ kind: "html", body: "new" }) } },
		});
		await server.host.reload(server.facets({ "@app/v": next }), context);
		expect((await send(server.port, "GET", "/v")).body.toString()).toBe("new");
		gate.resolve();
		expect((await running).body.toString()).toBe("old");
		await server.close();
	});

	it("close refuses new requests (503), waits for running ones up to closeTimeout, then seals them (503)", async () => {
		let sealed: AbortSignal | undefined;
		const quickEntered = Promise.withResolvers<void>();
		const quickGate = Promise.withResolvers<void>();
		const stuckEntered = Promise.withResolvers<void>();
		const server = await served(
			{
				"@app/slow": contributing({
					routes: {
						"GET /quick": {
							public: true,
							handler: async () => {
								quickEntered.resolve();
								await quickGate.promise;
								return { kind: "html", body: "done" };
							},
						},
						"GET /stuck": {
							public: true,
							handler: async (_request, ctx: Ctx) => {
								sealed = ctx.abortSignal;
								stuckEntered.resolve();
								return new Promise(() => {});
							},
						},
					},
				}),
			},
			{ config: { listen: { host: "127.0.0.1", port: 0 }, closeTimeout: 1_000 } },
		);
		const quick = send(server.port, "GET", "/quick");
		const stuck = send(server.port, "GET", "/stuck");
		// Both are running when close begins: under load a request could otherwise still be on its way and be refused.
		await Promise.all([quickEntered.promise, stuckEntered.promise]);
		const closing = server.http.close(context);
		expect((await server.http.fetch(loopback("/quick"), LOOPBACK)).status).toBe(503);
		// The running request finishes only now, well inside closeTimeout, whatever the load.
		quickGate.resolve();
		expect((await quick).body.toString()).toBe("done");
		await closing;
		expect(sealed?.aborted).toBe(true);
		await server.host.close(context);
		expect((await stuck).status).toBe(503);
		await expect(send(server.port, "GET", "/quick")).rejects.toThrow();
	});

	// Astra's build review: a request authenticating when close began ran its route afterwards.
	it("never runs a route for a request still authenticating when close sealed it", async () => {
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		let calls = 0;
		const server = await served(
			{
				"@app/r": contributing({
					routes: {
						"GET /": {
							public: true,
							handler: async () => {
								calls++;
								return { kind: "json", value: 1 };
							},
						},
					},
				}),
			},
			{
				config: { listen: { host: "127.0.0.1", port: 0 }, closeTimeout: 20 },
				authenticate: async () => {
					entered.resolve();
					await gate.promise;
					return { kind: "owner" };
				},
			},
		);
		const answer = server.http.fetch(loopback("/"), LOOPBACK);
		await entered.promise;
		await server.http.close(context);
		gate.resolve();
		expect([(await answer).status, calls]).toEqual([503, 0]);
		await server.close();
	});
});

describe("mounting", () => {
	it("without a connection a request is never local", async () => {
		const server = await served({ "@app/who": whoami }, { config: { listen: undefined } });
		expect((await server.http.fetch(loopback("/whoami"))).status).toBe(403);
		await server.close();
	});
});
