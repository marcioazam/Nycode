import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	accountsConfigPath,
	emptyMeta,
	labelProblem,
	nextAccountId,
	readAccounts,
	resolveRef,
	writeAccounts,
} from "../../src/extensions/accounts/config.ts";

describe("accounts/config", () => {
	let dir: string;
	let path: string;
	let prevAgentDir: string | undefined;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "nycode-accounts-config-"));
		path = join(dir, "multi-accounts.json");
		prevAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
	});

	afterEach(() => {
		if (prevAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
		else process.env.NYCODE_CODING_AGENT_DIR = prevAgentDir;
		rmSync(dir, { recursive: true, force: true });
	});

	it("resolves accountsConfigPath under NYCODE_CODING_AGENT_DIR", () => {
		process.env.NYCODE_CODING_AGENT_DIR = dir;
		expect(accountsConfigPath()).toBe(join(dir, "multi-accounts.json"));
	});

	it("returns empty accounts and no problems when the file does not exist", () => {
		expect(readAccounts(path)).toEqual({ accounts: {}, meta: emptyMeta(), problems: [] });
	});

	it("reports invalid JSON and non-object root values", () => {
		writeFileSync(path, "{not json");
		const invalid = readAccounts(path);
		expect(invalid.accounts).toEqual({});
		expect(invalid.meta).toEqual(emptyMeta());
		expect(invalid.problems[0]).toMatch(/not valid JSON/);

		writeFileSync(path, "[]");
		const nonObj = readAccounts(path);
		expect(nonObj.problems[0]).toMatch(/must be an object/);
	});

	it("deduplicates valid ids and reports malformed entries", () => {
		writeFileSync(path, JSON.stringify({ anthropic: ["anthropic2", "anthropic2", "bad", "anthropic1"], x: "y" }));
		const parsed = readAccounts(path);
		expect(parsed.accounts).toEqual({ anthropic: ["anthropic2"] });
		expect(parsed.problems).toHaveLength(3);
	});

	it("reads v1 format without $meta and leaves the file untouched (AC2)", () => {
		const v1 = '{"anthropic":["anthropic2","anthropic3"],"antigravity-acp":["antigravity-acp2"]}';
		writeFileSync(path, v1);
		expect(readAccounts(path)).toEqual({
			accounts: { anthropic: ["anthropic2", "anthropic3"], "antigravity-acp": ["antigravity-acp2"] },
			meta: emptyMeta(),
			problems: [],
		});
		expect(readFileSync(path, "utf-8")).toBe(v1);
	});

	it("round-trips accounts and $meta via atomic write and omits empty $meta", () => {
		const meta = { labels: { anthropic2: "trabalho" }, disabled: ["anthropic3"], pools: ["anthropic"] };
		writeAccounts(path, { anthropic: ["anthropic2", "anthropic3"] }, meta);
		expect(JSON.parse(readFileSync(path, "utf-8")).anthropic).toEqual(["anthropic2", "anthropic3"]);
		expect(readAccounts(path)).toEqual({
			accounts: { anthropic: ["anthropic2", "anthropic3"] },
			meta,
			problems: [],
		});

		writeAccounts(path, { anthropic: ["anthropic2"] }, emptyMeta());
		expect(JSON.parse(readFileSync(path, "utf-8")).$meta).toBeUndefined();
	});

	it("creates missing parent directories on writeAccounts", () => {
		const nested = join(dir, "nested", "sub", "multi-accounts.json");
		writeAccounts(nested, { anthropic: ["anthropic2"] }, emptyMeta());
		expect(readAccounts(nested).accounts).toEqual({ anthropic: ["anthropic2"] });
	});

	it("validates $meta structure and fields", () => {
		writeFileSync(
			path,
			JSON.stringify({ anthropic: [], $meta: { labels: { anthropic2: "Bad Label" }, disabled: "x", pools: [1] } }),
		);
		expect(readAccounts(path).problems).toHaveLength(3);

		writeFileSync(path, JSON.stringify({ $meta: [] }));
		expect(readAccounts(path).problems[0]).toMatch(/must be an object/);

		writeFileSync(path, JSON.stringify({ $meta: { labels: [] } }));
		expect(readAccounts(path).problems[0]).toMatch(/\$meta\.labels must be an object/);
	});

	it("reports unknown keys under $meta so edits never drop them silently", () => {
		writeFileSync(
			path,
			JSON.stringify({
				anthropic: ["anthropic2"],
				$meta: { labels: { anthropic2: "work" }, future: true, extra: 1 },
			}),
		);
		const parsed = readAccounts(path);
		expect(parsed.accounts).toEqual({ anthropic: ["anthropic2"] });
		expect(parsed.meta).toEqual({ labels: { anthropic2: "work" }, disabled: [], pools: [] });
		expect(parsed.problems).toEqual(["$meta.future is unknown", "$meta.extra is unknown"]);
	});

	it("picks the lowest free account id skipping existing and taken ids", () => {
		expect(nextAccountId("anthropic", { anthropic: ["anthropic2"] }, (id) => id === "anthropic3")).toBe("anthropic4");
		expect(nextAccountId("anthropic", {}, () => false)).toBe("anthropic2");
	});

	it("validates labels with labelProblem and resolves references with resolveRef", () => {
		const meta = { labels: { anthropic2: "trabalho" }, disabled: ["anthropic3"], pools: ["anthropic"] };
		const ids = ["anthropic", "anthropic2", "anthropic3"];

		expect(labelProblem("anthropic", "anthropic3", "pessoal", ids, meta)).toBeUndefined();
		expect(labelProblem("anthropic", "anthropic3", "trabalho", ids, meta)).toMatch(/já nomeia anthropic2/);
		expect(labelProblem("anthropic", "anthropic2", "trabalho", ids, meta)).toBeUndefined();
		expect(labelProblem("anthropic", "anthropic3", "anthropic7", ids, meta)).toMatch(/id de conta/);
		expect(labelProblem("anthropic", "anthropic3", "anthropic", ids, meta)).toMatch(/id de conta/);
		expect(labelProblem("anthropic", "anthropic3", "Caps", ids, meta)).toMatch(/não é um nome válido/);

		expect(resolveRef("trabalho", ids, meta)).toEqual(["anthropic2"]);
		expect(resolveRef("anthropic3", ids, meta)).toEqual(["anthropic3"]);
		expect(resolveRef("nada", ids, meta)).toEqual([]);
	});
});
