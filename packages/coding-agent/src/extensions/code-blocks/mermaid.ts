/**
 * Pure-TypeScript zero-dependency ASCII/Unicode Mermaid renderer for terminal display.
 * Supports flowchart/graph, sequenceDiagram, and stateDiagram/stateDiagram-v2.
 * Falls back cleanly when a fence is still streaming, unsupported, malformed, or wider than availableWidth.
 */

import { visibleWidth } from "@nycode/tui";

export type MermaidRenderOutcome =
	| { readonly kind: "rendered"; readonly lines: readonly string[]; readonly width: number }
	| { readonly kind: "fallback"; readonly reason: "open-fence" | "too-wide" | "warnings" | "error" };

export interface MermaidRenderOptions {
	readonly openFence?: boolean;
}

type FlowDirection = "TD" | "TB" | "BT" | "LR" | "RL";
type NodeShape = "rect" | "round" | "diamond" | "circle";

interface FlowNode {
	readonly id: string;
	label: string;
	shape: NodeShape;
}

interface FlowEdge {
	readonly from: string;
	readonly to: string;
	readonly label?: string;
	readonly dashed: boolean;
}

interface SequenceMessage {
	readonly from: string;
	readonly to: string;
	readonly label: string;
	readonly dashed: boolean;
}

interface StateTransition {
	readonly from: string;
	readonly to: string;
	readonly label?: string;
}

const BOX_TL = "┌";
const BOX_TR = "┐";
const BOX_BL = "└";
const BOX_BR = "┘";
const RND_TL = "╭";
const RND_TR = "╮";
const RND_BL = "╰";
const RND_BR = "╯";

/**
 * Renders a closed Mermaid source block into Unicode/ASCII diagram lines if supported and within `availableWidth`.
 */
export function renderMermaidDiagram(
	source: string,
	availableWidth: number,
	options: MermaidRenderOptions = {},
): MermaidRenderOutcome {
	if (options.openFence) {
		return { kind: "fallback", reason: "open-fence" };
	}
	if (availableWidth < 8) {
		return { kind: "fallback", reason: "too-wide" };
	}

	const rawLines = source
		.replace(/\r\n/g, "\n")
		.replace(/\r/g, "")
		.split("\n")
		.map((l) => l.trim())
		.filter((l) => l.length > 0 && !l.startsWith("%%"));

	if (rawLines.length === 0) {
		return { kind: "fallback", reason: "error" };
	}

	const header = rawLines[0];
	let rendered: string[] | undefined;

	try {
		const flowMatch = /^(?:flowchart|graph)(?:\s+(TD|TB|BT|LR|RL))?\s*;?$/i.exec(header);
		if (flowMatch) {
			const dir = (flowMatch[1] ?? "TD").toUpperCase() as FlowDirection;
			rendered = renderFlowchart(rawLines.slice(1), dir);
		} else if (/^sequenceDiagram\s*;?$/i.test(header)) {
			rendered = renderSequenceDiagram(rawLines.slice(1));
		} else if (/^stateDiagram(?:-v2)?\s*;?$/i.test(header)) {
			rendered = renderStateDiagram(rawLines.slice(1));
		} else {
			return { kind: "fallback", reason: "warnings" };
		}
	} catch {
		return { kind: "fallback", reason: "error" };
	}

	if (!rendered || rendered.length === 0) {
		return { kind: "fallback", reason: "error" };
	}

	const maxLineWidth = rendered.reduce((max, line) => Math.max(max, visibleWidth(line)), 0);
	if (maxLineWidth === 0) {
		return { kind: "fallback", reason: "error" };
	}
	if (maxLineWidth > availableWidth) {
		return { kind: "fallback", reason: "too-wide" };
	}

	return { kind: "rendered", lines: rendered, width: maxLineWidth };
}

function drawBox(label: string, shape: NodeShape, minInnerWidth = 0): string[] {
	const text = shape === "diamond" ? `◇ ${label} ◇` : label;
	const inner = Math.max(minInnerWidth, visibleWidth(text) + 2);
	const leftPad = Math.floor((inner - visibleWidth(text)) / 2);
	const rightPad = inner - visibleWidth(text) - leftPad;
	const rounded = shape === "round" || shape === "circle";
	const tl = rounded ? RND_TL : BOX_TL;
	const tr = rounded ? RND_TR : BOX_TR;
	const bl = rounded ? RND_BL : BOX_BL;
	const br = rounded ? RND_BR : BOX_BR;
	return [
		`${tl}${"─".repeat(inner)}${tr}`,
		`│${" ".repeat(leftPad)}${text}${" ".repeat(rightPad)}│`,
		`${bl}${"─".repeat(inner)}${br}`,
	];
}

function parseNodeToken(token: string): FlowNode | undefined {
	const trimmed = token.trim().replace(/;$/, "");
	if (!trimmed) return undefined;

	const patterns: Array<{ regex: RegExp; shape: NodeShape }> = [
		{ regex: /^([A-Za-z0-9_.-]+)\s*\(\((.+)\)\)$/, shape: "circle" },
		{ regex: /^([A-Za-z0-9_.-]+)\s*\(\[(.+)\]\)$/, shape: "round" },
		{ regex: /^([A-Za-z0-9_.-]+)\s*\[(.+)\]$/, shape: "rect" },
		{ regex: /^([A-Za-z0-9_.-]+)\s*\((.+)\)$/, shape: "round" },
		{ regex: /^([A-Za-z0-9_.-]+)\s*\{(.+)\}$/, shape: "diamond" },
		{ regex: /^([A-Za-z0-9_.-]+)$/, shape: "rect" },
	];

	for (const { regex, shape } of patterns) {
		const m = regex.exec(trimmed);
		if (m) {
			const id = m[1];
			const rawLabel = (m[2] ?? id).trim().replace(/^"(.*)"$/, "$1");
			return { id, label: rawLabel, shape };
		}
	}
	return undefined;
}

interface ScannedFlowEdge {
	readonly index: number;
	readonly length: number;
	readonly label?: string;
	readonly dashed: boolean;
}

const PLAIN_FLOW_OPS = ["-.->", ".-.>", "-->", "==>", "---"] as const;

function isHorizontalWs(ch: string | undefined): boolean {
	return ch === " " || ch === "\t";
}

function skipHorizontalWs(text: string, pos: number): number {
	let p = pos;
	while (p < text.length && isHorizontalWs(text[p])) p++;
	return p;
}

/** Linear scanner for Mermaid flowchart edges (`-->`, `==>`, `-.->`, `---`, `|label|`, `-- label -->`, `-. label .->`). */
function scanFlowchartEdges(line: string): ScannedFlowEdge[] {
	const results: ScannedFlowEdge[] = [];
	let i = 0;
	while (i < line.length) {
		const start = i;
		const opStart = skipHorizontalWs(line, i);
		if (opStart >= line.length) break;

		// Labeled solid arrow: `-- <label> -->`
		if (line.startsWith("--", opStart) && isHorizontalWs(line[opStart + 2])) {
			const labelStart = skipHorizontalWs(line, opStart + 2);
			const endArrow = line.indexOf("-->", labelStart);
			if (endArrow > labelStart) {
				const rawInner = line.slice(labelStart, endArrow);
				const trimmed = rawInner.trim();
				if (trimmed.length > 0 && isHorizontalWs(line[endArrow - 1]) && !rawInner.includes("-")) {
					const endPos = skipHorizontalWs(line, endArrow + 3);
					results.push({ index: start, length: endPos - start, label: trimmed, dashed: false });
					i = endPos;
					continue;
				}
			}
		}

		// Labeled dotted arrow: `-. <label> .->`
		if (line.startsWith("-.", opStart) && isHorizontalWs(line[opStart + 2])) {
			const labelStart = skipHorizontalWs(line, opStart + 2);
			const endArrow = line.indexOf(".->", labelStart);
			if (endArrow > labelStart) {
				const rawInner = line.slice(labelStart, endArrow);
				const trimmed = rawInner.trim();
				if (trimmed.length > 0 && isHorizontalWs(line[endArrow - 1]) && !rawInner.includes("-")) {
					const endPos = skipHorizontalWs(line, endArrow + 3);
					results.push({ index: start, length: endPos - start, label: trimmed, dashed: true });
					i = endPos;
					continue;
				}
			}
		}

		// Plain operators with optional `|label|`
		let matchedOp: string | undefined;
		for (const candidate of PLAIN_FLOW_OPS) {
			if (line.startsWith(candidate, opStart)) {
				matchedOp = candidate;
				break;
			}
		}
		if (matchedOp) {
			let afterOp = skipHorizontalWs(line, opStart + matchedOp.length);
			let label: string | undefined;
			if (line[afterOp] === "|") {
				const closePipe = line.indexOf("|", afterOp + 1);
				if (closePipe > afterOp + 1) {
					const candidateLabel = line.slice(afterOp + 1, closePipe).trim();
					label = candidateLabel || undefined;
					afterOp = skipHorizontalWs(line, closePipe + 1);
				}
			}
			results.push({
				index: start,
				length: afterOp - start,
				label,
				dashed: matchedOp.includes("."),
			});
			i = afterOp;
			continue;
		}

		i = opStart + 1;
	}
	return results;
}

function renderFlowchart(lines: readonly string[], direction: FlowDirection): string[] | undefined {
	const nodes = new Map<string, FlowNode>();
	const order: string[] = [];
	const edges: FlowEdge[] = [];

	const ensureNode = (parsed: FlowNode): FlowNode => {
		const existing = nodes.get(parsed.id);
		if (!existing) {
			nodes.set(parsed.id, parsed);
			order.push(parsed.id);
			return parsed;
		}
		if (parsed.label !== parsed.id && existing.label === existing.id) {
			existing.label = parsed.label;
			existing.shape = parsed.shape;
		}
		return existing;
	};

	for (const raw of lines) {
		const line = raw.replace(/;$/, "").trim();
		if (!line) continue;
		if (/^(?:subgraph\b|end\b|classDef\b|class\b|style\b|linkStyle\b|click\b|direction\b)/i.test(line)) {
			continue;
		}

		const matches = scanFlowchartEdges(line);
		if (matches.length === 0) {
			const single = parseNodeToken(line);
			if (!single) return undefined;
			ensureNode(single);
			continue;
		}

		const segments: string[] = [];
		const edgeMeta: Array<{ label?: string; dashed: boolean }> = [];
		let lastIndex = 0;
		for (const m of matches) {
			segments.push(line.slice(lastIndex, m.index));
			edgeMeta.push({ label: m.label, dashed: m.dashed });
			lastIndex = m.index + m.length;
		}
		segments.push(line.slice(lastIndex));

		const parsedNodes: FlowNode[] = [];
		for (const seg of segments) {
			const parsed = parseNodeToken(seg);
			if (!parsed) return undefined;
			parsedNodes.push(ensureNode(parsed));
		}

		for (let i = 0; i < edgeMeta.length; i++) {
			edges.push({
				from: parsedNodes[i].id,
				to: parsedNodes[i + 1].id,
				label: edgeMeta[i].label,
				dashed: edgeMeta[i].dashed,
			});
		}
	}

	if (order.length === 0) return undefined;

	const isHorizontal = direction === "LR" || direction === "RL";
	const reverse = direction === "BT" || direction === "RL";

	if (isHorizontal) {
		return renderHorizontalFlow(nodes, order, edges, reverse);
	}
	return renderVerticalFlow(nodes, order, edges, reverse);
}

function renderHorizontalFlow(
	nodes: ReadonlyMap<string, FlowNode>,
	order: readonly string[],
	edges: readonly FlowEdge[],
	reverse: boolean,
): string[] {
	if (edges.length === 0) {
		const ordered = reverse ? [...order].reverse() : order;
		const boxes = ordered.map((id) => {
			const node = nodes.get(id)!;
			return drawBox(node.label, node.shape);
		});
		return [0, 1, 2].map((r) => boxes.map((b) => b[r]).join("  "));
	}

	// Render chains by grouping linear sequences, and extra edges on subsequent rows.
	const renderedRows: string[][] = [];
	const usedEdges = new Set<number>();

	for (let i = 0; i < edges.length; i++) {
		if (usedEdges.has(i)) continue;
		const chainEdges: FlowEdge[] = [edges[i]];
		usedEdges.add(i);
		let tail = edges[i].to;
		while (true) {
			const nextIdx = edges.findIndex((e, idx) => !usedEdges.has(idx) && e.from === tail);
			if (nextIdx === -1) break;
			chainEdges.push(edges[nextIdx]);
			usedEdges.add(nextIdx);
			tail = edges[nextIdx].to;
			if (chainEdges.length > nodes.size) break;
		}

		const chainIds = [chainEdges[0].from, ...chainEdges.map((e) => e.to)];
		const displayIds = reverse ? [...chainIds].reverse() : chainIds;
		const displayEdges = reverse ? [...chainEdges].reverse() : chainEdges;

		const rowLines = ["", "", ""];
		for (let c = 0; c < displayIds.length; c++) {
			const node = nodes.get(displayIds[c])!;
			const box = drawBox(node.label, node.shape);
			rowLines[0] += box[0];
			rowLines[1] += box[1];
			rowLines[2] += box[2];

			if (c < displayEdges.length) {
				const edge = displayEdges[c];
				const lineChar = edge.dashed ? "╌" : "─";
				const label = edge.label ? ` ${edge.label} ` : "";
				const bodyLen = Math.max(3, visibleWidth(label) + 2);
				const topConnector = label
					? " ".repeat(Math.floor((bodyLen + 1 - visibleWidth(label)) / 2)) +
						label +
						" ".repeat(
							Math.max(
								0,
								bodyLen + 1 - visibleWidth(label) - Math.floor((bodyLen + 1 - visibleWidth(label)) / 2),
							),
						)
					: " ".repeat(bodyLen + 1);
				const midConnector = reverse ? `◀${lineChar.repeat(bodyLen)}` : `${lineChar.repeat(bodyLen)}▶`;
				const botConnector = " ".repeat(bodyLen + 1);
				rowLines[0] += topConnector;
				rowLines[1] += midConnector;
				rowLines[2] += botConnector;
			}
		}
		renderedRows.push(rowLines);
	}

	const out: string[] = [];
	for (let r = 0; r < renderedRows.length; r++) {
		if (r > 0) out.push("");
		out.push(...renderedRows[r]);
	}
	return out;
}

function renderVerticalFlow(
	nodes: ReadonlyMap<string, FlowNode>,
	order: readonly string[],
	edges: readonly FlowEdge[],
	reverse: boolean,
): string[] {
	const orderedIds = reverse ? [...order].reverse() : [...order];
	const maxBoxWidth = Math.max(
		...orderedIds.map((id) => {
			const node = nodes.get(id)!;
			return visibleWidth(drawBox(node.label, node.shape)[0]);
		}),
	);

	const out: string[] = [];
	const arrowChar = reverse ? "▲" : "▼";

	for (let i = 0; i < orderedIds.length; i++) {
		const id = orderedIds[i];
		const node = nodes.get(id)!;
		const box = drawBox(node.label, node.shape);
		const pad = Math.floor((maxBoxWidth - visibleWidth(box[0])) / 2);
		for (const row of box) {
			out.push(`${" ".repeat(pad)}${row}`);
		}

		const nextId = orderedIds[i + 1];
		if (!nextId) continue;
		const matching = edges.filter((e) =>
			reverse ? e.from === nextId && e.to === id : e.from === id && e.to === nextId,
		);
		const fallbackEdge = matching[0] ?? edges.find((e) => (reverse ? e.to === id : e.from === id));
		if (fallbackEdge) {
			const center = Math.floor(maxBoxWidth / 2);
			const stem = fallbackEdge.dashed ? "┆" : "│";
			const labelSuffix = fallbackEdge.label ? ` ${fallbackEdge.label}` : "";
			out.push(`${" ".repeat(center)}${stem}${labelSuffix}`);
			out.push(`${" ".repeat(center)}${arrowChar}`);
		} else {
			out.push("");
		}
	}

	// Append any non-adjacent cross edges concisely so no edge information is lost.
	const adjacentPairs = new Set<string>();
	for (let i = 0; i + 1 < orderedIds.length; i++) {
		const a = orderedIds[i];
		const b = orderedIds[i + 1];
		adjacentPairs.add(reverse ? `${b}->${a}` : `${a}->${b}`);
	}
	const extraEdges = edges.filter((e) => !adjacentPairs.has(`${e.from}->${e.to}`));
	if (extraEdges.length > 0) {
		out.push("");
		for (const edge of extraEdges) {
			const fromLabel = nodes.get(edge.from)?.label ?? edge.from;
			const toLabel = nodes.get(edge.to)?.label ?? edge.to;
			const arrow = edge.dashed ? "╌╌▶" : "──▶";
			const tag = edge.label ? ` (${edge.label})` : "";
			out.push(`${fromLabel} ${arrow} ${toLabel}${tag}`);
		}
	}

	return out;
}

function renderSequenceDiagram(lines: readonly string[]): string[] | undefined {
	const participants: string[] = [];
	const labels = new Map<string, string>();
	const messages: SequenceMessage[] = [];

	const addParticipant = (id: string, display?: string): void => {
		if (!labels.has(id)) {
			participants.push(id);
			labels.set(id, display ?? id);
		} else if (display) {
			labels.set(id, display);
		}
	};

	for (const raw of lines) {
		const line = raw.replace(/;$/, "").trim();
		if (!line) continue;
		if (/^(?:autonumber|activate|deactivate|loop|alt|else|opt|par|and|end|rect)\b/i.test(line)) {
			continue;
		}
		const partMatch = /^(?:participant|actor)\s+([A-Za-z0-9_.-]+)(?:\s+as\s+(.+))?$/i.exec(line);
		if (partMatch) {
			addParticipant(partMatch[1], partMatch[2]?.trim());
			continue;
		}
		const msgMatch = /^([A-Za-z0-9_.-]+)\s*(--?>>?|--?[x)]|->|-->)\s*[+-]?\s*([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(
			line,
		);
		if (msgMatch) {
			const [, from, arrow, to, text] = msgMatch;
			addParticipant(from);
			addParticipant(to);
			messages.push({
				from,
				to,
				label: text.trim(),
				dashed: arrow.startsWith("--"),
			});
			continue;
		}
		if (/^Note\b/i.test(line)) {
			continue;
		}
		return undefined;
	}

	if (participants.length === 0) return undefined;

	const boxes = participants.map((id) => drawBox(labels.get(id) ?? id, "rect"));
	const colWidths = boxes.map((b) => visibleWidth(b[0]));

	// Ensure column spacing accommodates adjacent message labels cleanly.
	const gaps = new Array<number>(Math.max(0, participants.length - 1)).fill(4);
	for (const msg of messages) {
		const a = participants.indexOf(msg.from);
		const b = participants.indexOf(msg.to);
		if (a === b) continue;
		const left = Math.min(a, b);
		const right = Math.max(a, b);
		const needed = visibleWidth(msg.label) + 4;
		let currentSpan = Math.floor(colWidths[left] / 2) + Math.floor(colWidths[right] / 2);
		for (let g = left; g < right; g++) {
			currentSpan += gaps[g];
			if (g > left) currentSpan += colWidths[g];
		}
		if (needed > currentSpan) {
			const extra = Math.ceil((needed - currentSpan) / (right - left));
			for (let g = left; g < right; g++) {
				gaps[g] += extra;
			}
		}
	}

	const starts: number[] = [];
	const centers: number[] = [];
	let cursor = 0;
	for (let i = 0; i < participants.length; i++) {
		starts.push(cursor);
		centers.push(cursor + Math.floor(colWidths[i] / 2));
		cursor += colWidths[i] + (gaps[i] ?? 0);
	}
	const totalWidth = cursor;

	const out: string[] = [];
	for (let r = 0; r < 3; r++) {
		let line = "";
		for (let i = 0; i < participants.length; i++) {
			line += boxes[i][r];
			if (i < gaps.length) line += " ".repeat(gaps[i]);
		}
		out.push(line.trimEnd());
	}

	const emptyLifelineRow = (): string[] => {
		const row = new Array<string>(totalWidth).fill(" ");
		for (const cx of centers) row[cx] = "│";
		return row;
	};

	for (const msg of messages) {
		const fromIdx = participants.indexOf(msg.from);
		const toIdx = participants.indexOf(msg.to);
		const fromX = centers[fromIdx];
		const toX = centers[toIdx];

		if (fromIdx === toIdx) {
			const row = emptyLifelineRow();
			const selfText = ` ↻ ${msg.label}`;
			out.push((row.join("").slice(0, fromX + 1) + selfText).trimEnd());
			continue;
		}

		const leftX = Math.min(fromX, toX);
		const rightX = Math.max(fromX, toX);
		const span = rightX - leftX - 1;

		// Label row above arrow
		const labelRow = emptyLifelineRow();
		const labelLen = visibleWidth(msg.label);
		const labelStart = leftX + 1 + Math.max(0, Math.floor((span - labelLen) / 2));
		for (let k = 0; k < msg.label.length && labelStart + k < totalWidth; k++) {
			labelRow[labelStart + k] = msg.label[k];
		}
		out.push(labelRow.join("").trimEnd());

		// Arrow row
		const arrowRow = emptyLifelineRow();
		const segChar = msg.dashed ? "╌" : "─";
		for (let x = leftX + 1; x < rightX; x++) {
			arrowRow[x] = segChar;
		}
		if (fromX < toX) {
			arrowRow[rightX - 1] = "▶";
		} else {
			arrowRow[leftX + 1] = "◀";
		}
		out.push(arrowRow.join("").trimEnd());
	}

	out.push(emptyLifelineRow().join("").trimEnd());
	return out;
}

function renderStateDiagram(lines: readonly string[]): string[] | undefined {
	const labels = new Map<string, string>();
	const transitions: StateTransition[] = [];
	const order: string[] = [];

	const addState = (id: string, display?: string): void => {
		if (!labels.has(id)) {
			order.push(id);
			labels.set(id, display ?? (id === "[*]" ? "●" : id));
		} else if (display) {
			labels.set(id, display);
		}
	};

	for (const raw of lines) {
		const line = raw.replace(/;$/, "").trim();
		if (!line) continue;
		if (/^(?:direction\b|note\b|end\b|\{|\})/i.test(line)) continue;

		const aliasMatch = /^state\s+"([^"]+)"\s+as\s+([A-Za-z0-9_.-]+)$/i.exec(line);
		if (aliasMatch) {
			addState(aliasMatch[2], aliasMatch[1].trim());
			continue;
		}

		const transMatch = /^(\[\*\]|[A-Za-z0-9_.-]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/.exec(line);
		if (transMatch) {
			const [, from, to, label] = transMatch;
			addState(from);
			if (to !== "[*]") addState(to);
			transitions.push({ from, to, label: label?.trim() || undefined });
			continue;
		}

		const descMatch = /^([A-Za-z0-9_.-]+)\s*:\s*(.+)$/.exec(line);
		if (descMatch) {
			addState(descMatch[1], `${descMatch[1]}: ${descMatch[2].trim()}`);
			continue;
		}

		return undefined;
	}

	if (order.length === 0 && transitions.length === 0) return undefined;

	const nodes = new Map<string, FlowNode>();
	const flowOrder: string[] = [];
	const edges: FlowEdge[] = [];

	const hasTerminalEnd = transitions.some((t) => t.to === "[*]");

	for (const id of order) {
		const nodeId = id === "[*]" ? "__start__" : id;
		if (!nodes.has(nodeId)) {
			nodes.set(nodeId, {
				id: nodeId,
				label: id === "[*]" ? "● start" : (labels.get(id) ?? id),
				shape: id === "[*]" ? "circle" : "round",
			});
			flowOrder.push(nodeId);
		}
	}

	if (hasTerminalEnd) {
		nodes.set("__end__", { id: "__end__", label: "◎ end", shape: "circle" });
		flowOrder.push("__end__");
	}

	for (const t of transitions) {
		edges.push({
			from: t.from === "[*]" ? "__start__" : t.from,
			to: t.to === "[*]" ? "__end__" : t.to,
			label: t.label,
			dashed: false,
		});
	}

	return renderVerticalFlow(nodes, flowOrder, edges, false);
}
