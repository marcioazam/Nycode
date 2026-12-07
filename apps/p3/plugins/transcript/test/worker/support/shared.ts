// Fixture values and conversation-text extraction shared by the transcript worker tests.

import { fileURLToPath } from "node:url";
import type { P3Principal } from "@nycode/p3/v1";
import type { ConversationView } from "@nycode/p3/v1/worker";

export const SESSION = "s1";

/** Every member of the transcript: the owner has every tick of the session. */
export const ALL = ["view", "entries", "send", "stop"] as const;
/** The owner, as the stand-ins answer for them (every tick of the session). */
export const OWNER: P3Principal = { kind: "person", id: "owner", name: "Owner" };
export const ALICE: P3Principal = { kind: "person", id: "alice", name: "Alice" };

/** The transcript plugin's root. */
export const PLUGIN = fileURLToPath(new URL("../../../", import.meta.url));

/** One macrotask: lets the follower's asynchronous continuations run in order. */
export const turn = () => new Promise<void>((resolve) => setImmediate(resolve));

/** The texts of the view's entries: each entry's `data.text` or its model message's text. */
export function texts(view: unknown): string[] {
	const entries = (view as ConversationView | null)?.entries ?? [];
	return entries.flatMap((entry) => {
		const message = entry.model?.[0];
		if (message === undefined || message.role === "system") return [];
		const content = message.content;
		return [
			typeof content === "string"
				? content
				: content.map((part) => (part.type === "text" ? part.text : "")).join(""),
		];
	});
}

export function textsOf(view: unknown) {
	return (
		(view as ConversationView | null)?.entries
			.map((e) => e.model?.[0]?.content)
			.flatMap((s) =>
				typeof s === "string" ? [s] : (s ?? []).flatMap((p) => (p.type === "text" ? [p.text] : [])),
			) ?? []
	);
}
