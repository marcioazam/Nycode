// Dot-path queries and a structural outline of JSON files for `read` (audit finding 23).

const OUTLINE_DEPTH = 3;
const OUTLINE_KEYS = 40;

/**
 * The value at `query` (`.items[0].name`, `.a.b`, `["key with space"]`, `.` for the root) as
 * pretty JSON, or an outline of the document when `query` is undefined.
 */
export function queryJson(text: string, query: string | undefined): string {
	const root: unknown = JSON.parse(text);
	if (query === undefined) return `JSON outline (read <file>?q=.path for a value):\n${outline(root, 0)}`;
	let value = root;
	for (const step of parsePath(query)) {
		if (typeof step === "number") {
			if (!Array.isArray(value)) throw new Error(`${query}: [${step}] applied to a non-array`);
			// nosemgrep: javascript.lang.security.audit.prototype-pollution.prototype-pollution-loop.prototype-pollution-loop -- read-only lookup of an integer index, nothing is assigned
			value = value[step < 0 ? value.length + step : step];
		} else {
			if (!value || typeof value !== "object" || Array.isArray(value))
				throw new Error(`${query}: .${step} applied to a non-object`);
			// Own keys only: `.constructor` or `["__proto__"]` is not part of the document.
			if (!Object.hasOwn(value, step)) throw new Error(`${query}: no value at this path`);
			// nosemgrep: javascript.lang.security.audit.prototype-pollution.prototype-pollution-loop.prototype-pollution-loop -- read-only lookup of an own key, nothing is assigned
			value = (value as Record<string, unknown>)[step];
		}
		if (value === undefined) throw new Error(`${query}: no value at this path`);
	}
	return JSON.stringify(value, null, 2);
}

/** `.a.b[2]["c d"]` -> ["a", "b", 2, "c d"]. */
export function parsePath(query: string): Array<string | number> {
	const steps: Array<string | number> = [];
	const pattern = /\.([A-Za-z_$][\w$-]*)|\[(-?\d+)\]|\["((?:[^"\\]|\\.)*)"\]/y;
	let index = query.startsWith(".") && (query.length === 1 || query[1] === "[") ? 1 : 0;
	while (index < query.length) {
		pattern.lastIndex = index;
		const match = pattern.exec(query);
		if (!match) throw new Error(`Invalid JSON path at "${query.slice(index)}"`);
		if (match[1] !== undefined) steps.push(match[1]);
		else if (match[2] !== undefined) steps.push(Number(match[2]));
		else steps.push(JSON.parse(`"${match[3]}"`) as string);
		index = pattern.lastIndex;
	}
	return steps;
}

function outline(value: unknown, depth: number): string {
	const pad = "  ".repeat(depth);
	if (Array.isArray(value)) {
		const first =
			value.length > 0 && depth < OUTLINE_DEPTH ? `\n${pad}  [0]: ${outline(value[0], depth + 1).trimStart()}` : "";
		return `${pad}array(${value.length})${first}`;
	}
	if (value && typeof value === "object") {
		const entries = Object.entries(value);
		if (depth >= OUTLINE_DEPTH) return `${pad}object(${entries.length} keys)`;
		const shown = entries
			.slice(0, OUTLINE_KEYS)
			.map(([key, child]) => `${pad}  ${key}: ${outline(child, depth + 1).trimStart()}`);
		const more = entries.length > OUTLINE_KEYS ? [`${pad}  … ${entries.length - OUTLINE_KEYS} more keys`] : [];
		return [`${pad}object(${entries.length} keys)`, ...shown, ...more].join("\n");
	}
	return `${pad}${value === null ? "null" : typeof value}`;
}
