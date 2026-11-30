// Closed ```mermaid flowcharts drawn as box-drawing text in the terminal. Covered: `graph`/`flowchart` TD, TB or LR
// whose edges form a chain (boxes stacked with arrows, or side by side for LR) or a tree (an indented tree of boxes).
// Anything else (other diagram types, subgraphs, a node with two parents, a cycle, a drawing wider than the space, a
// fence still streaming) falls back to the source block, which the caller shows as code. No dependency, no I/O.

/** A drawing that fits, or why the source block is shown instead. */
export type MermaidRenderOutcome =
	| { readonly kind: "rendered"; readonly lines: readonly string[]; readonly width: number }
	| { readonly kind: "fallback"; readonly reason: "open-fence" | "too-wide" | "warnings" | "error" };

interface Edge {
	from: string;
	to: string;
	label: string;
}

interface Graph {
	direction: "TD" | "LR";
	labels: Map<string, string>;
	order: string[];
	edges: Edge[];
}

const HEADER_RE = /^(?:graph|flowchart)(?:\s+(TD|TB|LR))?\s*;?$/;
const IGNORED_RE = /^(?:%%|style\s|classDef\s|class\s|linkStyle\s|click\s)/;
// A node reference with an optional shape: A, A[x], A(x), A((x)), A{x}, A[[x]], A>x].
const NODE = String.raw`([A-Za-z0-9_]+)(?:\[\[([^\]]*)\]\]|\(\(([^)]*)\)\)|\[([^\]]*)\]|\(([^)]*)\)|\{([^}]*)\}|>([^\]]*)\])?`;
const NODE_RE = new RegExp(`^${NODE}`);
// An edge: -->, ---, -.->, ==>, optionally followed by |label|, or written -- label --> .
const EDGE_RE = /^\s*(?:--\s+([^-|]+?)\s+-->|(-->|---|-\.->|==>))\s*(?:\|([^|]*)\|)?\s*/;

/** The drawing for `source` within `width` columns, or the reason to show the source instead. */
export function renderMermaid(source: string, width: number, open: boolean): MermaidRenderOutcome {
	if (open) return { kind: "fallback", reason: "open-fence" };
	try {
		const graph = parse(source);
		if (!graph) return { kind: "fallback", reason: "warnings" };
		const lines = draw(graph);
		if (!lines) return { kind: "fallback", reason: "warnings" };
		const drawn = Math.max(...lines.map((l) => [...l].length));
		return drawn > width ? { kind: "fallback", reason: "too-wide" } : { kind: "rendered", lines, width: drawn };
	} catch {
		return { kind: "fallback", reason: "error" };
	}
}

/** The graph of a flowchart, or undefined for anything this renderer does not cover. */
function parse(source: string): Graph | undefined {
	const statements = source
		.split(/\n|;/)
		.map((s) => s.trim())
		.filter((s) => s !== "");
	const header = HEADER_RE.exec(statements.shift() ?? "");
	if (!header) return undefined;
	const graph: Graph = { direction: header[1] === "LR" ? "LR" : "TD", labels: new Map(), order: [], edges: [] };
	for (const statement of statements) {
		if (IGNORED_RE.test(statement)) continue;
		if (/^(?:subgraph|end)\b/.test(statement) || !parseStatement(statement, graph)) return undefined;
	}
	return graph.order.length > 0 ? graph : undefined;
}

/** Reads `A[x] --> B --> C` (or a lone node) into `graph`; false when the statement is not that shape. */
function parseStatement(statement: string, graph: Graph): boolean {
	let rest = statement;
	let previous: string | undefined;
	let label = "";
	for (;;) {
		const node = NODE_RE.exec(rest);
		if (!node) return false;
		const id = node[1] as string;
		const text = node.slice(2).find((t) => t !== undefined);
		if (!graph.labels.has(id) || text !== undefined)
			graph.labels.set(id, (text ?? id).trim().replace(/^"|"$/g, "") || id);
		if (!graph.order.includes(id)) graph.order.push(id);
		if (previous !== undefined) graph.edges.push({ from: previous, to: id, label });
		rest = rest.slice(node[0].length);
		if (rest.trim() === "") return true;
		const edge = EDGE_RE.exec(rest);
		if (!edge) return false;
		label = (edge[1] ?? edge[3] ?? "").trim();
		previous = id;
		rest = rest.slice(edge[0].length);
	}
}

/** Lines of the drawing, or undefined when the graph is neither a chain nor a tree. */
function draw(graph: Graph): string[] | undefined {
	const parents = new Map<string, Edge>();
	for (const edge of graph.edges) {
		if (parents.has(edge.to) || edge.to === edge.from) return undefined; // two parents or a self-loop
		parents.set(edge.to, edge);
	}
	const children = (id: string) => graph.edges.filter((e) => e.from === id);
	const roots = graph.order.filter((id) => !parents.has(id));
	// a cycle leaves nodes unreachable from the roots
	const reached = new Set<string>();
	const walk = (id: string) => {
		if (reached.has(id)) return;
		reached.add(id);
		for (const e of children(id)) walk(e.to);
	};
	for (const root of roots) walk(root);
	if (reached.size !== graph.order.length) return undefined;
	const chain = roots.length === 1 && graph.order.every((id) => children(id).length <= 1);
	const label = (id: string) => graph.labels.get(id) ?? id;
	if (chain)
		return graph.direction === "LR"
			? horizontalChain(roots[0] as string, children, label)
			: verticalChain(roots[0] as string, children, label);
	return roots.flatMap((root) => tree(root, children, label));
}

type Children = (id: string) => Edge[];

function box(text: string): [string, string, string] {
	const bar = "─".repeat([...text].length + 2);
	return [`┌${bar}┐`, `│ ${text} │`, `└${bar}┘`];
}

function verticalChain(root: string, children: Children, label: (id: string) => string): string[] {
	const steps: Array<{ id: string; via: string }> = [{ id: root, via: "" }];
	for (let next = children(root)[0]; next; next = children(next.to)[0]) steps.push({ id: next.to, via: next.label });
	const widest = Math.max(...steps.map((s) => [...label(s.id)].length + 4));
	const center = (line: string) => " ".repeat(Math.floor((widest - [...line].length) / 2)) + line;
	const mid = " ".repeat(Math.floor((widest - 1) / 2));
	const lines: string[] = [];
	for (const [i, step] of steps.entries()) {
		if (i > 0) lines.push(`${mid}│${step.via ? ` ${step.via}` : ""}`, `${mid}▼`);
		lines.push(...box(label(step.id)).map(center));
	}
	return lines.map((l) => l.trimEnd());
}

function horizontalChain(root: string, children: Children, label: (id: string) => string): string[] {
	const rows: [string, string, string] = ["", "", ""];
	let id: string | undefined = root;
	let via = "";
	while (id !== undefined) {
		if (rows[1] !== "") {
			const arrow = via ? `─ ${via} ─▶` : "──▶";
			rows[0] += " ".repeat([...arrow].length);
			rows[1] += arrow;
			rows[2] += " ".repeat([...arrow].length);
		}
		const [top, middle, bottom] = box(label(id));
		rows[0] += top;
		rows[1] += middle;
		rows[2] += bottom;
		const next: Edge | undefined = children(id)[0];
		via = next?.label ?? "";
		id = next?.to;
	}
	return rows;
}

function tree(root: string, children: Children, label: (id: string) => string): string[] {
	const lines = [`[${label(root)}]`];
	const visit = (id: string, prefix: string) => {
		const kids = children(id);
		for (const [i, edge] of kids.entries()) {
			const last = i === kids.length - 1;
			const via = edge.label ? `─ ${edge.label} ─▶ ` : "──▶ ";
			lines.push(`${prefix}${last ? "└" : "├"}${via}[${label(edge.to)}]`);
			visit(edge.to, `${prefix}${last ? " " : "│"}${" ".repeat([...via].length)}`);
		}
	};
	visit(root, "");
	return lines;
}
