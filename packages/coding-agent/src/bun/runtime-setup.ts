import { registerLazyBedrockProvider } from "@nycode/ai/lazy-bedrock-provider";
import { registerLazyOAuthFlows } from "@nycode/ai/lazy-oauth";
// Bun loads .wasm imports as files: embedded in compiled executables, evaluating to a readable path.
import quickjsWasmPath from "quickjs-wasi/quickjs.wasm";
import { APP_NAME, setEmbeddedQuickJSWasmPath } from "../config.ts";

process.title = APP_NAME;
process.emitWarning = (() => {}) as typeof process.emitWarning;
// Literal dynamic imports: Bun embeds each OAuth flow and the Bedrock implementation (with the AWS SDK) and evaluates
// it on first use, like the npm bundle's lazy chunks. Eager imports here cost every binary process private memory it
// never uses: 6 MiB of RssAnon in an idle interactive session (docs/perf/setup-lazy-binario-2026-12-11.md).
registerLazyOAuthFlows();
registerLazyBedrockProvider();
setEmbeddedQuickJSWasmPath(quickjsWasmPath);
