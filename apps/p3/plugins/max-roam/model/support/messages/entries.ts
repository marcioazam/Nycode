// Inputs that are not a person's (browser-safe): a peer conversation's message, a main agent's task for its subagent
// and a subagent's message. Their entry kinds and data are read across plugins (attribution, search) and by both UIs
// (transcript rows).

import { num, obj, opt, type Static, str, union } from "@nycode/p3/v1";
import { guard, literal, open } from "../schema/schema.ts";

/**
 * A peer session's message (the conversations tool), as its own entry kind: the sending session and what it wrote.
 * Readers use this data; the model reads the server-written `<sender kind="session" …/>` block in front of the text.
 */
const PEER_MESSAGE_ENTRY = "p2.peer-message";
/** `origin`: the sending turn's (`originOf`), so the recipient's turn may act for the owner too. */
const PeerMessageSchema = open(
	obj({ from: open(obj({ id: str(), title: str() })), text: str(), origin: opt(literal("owner")) }),
);
export type PeerMessage = Static<typeof PeerMessageSchema>;
const isPeerMessage = guard(PeerMessageSchema);

/** The peer message an entry of kind `kind` with `data` records, if it is one. */
export const peerMessage = (kind: string, data: unknown): PeerMessage | undefined =>
	kind === PEER_MESSAGE_ENTRY && isPeerMessage(data) ? data : undefined;

/**
 * A message from a subagent, as its own entry kind: its end-of-turn report to the main agent (`answered`, `failed`), or
 * what it sent with the `team` tool (`question`, `note`) to the main agent or another subagent. Readers use this data;
 * the model reads a server-written `<sender kind="subagent" name="…"/>` block, then `[<intent>] <text>`.
 */
const AGENT_MESSAGE_ENTRY = "p2.agent-message";
const AgentMessageSchema = open(
	obj({
		from: open(obj({ name: str(), conversationId: num() })),
		intent: union([literal("answered"), literal("failed"), literal("question"), literal("note")]),
		text: str(),
		/** The origin of the subagent's turn that wrote it (`originOf`): the receiving turn may act for the owner too. */
		origin: opt(literal("owner")),
	}),
);
export type AgentMessage = Static<typeof AgentMessageSchema>;
const isAgentMessage = guard(AgentMessageSchema);

/** The subagent message an entry of kind `kind` with `data` records, if it is one. */
export const agentMessage = (kind: string, data: unknown): AgentMessage | undefined =>
	kind === AGENT_MESSAGE_ENTRY && isAgentMessage(data) ? data : undefined;
