// BUG-I (docs/specs/0013-suite-e2e.md): the /cd cwd transition exists only in interactive mode, so the headless
// modes refuse it instead of reopening the session in the old cwd and reporting success.
import { describe, expect, it } from "vitest";
import type { AgentSession } from "../../src/core/agent-session/agent-session.ts";
import type { AgentSessionRuntime } from "../../src/core/agent-session/agent-session-runtime.ts";
import { headlessCommandContextActions } from "../../src/modes/command-context-actions.ts";

function setup() {
	const switched: string[] = [];
	// partial fake: switchSession is the only runtime method these actions reach here
	const runtimeHost = {
		switchSession: async (sessionPath: string) => {
			switched.push(sessionPath);
			return { cancelled: false };
		},
	} as unknown as AgentSessionRuntime;
	return { switched, actions: headlessCommandContextActions(runtimeHost, () => ({}) as AgentSession) };
}

describe("headless command-context actions", () => {
	it("refuses a /cd cwd transition and leaves the session alone", async () => {
		const { switched, actions } = setup();
		let announced = false;
		const options = {
			piSessionCwd: { cwd: "/elsewhere" },
			withSession: async () => {
				announced = true;
			},
		};
		expect(await actions.switchSession("/s.jsonl", options)).toEqual({
			cancelled: true,
			piSessionCwd: { ok: false, reason: expect.stringContaining("não está disponível neste modo") },
		});
		expect(switched).toEqual([]);
		expect(announced).toBe(false);
	});

	it("still switches to another session file", async () => {
		const { switched, actions } = setup();
		expect(await actions.switchSession("/s.jsonl")).toEqual({ cancelled: false });
		expect(switched).toEqual(["/s.jsonl"]);
	});
});
