// cross-session: opt-in local messaging between Nycode sessions over a unix socket in $XDG_RUNTIME_DIR/nycode-socks.
// Observable without a second client: the private socket directory, the session's metadata and socket, their removal
// on exit; list_agents and send_message, found through tool_search, between two sessions of one runtime dir.
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { waitFor } from "../../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall } from "../../support/fake-llm.ts";
import { startRpc } from "../../support/rpc.ts";
import { createSandbox, type Sandbox } from "../../support/sandbox.ts";
import { toolEnds } from "../helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

/** A runtime dir of its own, so the session's socket directory is not shared with the developer's. */
const env = () => {
	mkdirSync(join(box.root, "run"), { mode: 0o700 }); // the extension creates nycode-socks in it, not the runtime dir
	return { XDG_RUNTIME_DIR: join(box.root, "run") };
};
const socks = () => join(box.root, "run", "nycode-socks");
const files = (): string[] => {
	try {
		return readdirSync(socks()).sort();
	} catch {
		return [];
	}
};

describe("cross-session", () => {
	test("E2-45 disabled by default: no socket directory, no socket", async () => {
		box = createSandbox({ llm });
		const rpc = startRpc(box, [], env());
		try {
			await rpc.request({ type: "get_state" });
			expect(files()).toEqual([]);
		} finally {
			await rpc.close();
		}
	});

	test("E2-46 crossSession.enabled: a private socket and metadata name the session; both go when it exits", async () => {
		box = createSandbox({ llm, settings: { crossSession: { enabled: true } } });
		const rpc = startRpc(box, [], env());
		try {
			const state = await rpc.request({ type: "get_state" });
			const sessionId = (state.data as { sessionId: string }).sessionId;
			await waitFor("the socket and metadata", () => files().some((f) => f.endsWith(".meta.json")));
			expect(statSync(socks()).mode & 0o777).toBe(0o700);
			const meta = files().find((f) => f.endsWith(".meta.json")) as string;
			const sock = files().find((f) => f.endsWith(".sock")) as string;
			expect(sock).toContain(sessionId);
			expect(statSync(join(socks(), sock)).mode & 0o777).toBe(0o600);
			expect(JSON.parse(readFileSync(join(socks(), meta), "utf8"))).toMatchObject({
				sessionId,
				cwd: box.work,
				pid: rpc.proc.child.pid,
				state: "idle",
				crossSessionInbound: "hold", // the default with a UI (rpc); -p would refuse
			});
		} finally {
			await rpc.close();
		}
		expect(files().filter((f) => f.endsWith(".sock") || f.endsWith(".meta.json"))).toEqual([]);
	});

	test("E2-47 crossSessionInbound is reported as set", async () => {
		box = createSandbox({ llm, settings: { crossSession: { enabled: true, crossSessionInbound: "refuse" } } });
		const rpc = startRpc(box, [], env());
		try {
			await waitFor("the metadata", () => files().some((f) => f.endsWith(".meta.json")));
			const meta = files().find((f) => f.endsWith(".meta.json")) as string;
			expect(JSON.parse(readFileSync(join(socks(), meta), "utf8")).crossSessionInbound).toBe("refuse");
		} finally {
			await rpc.close();
		}
	});

	// Defect found by this suite (BUG-H): the factory read the settings while extensions load, when getSettings() still
	// throws, so list_agents and send_message were never registered although the socket above was served.
	test("E2-49 crossSession.enabled registers list_agents, which lists this session", async () => {
		box = createSandbox({ llm, settings: { crossSession: { enabled: true } } });
		const rpc = startRpc(box, ["--tools", "+tool_search"], env());
		try {
			llm.script(
				toolCall("tool_search", { query: "local nycode sessions cross-session messaging" }),
				toolCall("list_agents", {}),
				reply("LISTED"),
			);
			const [, listed] = toolEnds(await rpc.prompt("who is there?"));
			expect(listed).toMatchObject({ name: "list_agents", isError: false });
			expect(listed?.text).toContain(box.work);
		} finally {
			await rpc.close();
		}
	});

	test("E2-50 send_message reaches another session, whose model gets it as an untrusted turn of its own", async () => {
		box = createSandbox({ llm, settings: { crossSession: { enabled: true, crossSessionInbound: "accept" } } });
		const runtime = env();
		const receiver = startRpc(box, [], runtime);
		// --bypass: the permission prompt for send_message is not under test here.
		const sender = startRpc(box, ["--tools", "+tool_search", "--bypass"], runtime);
		const inbound = (body: unknown): boolean => JSON.stringify(body).includes("<cross-session-message");
		try {
			const state = await receiver.request({ type: "get_state" });
			const to = (state.data as { sessionId: string }).sessionId;
			await waitFor("the receiver's socket", () => files().some((f) => f.endsWith(".sock") && f.includes(to)));
			llm.route((request) => (!request.background && inbound(request.body) ? reply("RECEIVED") : undefined));
			llm.script(
				toolCall("tool_search", { query: "send a message to another local nycode session" }),
				toolCall("send_message", { to, message: "E2E-CROSS-PING" }),
				reply("SENT"),
			);
			const [, sent] = toolEnds(await sender.prompt("ping the other session"));
			expect(sent).toMatchObject({ name: "send_message", isError: false });
			expect(JSON.parse(sent?.text ?? "{}")).toMatchObject({ status: "accepted" });
			await receiver.proc.waitForRecord("the receiver's own turn", (r) => r.type === "agent_settled");
			const turn = JSON.stringify(llm.turns().find((t) => inbound(t.body))?.body);
			expect(turn).toContain("E2E-CROSS-PING");
			expect(turn).toContain('human_approved=\\"false\\"');
		} finally {
			await sender.close();
			await receiver.close();
		}
	});
});
