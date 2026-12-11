// A fake language server for the E2E suite: LSP over stdio (Content-Length framing), no dependencies.
// A document containing "BAD" gets one error diagnostic; hover answers with the position.
let buffer = Buffer.alloc(0);

const send = (message) => {
	const body = Buffer.from(JSON.stringify({ jsonrpc: "2.0", ...message }));
	process.stdout.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
};

const publish = (uri, text) =>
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

function handle(message) {
	const { id, method, params } = message;
	switch (method) {
		case "initialize":
			send({
				id,
				result: { capabilities: { textDocumentSync: 1, hoverProvider: true, definitionProvider: true } },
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
