// The primitive surface of p3's API v1 (`@nycode/p3/v1/primitives`): Chord's plugin surface and p3's host kinds,
// without the built-in plugins' contracts. Those contracts import this leaf instead of `/v1`, whose re-exports of
// them would otherwise make a runtime import cycle. Browser-safe: no Node module.

import { hostKind, str } from "@nycode/chord";

// Everything of Chord's root, as `/v1` re-exports it. Keeping this re-export here lets a promised contract use the
// host package without importing the `/v1` barrel in turn.
export * from "@nycode/chord";

/** The server: one per Nycode. */
export const Server = hostKind("server");

/** A session: a worker process of its own, with its own store. */
export const Session = hostKind("session", { id: str() });
