// A fake debug adapter for the E2E suite: DAP over stdio (Content-Length framing), no dependencies.
// It stops once after configurationDone, answers stack, variables and evaluate, and terminates on continue.
let buffer = Buffer.alloc(0);
let seq = 0;
let program = "";

const write = (message) => {
	const body = Buffer.from(JSON.stringify({ seq: ++seq, ...message }));
	process.stdout.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
};
const respond = (request, body = {}) =>
	write({ type: "response", request_seq: request.seq, success: true, command: request.command, body });
const event = (name, body = {}) => write({ type: "event", event: name, body });

function handle(request) {
	const args = request.arguments ?? {};
	switch (request.command) {
		case "initialize":
			respond(request, { supportsConfigurationDoneRequest: true });
			event("initialized");
			return;
		case "launch":
			program = args.program;
			respond(request);
			return;
		case "setBreakpoints":
			respond(request, { breakpoints: (args.breakpoints ?? []).map((bp) => ({ verified: true, line: bp.line })) });
			return;
		case "configurationDone":
			respond(request);
			event("output", { category: "stdout", output: "DAP-FAKE-PROGRAM-OUTPUT\n" });
			event("stopped", { reason: "breakpoint", threadId: 1 });
			return;
		case "threads":
			respond(request, { threads: [{ id: 1, name: "main" }] });
			return;
		case "stackTrace":
			respond(request, { stackFrames: [{ id: 7, name: "fake_main", line: 3, column: 1, source: { path: program } }] });
			return;
		case "scopes":
			respond(request, { scopes: [{ name: "Locals", variablesReference: 11, expensive: false }] });
			return;
		case "variables":
			respond(request, { variables: [{ name: "answer", value: "42", type: "int", variablesReference: 0 }] });
			return;
		case "evaluate":
			respond(request, { result: `DAP-EVAL:${args.expression}`, type: "string", variablesReference: 0 });
			return;
		case "continue":
			respond(request, { allThreadsContinued: true });
			event("terminated");
			return;
		case "disconnect":
			respond(request);
			process.exit(0);
			return;
		default:
			respond(request);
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
