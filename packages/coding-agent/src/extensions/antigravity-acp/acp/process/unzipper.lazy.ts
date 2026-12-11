/** Loads unzipper (with bluebird: ~12 ms at startup) only when a runtime install extracts an archive. */
export const loadUnzipper = () => import("unzipper");
