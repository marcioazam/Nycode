// get_last_assistant_text answers { text: null } when there is no assistant text: the wire type and
// docs/rpc-commands.md say null, and an undefined field vanishes from the JSON line (B3, docs/specs/0013).
import { expect, test } from "vitest";
import type { AgentSession } from "../../../../src/core/agent-session/agent-session.ts";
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
