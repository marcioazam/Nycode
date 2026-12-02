/**
 * Esforço no plano: na sessão headless de topo (`nycode -p`), raciocínio `high` só nos primeiros N turnos (ler a
 * tarefa e planejar) e o nível da sessão depois. Opt-in: harness.effortSandwich.enabled (NYCODE_EFFORT_SANDWICH=1)
 * liga; harness.effortSandwich.turns (NYCODE_EFFORT_SANDWICH_TURNS=N, padrão 1). Nível inicial >= high: nada muda.
 * harness.effortSandwich.escalateAfter (NYCODE_EFFORT_ESCALATE_AFTER=N, padrão 0 = desligado), com ou sem o sanduíche:
 * `high` enquanto houver N checagens (`isCheckCommand` do completion-gate) falhas seguidas; a que passa zera.
 * Medição e contrato: docs/specs/0009-effort-sandwich.md.
 * Reverter: apagar este diretório (e as linhas dele em docs/specs/0005-core-scope.md).
 */
import { getAgentDir } from "../../config.ts";
import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { SettingsManager } from "../../core/settings-manager.ts";
import { isCheckCommand } from "../completion-gate/index.ts";
import { isTopLevelHeadless } from "../headless-lean/index.ts";

const ORDER = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

/** Nível desejado no turno `turn` (0-based). */
export function levelFor(turn: number, initial: string, turns: number): string {
	if (ORDER.indexOf(initial) >= ORDER.indexOf("high")) return initial;
	return turn < turns ? "high" : initial;
}

/** Nível com a escalada: `high` com `after` (> 0) checagens falhas seguidas; `base` já >= high não muda. */
export function escalatedLevel(base: string, failures: number, after: number): string {
	if (ORDER.indexOf(base) >= ORDER.indexOf("high")) return base;
	return after > 0 && failures >= after ? "high" : base;
}

export default function effortSandwichExtension(nycode: ExtensionAPI) {
	const { enabled, turns, escalateAfter } = SettingsManager.create(process.cwd(), getAgentDir(), {
		projectTrusted: false,
	}).getNycodeSettings().harness.effortSandwich;
	if (!enabled && escalateAfter === 0) return;
	let initial: string | undefined;
	let failures = 0;
	if (escalateAfter > 0)
		nycode.on("tool_result", (event) => {
			if (event.toolName !== "bash" || typeof event.input.command !== "string") return;
			if (isCheckCommand(event.input.command)) failures = event.isError ? failures + 1 : 0;
		});
	nycode.on("turn_start", (event, ctx) => {
		if (!isTopLevelHeadless(ctx.hasUI, process.env.NYCODE_SUBAGENT_DEPTH)) return;
		initial ??= nycode.getThinkingLevel();
		const base = enabled ? levelFor(event.turnIndex, initial, turns) : initial;
		const want = escalatedLevel(base, failures, escalateAfter);
		if (want !== nycode.getThinkingLevel())
			nycode.setThinkingLevel(want as ReturnType<typeof nycode.getThinkingLevel>);
	});
}
