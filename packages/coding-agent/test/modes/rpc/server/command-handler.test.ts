// get_last_assistant_text answers { text: null } when there is no assistant text: the wire type and
// docs/rpc-commands.md say null, and an undefined field vanishes from the JSON line (B3, docs/specs/0013).
// set_steering_mode and set_follow_up_mode refuse a mode outside "all" | "one-at-a-time" (wire input).
import { expect, test, vi } from "vitest";
import type { AgentSession } from "../../../../src/core/agent-session/agent-session.ts";
import type { RpcCommand } from "../../../../src/modes/rpc/rpc-types.ts";
import {
	createRpcCommandHandler,
	type RpcCommandHandlerDeps,
} from "../../../../src/modes/rpc/server/command-handler.ts";

function lastAssistantText(text: string | undefined) {
	const session = { getLastAssistantText: () => text } as unknown as AgentSession;
	const handle = createRpcCommandHandler({ getSession: () => session } as unknown as RpcCommandHandlerDeps);
	return handle({ id: "q", type: "get_last_assistant_text" });
}

test("answers text null when the session has no assistant text", async () => {
	expect(await lastAssistantText(undefined)).toEqual({
		id: "q",
		type: "response",
		command: "get_last_assistant_text",
		success: true,
		data: { text: null },
	});
});

test("answers the last assistant text when there is one", async () => {
	expect(await lastAssistantText("done")).toMatchObject({ success: true, data: { text: "done" } });
});

test.each([
	["set_steering_mode", "setSteeringMode"],
	["set_follow_up_mode", "setFollowUpMode"],
] as const)("%s stores a known mode and refuses an unknown one", async (type, setter) => {
	const set = vi.fn();
	const session = { [setter]: set } as unknown as AgentSession;
	const handle = createRpcCommandHandler({ getSession: () => session } as unknown as RpcCommandHandlerDeps);
	expect(await handle({ id: "a", type, mode: "all" })).toMatchObject({ command: type, success: true });
	expect(set).toHaveBeenCalledWith("all");
	const bogus = { id: "b", type, mode: "bogus" } as unknown as RpcCommand;
	expect(await handle(bogus)).toMatchObject({
		command: type,
		success: false,
		error: 'mode must be "all" or "one-at-a-time"',
	});
	expect(set).toHaveBeenCalledTimes(1);
});
