// A fake language server for the E2E suite: LSP over stdio (Content-Length framing), no dependencies.
// A document containing "BAD" gets one error diagnostic; hover answers with the position. The navigation and
// refactoring requests answer fixed, deterministic values built from the open document's text and the request.
let buffer = Buffer.alloc(0);
const docs = new Map();
const range = (line, start, end) => ({ start: { line, character: start }, end: { line, character: end } });
const sibling = (uri, name) => `${uri.slice(0, uri.lastIndexOf("/") + 1)}${name}`;
const callItem = (uri, name, line) => ({
	name,
	kind: 12,
	uri,
	range: range(line, 0, 10),
	selectionRange: range(line, 0, name.length),
});

/** The identifier under `position` in the open document, with its columns. */
function wordAt(uri, position) {
	const row = (docs.get(uri) ?? "").split("\n")[position.line] ?? "";
	for (const match of row.matchAll(/[A-Za-z_]\w*/g)) {
		if (position.character >= match.index && position.character <= match.index + match[0].length) {
			return { word: match[0], start: match.index };
		}
	}
	return undefined;
}

const send = (message) => {
	const body = Buffer.from(JSON.stringify({ jsonrpc: "2.0", ...message }));
	process.stdout.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
};

const publish = (uri, text) => {
	docs.set(uri, text);
	send({
		method: "textDocument/publishDiagnostics",
		params: {
			uri,
			diagnostics: text.includes("BAD")
				? [
						{
							range: { start: { line: 0, character: 0 }, end: { line: 0, character: 3 } },
							severity: 1,
							source: "fake-lsp",
							code: "E2E001",
							message: "LSP-FAKE-ERROR: BAD is not allowed",
						},
					]
				: [],
		},
	});
};

function handle(message) {
	const { id, method, params } = message;
	switch (method) {
		case "initialize":
			send({
				id,
				result: {
					capabilities: {
						textDocumentSync: 1,
						hoverProvider: true,
						definitionProvider: true,
						implementationProvider: true,
						typeDefinitionProvider: true,
						referencesProvider: true,
						documentSymbolProvider: true,
						renameProvider: true,
						codeActionProvider: true,
						callHierarchyProvider: true,
					},
				},
			});
			return;
		case "textDocument/didOpen":
			publish(params.textDocument.uri, params.textDocument.text);
			return;
		case "textDocument/didChange":
			publish(params.textDocument.uri, params.contentChanges.at(-1)?.text ?? "");
			return;
		case "textDocument/hover":
			send({
				id,
				result: { contents: `LSP-FAKE-HOVER line=${params.position.line} char=${params.position.character}` },
			});
			return;
		case "textDocument/definition":
			send({ id, result: [{ uri: sibling(params.textDocument.uri, "target.e2e"), range: range(4, 2, 9) }] });
			return;
		case "textDocument/implementation":
			send({ id, result: [{ uri: sibling(params.textDocument.uri, "impl.e2e"), range: range(2, 4, 8) }] });
			return;
		// A single Location, not an array: the other shape the protocol allows.
		case "textDocument/typeDefinition":
			send({ id, result: { uri: sibling(params.textDocument.uri, "types.e2e"), range: range(7, 0, 5) } });
			return;
		case "textDocument/references": {
			const uri = params.textDocument.uri;
			const uses = [{ uri, range: range(1, 0, 3) }, { uri: sibling(uri, "user.e2e"), range: range(6, 4, 7) }];
			send({ id, result: params.context.includeDeclaration ? [{ uri, range: range(0, 0, 3) }, ...uses] : uses });
			return;
		}
		case "textDocument/documentSymbol":
			send({
				id,
				result: [{ name: "fakeSymbol", kind: 12, range: range(0, 0, 5), selectionRange: range(0, 0, 10) }],
			});
			return;
		case "textDocument/rename": {
			const uri = params.textDocument.uri;
			const target = wordAt(uri, params.position);
			if (!target) {
				send({ id, error: { code: -32602, message: "LSP-FAKE-RENAME: nothing to rename here" } });
				return;
			}
			if (params.newName === "ESCAPE") {
				send({ id, result: { changes: { "file:///nonexistent-e2e/outside.e2e": [] } } });
				return;
			}
			// Every whole-word occurrence of the identifier in the open document.
			const edits = [];
			(docs.get(uri) ?? "").split("\n").forEach((row, line) => {
				for (const m of row.matchAll(new RegExp(`\\b${target.word}\\b`, "g"))) {
					edits.push({ range: range(line, m.index, m.index + target.word.length), newText: params.newName });
				}
			});
			send({ id, result: { changes: { [uri]: edits } } });
			return;
		}
		case "textDocument/codeAction":
			send({
				id,
				result: [
					{
						title: "Replace BAD with GOOD",
						kind: "quickfix",
						edit: { changes: { [params.textDocument.uri]: [{ range: range(0, 0, 3), newText: "GOOD" }] } },
					},
					{ title: "Run the fake fixer", kind: "source", command: { title: "fix", command: "fake.fix" } },
				],
			});
			return;
		case "textDocument/prepareCallHierarchy":
			send({ id, result: [callItem(params.textDocument.uri, "targetFn", 0)] });
			return;
		case "callHierarchy/incomingCalls":
			send({
				id,
				result: [{ from: callItem(params.item.uri, "callerFn", 3), fromRanges: [range(3, 0, 8)] }],
			});
			return;
		case "callHierarchy/outgoingCalls":
			send({ id, result: [{ to: callItem(params.item.uri, "calleeFn", 5), fromRanges: [range(0, 0, 8)] }] });
			return;
		case "shutdown":
			send({ id, result: null });
			return;
		case "exit":
			process.exit(0);
			return;
		default:
			if (id !== undefined) send({ id, result: null });
	}
}

process.stdin.on("data", (chunk) => {
	buffer = Buffer.concat([buffer, chunk]);
	for (;;) {
		const end = buffer.indexOf("\r\n\r\n");
		if (end < 0) return;
		const length = Number(/Content-Length: (\d+)/i.exec(buffer.subarray(0, end).toString("ascii"))?.[1]);
		if (buffer.length < end + 4 + length) return;
		handle(JSON.parse(buffer.subarray(end + 4, end + 4 + length).toString("utf8")));
		buffer = buffer.subarray(end + 4 + length);
	}
});
