// Child process of modes/sdk.e2e.test.ts: drives the built SDK (dist/index.js) the way an embedding host would and
// prints one JSON record per line on stdout. Argument: a JSON object {dist, cwd, agentDir, provider, modelId, prompts}.
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const options = JSON.parse(process.argv[2] ?? "{}");
const sdk = await import(pathToFileURL(options.dist).href);
const emit = (record) => process.stdout.write(`${JSON.stringify(record)}\n`);

const modelRuntime = await sdk.ModelRuntime.create({
	authPath: join(options.agentDir, "auth.json"),
	modelsPath: join(options.agentDir, "models.json"),
});
const model = modelRuntime.getModel(options.provider, options.modelId);
emit({ kind: "model", found: model !== undefined });

const { session, modelFallbackMessage } = await sdk.createAgentSession({
	cwd: options.cwd,
	agentDir: options.agentDir,
	modelRuntime,
	sessionManager: sdk.SessionManager.inMemory(),
	...(model ? { model } : {}),
});
emit({ kind: "session", model: session.model ? `${session.model.provider}/${session.model.id}` : null, modelFallbackMessage });
session.subscribe((event) => {
	if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
		emit({ kind: "delta", text: event.assistantMessageEvent.delta });
	}
});
let code = 0;
try {
	for (const prompt of options.prompts) {
		await session.prompt(prompt);
		emit({ kind: "answer", text: session.getLastAssistantText() ?? null });
	}
} catch (error) {
	emit({ kind: "error", message: error instanceof Error ? error.message : String(error) });
	code = 3;
} finally {
	session.dispose();
}
process.exitCode = code;
