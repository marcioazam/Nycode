/** Loads the ACP connection (ACP SDK, zod: ~25 ms at startup) on the first provider turn or runtime validation. */
export const loadAntigravityAcpConnection = () => import("../protocol/connection.ts");
