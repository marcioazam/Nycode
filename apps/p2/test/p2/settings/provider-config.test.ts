import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createModels } from "@nycode/ai";
import { ModelConfig } from "../../../plugins/models/config/model-config.ts";
import { applyModelConfig } from "../../../plugins/models/config/provider-config.ts";

test("authHeader deduplicates a configured authorization header case-insensitively", async () => {
	const dir = await mkdtemp(join(tmpdir(), "p2-provider-config-"));
	try {
		const path = join(dir, "models.json");
		await writeFile(
			path,
			JSON.stringify({
				providers: {
					custom: {
						baseUrl: "https://example.test/v1",
						api: "openai-completions",
						apiKey: "secret-key",
						authHeader: true,
						headers: {
							authorization: "Bearer stale",
							"X-Custom": "one",
						},
						models: [{ id: "m1" }],
					},
				},
			}),
		);
		const models = createModels();
		const config = await ModelConfig.load(path);
		assert.equal(config.getError(), undefined);
		applyModelConfig(models, config);
		const resolved = await models.getAuth("custom");
		assert.ok(resolved);
		const headers = resolved.auth.headers ?? {};
		const authKeys = Object.keys(headers).filter((key) => key.toLowerCase() === "authorization");
		assert.equal(authKeys.length, 1, `expected one authorization header, got ${JSON.stringify(headers)}`);
		assert.equal(headers[authKeys[0]!], "Bearer secret-key");
		assert.equal(headers["X-Custom"], "one");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
