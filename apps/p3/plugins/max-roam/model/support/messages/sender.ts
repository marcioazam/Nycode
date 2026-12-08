// The first block of every model message a person, a peer session or a subagent sends (browser-safe): `<sender
// kind="owner" name="Mario"/>`. The system prompt tells the model to attribute input by it; nothing reads it back,
// readers use the entry data.

/** A person who may write to a conversation (ported: the source imported this from principals.ts). */
export type Author = { readonly kind: "owner" | "guest"; readonly id: string; readonly name: string };
