import assert from "node:assert/strict";
import { test } from "vitest";
import { sanitizarExibicao, sanitizarTextoPlano } from "../../../../src/extensions/_shared/ui/a11y.ts";

test("tira OSC 52 e C0, e conserva SGR de realce", () => {
	const osc = "nome\u001b]52;c;c2VjcmV0bw==\u0007fim";
	assert.equal(sanitizarExibicao(osc), "nomefim");
	assert.equal(sanitizarExibicao("a\u001b[2Jb"), "ab");
	assert.equal(sanitizarExibicao("\u001b[38;5;81mok\u001b[0m"), "\u001b[38;5;81mok\u001b[0m");
	assert.equal(sanitizarExibicao("x\u0000y\u0007"), "xy");
});

test("sequências sem terminador repetidas não travam e não deixam ESC", () => {
	const ruim = "\u001b]".repeat(20000) + "\u001bP".repeat(20000);
	const t0 = performance.now();
	const out = sanitizarExibicao(ruim);
	assert.ok(performance.now() - t0 < 500);
	assert.ok(!out.includes("\u001b"));
	assert.equal(sanitizarExibicao("a\u001b]0;título\u0007b\u001bPq#0\u001b\\c"), "abc");
});

test("sanitizarTextoPlano remove SGR, OSC, DCS, CSI, C1, CR e DEL mantendo tab/newline e Unicode", () => {
	assert.equal(
		sanitizarTextoPlano(
			"olá\u001b[31mvermelho\u001b[0m\u001b]52;c;QQ==\u0007\u001b[2J\u001bPq#0\u001b\\\u009b2J\u009d0;x\u009c\r\n\t🌍\u007f",
		),
		"olávermelho\n\t🌍",
	);
	const ruim = "\u001b]".repeat(20000) + "\u001bP".repeat(20000);
	const t0 = performance.now();
	const out = sanitizarTextoPlano(ruim);
	assert.ok(performance.now() - t0 < 500);
	assert.ok(!out.includes("\u001b"));
});
