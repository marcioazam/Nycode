import { describe, expect, it } from "vitest";
import type { Message } from "../src/types.ts";
import { estimateMessageTokens, estimateTextTokens } from "../src/utils/estimate.ts";

const user = (content: string): Message => ({ role: "user", content, timestamp: 1 });

describe("token estimate with CJK (K11)", () => {
	it("counts a fixed 10,000-character CJK sample within 20% of 10,000 tokens", () => {
		const sample = "你好世界，今天天气很好。".repeat(1000).slice(0, 10_000);
		expect(sample.length).toBe(10_000);
		const tokens = estimateTextTokens(sample);
		expect(tokens).toBeGreaterThanOrEqual(8000);
		expect(tokens).toBeLessThanOrEqual(12_000);
		expect(estimateMessageTokens(user(sample))).toBe(tokens);
	});

	it("keeps the ASCII estimate exactly at ceil(chars / 3.5)", () => {
		const ascii = "The quick brown fox jumps over the lazy dog. ".repeat(40);
		expect(estimateTextTokens(ascii)).toBe(Math.ceil(ascii.length / 3.5));
		expect(estimateMessageTokens(user(ascii))).toBe(Math.ceil(ascii.length / 3.5));
		expect(estimateTextTokens("abcdefg", 2)).toBe(4);
	});

	it("counts each non-ASCII code point once, astral characters included, and ASCII at the ratio", () => {
		expect(estimateTextTokens("😀😀")).toBe(2);
		expect(estimateTextTokens("abcdefg你")).toBe(3);
		expect(estimateMessageTokens(user("abcdefg你好"))).toBe(4);
	});

	it("keeps accented Latin (pt-BR) at the ASCII rate and counts CJK from U+0800 at one token each", () => {
		const ptBr = "Configuração da sessão: ação, não, coração e atenção. ".repeat(20);
		expect(estimateTextTokens(ptBr)).toBe(Math.ceil(ptBr.length / 3.5));
		expect(estimateMessageTokens(user(ptBr))).toBe(Math.ceil(ptBr.length / 3.5));
		expect(estimateTextTokens("你好世界")).toBe(4);
		expect(estimateTextTokens("\u07ff\u0800")).toBe(Math.ceil(1 / 3.5) + 1);
	});

	it("memoizes per message object", () => {
		const message = user("你好 world");
		const first = estimateMessageTokens(message);
		(message as { content: string }).content = "changed ".repeat(100);
		expect(estimateMessageTokens(message)).toBe(first);
		expect(estimateMessageTokens(user("changed ".repeat(100)))).toBeGreaterThan(first);
	});
});
