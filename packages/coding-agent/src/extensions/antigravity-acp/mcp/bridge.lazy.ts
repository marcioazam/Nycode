/** Loads the MCP bridge (MCP SDK, zod: ~25 ms at startup) on the first provider turn that exposes tools. */
export const loadPiMcpBridge = () => import("./bridge.ts");
