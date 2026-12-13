/** Loads the LSP client (vscode-languageserver-protocol: ~7 ms at startup) on the first language-server call. */
export const loadLspClient = () => import("../client.ts");
