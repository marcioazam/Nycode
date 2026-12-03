// The storage conformance suite run against JsonlStorage, fresh and across reopen.

import { registerStorageConformance } from "@nycode/durable/testing";
import { describe, expect, it } from "vitest";
import { NodeExecutionEnv } from "../../../src/env/node.ts";
import { JsonlStorage } from "../../../src/storage/jsonl/index.ts";
import { context, createStorage, ReopeningStorage, tempDirectory } from "./jsonl-test-support.ts";

registerStorageConformance({ describe, expect, it }, "JsonlStorage", async (use) => use(await createStorage()));

registerStorageConformance({ describe, expect, it }, "JsonlStorage across reopen", async (use) => {
	const directory = await tempDirectory("nycode-durable-jsonl-conformance-");
	const current = await JsonlStorage.open(directory, new NodeExecutionEnv({ cwd: directory }), context);
	const storage = new ReopeningStorage(current, directory);
	try {
		await use(storage);
	} finally {
		await storage.close(context);
	}
});
