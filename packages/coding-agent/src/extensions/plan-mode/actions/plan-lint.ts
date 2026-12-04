/**
 * Deterministic lint of a submitted plan (plan_mode_complete). Costs no tokens on a clean plan.
 * Placeholder, duplicate-id and per-AC SHALL rules: docs/harness/research/juizes-e-especificacao-2026-12-03.md (P1).
 */

import { planDependencyProblems } from "../lint/dependencies.ts";
import { cleanStepText, LINT_LINE_MAX, numberedMarker, numberedStepText, PLAN_HEADER, planTasks } from "../utils.ts";

const LINT_TIER = /Tier:\s*T([0-3])\b/i;
const LINT_ASSUMPTION = /^\s*[-*]?\s*A(\d+)\b/;
const LINT_PERCENT = /(?<!\d)\d{1,3}%/;
const LINT_AC_DEF = /^\s*[-*]?\s*AC(\d+)\s*[:(]/;
const LINT_EARS_TRIGGER = /\b(WHEN|IF|WHILE|WHERE|QUANDO|SE|ENQUANTO)\b/i;
const LINT_EARS_RESPONSE = /\b(?:SHALL|DEVE|DEVEM|DEVER[ÁA])(?![\p{L}\d_])/iu;
// Case-sensitive: lowercase "todo" is the todo tool; `code` spans, "quoted" terms and fenced blocks are skipped.
const LINT_PLACEHOLDER = /\bTBD\b|\bTODO\s*:|\bXXX\b|\?{3}/;
const LINT_FENCE = /^\s*(```|~~~)/;

const indent = (l: string): number => l.length - l.trimStart().length;

/** An AC wrapped onto more-indented, non-bullet lines below it reads as one criterion (at most 5 lines). */
function acText(lines: string[], i: number): string {
	let text = lines[i];
	for (let j = i + 1; j < lines.length && j <= i + 5; j++) {
		const l = lines[j];
		if (!l.trim() || indent(l) <= indent(lines[i]) || /^\s*([-*#]|\d+[.)])/.test(l)) break;
		text += ` ${l.trim()}`;
	}
	return text;
}

/**
 * Check the shape of a submitted plan: tier line, tasks, assumption confidence, placeholders, duplicate ids,
 * EARS acceptance criteria, their coverage, a check command, risks and rollback.
 * One message per failed rule; lines are cut at LINT_LINE_MAX so no regex runs long.
 */
export function lintPlan(plan: string): string[] {
	const lines = plan.split("\n").map((l) => l.slice(0, LINT_LINE_MAX));
	const problems: string[] = [];
	let tier = -1;
	for (const l of lines) {
		const m = LINT_TIER.exec(l);
		if (m) {
			tier = Number(m[1]);
			break;
		}
	}
	if (tier < 0) problems.push('missing "Tier: Tn (signals)" line');
	const tasks = planTasks(PLAN_HEADER.test(plan) ? plan : `Plan:\n${plan}`);
	if (tasks.length === 0) problems.push("no numbered tasks");
	for (const task of tasks) {
		if (task.bullets === 0)
			problems.push(`task ${task.num} has no description (add '-' bullets under it: action, done criterion)`);
	}
	problems.push(...planDependencyProblems(tasks));
	const assumptions = new Set<string>();
	for (const l of lines) {
		const m = LINT_ASSUMPTION.exec(l);
		if (!m) continue;
		if (!LINT_PERCENT.test(l)) problems.push(`assumption A${m[1]} has no confidence %`);
		// Only top-level A# lines define; an indented one (a task bullet) cites it.
		if (indent(l) > 0) continue;
		if (assumptions.has(m[1])) problems.push(`assumption A${m[1]} is defined twice`);
		assumptions.add(m[1]);
	}
	let fenced = false;
	lines.forEach((l, i) => {
		if (LINT_FENCE.test(l)) fenced = !fenced;
		if (fenced || LINT_FENCE.test(l)) return;
		const m = LINT_PLACEHOLDER.exec(l.replace(/`[^`]*`|"[^"]*"/g, ""));
		if (m)
			problems.push(
				`line ${i + 1} has placeholder "${m[0].replace(/\s*:$/, "")}" (decide it, state an A# assumption, or wrap a literal mention in backticks)`,
			);
	});
	for (const l of lines) {
		const marker = numberedMarker(l);
		const step = marker ? numberedStepText(l) : undefined;
		if (!marker || step === undefined) continue;
		// Measured as the todo list shows it (markdown stripped, before its 47+... cut).
		const shown = cleanStepText(step, false);
		if (shown.length > 50)
			problems.push(`task ${marker.num} title is ${shown.length} characters (max 50, as shown): "${shown}"`);
	}
	if (tier < 0) return problems;
	const any = (re: RegExp): boolean => lines.some((l) => re.test(l));
	if (tier >= 1) {
		const defs = new Map<string, number>();
		let ears = false;
		lines.forEach((l, i) => {
			const m = LINT_AC_DEF.exec(l);
			if (!m) return;
			const text = acText(lines, i);
			const shall = LINT_EARS_RESPONSE.exec(text);
			if (defs.has(m[1])) {
				// A task bullet restating "AC1: test passes" cites the criterion; only a second SHALL line redefines it.
				if (shall) problems.push(`AC${m[1]} is defined twice`);
				return;
			}
			defs.set(m[1], i);
			if (!shall) problems.push(`AC${m[1]} has no SHALL (EARS: [WHEN …] THE SYSTEM SHALL …)`);
			else if (LINT_EARS_TRIGGER.test(text.slice(0, shall.index))) ears = true;
		});
		if (!ears) problems.push("no EARS acceptance criterion (AC1: WHEN … THE SYSTEM SHALL …)");
		// Ids a line cites, a range such as AC1–AC4 included (bounded: at most 200 ids per range).
		const cited = lines.map((l) => {
			const ids = new Set<string>();
			for (const m of l.matchAll(/\bAC(\d{1,3})(?:\s?[–—-]\s?(?:AC)?(\d{1,3})\b)?/g)) {
				const from = Number(m[1]);
				const to = m[2] === undefined ? from : Math.min(Number(m[2]), from + 200);
				for (let n = from; n <= to; n++) ids.add(String(n));
				ids.add(m[1]);
			}
			return ids;
		});
		for (const [id, defLine] of defs) {
			if (!cited.some((ids, i) => i !== defLine && ids.has(String(Number(id)))))
				problems.push(`AC${id} is not covered by any task`);
		}
		if (!any(/check:|verific/i)) problems.push("no check command in any task");
	}
	if (tier >= 2 && !any(/rollback|revers|risco|risk/i)) problems.push("no risks/rollback section");
	if (tier === 3 && !any(/rollback|revers/i)) problems.push("T3 plan without rollback");
	return problems;
}
