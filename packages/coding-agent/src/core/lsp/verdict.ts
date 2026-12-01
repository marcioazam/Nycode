// What LSP diagnostics really say about a file (experimental.lspV2). "No diagnostics" used to read as clean even when
// the server was still starting, never opened the file, had none for that language, ran out of time or failed; each of
// those is now named, so the model never mistakes silence for a clean build.

export type DiagnosticVerdict =
	| { readonly kind: "clean" }
	| { readonly kind: "errors"; readonly count: number }
	| { readonly kind: "cold"; readonly server: string }
	| { readonly kind: "no_server" }
	| { readonly kind: "not_opened"; readonly server: string }
	| { readonly kind: "degraded"; readonly budgetMs: number }
	| { readonly kind: "failed"; readonly server: string; readonly message: string };

/** The one-line notice for a verdict that is not a plain result; undefined for clean and errors (listed as they are). */
export function verdictLine(verdict: DiagnosticVerdict, file: string): string | undefined {
	switch (verdict.kind) {
		case "clean":
		case "errors":
			return undefined;
		case "cold":
			return `[LSP verdict=cold: ${verdict.server} has not published diagnostics for ${file} yet; do not read this as clean]`;
		case "no_server":
			return `[LSP verdict=no_server: no language server is configured for ${file}; diagnostics are unknown]`;
		case "not_opened":
			return `[LSP verdict=not_opened: ${verdict.server} has not opened ${file}; edit it or call an lsp_* tool on it first]`;
		case "degraded":
			return `[LSP verdict=degraded: no answer within ${verdict.budgetMs}ms; diagnostics will follow when the server answers]`;
		case "failed":
			return `[LSP verdict=failed: ${verdict.server}: ${verdict.message}]`;
	}
}
