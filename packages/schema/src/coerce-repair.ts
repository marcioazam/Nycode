// Pass 0 of coercion: structural repairs of a model's tool arguments, before the three passes of coerce.ts.
//
// - A string where the schema wants an object or an array (`'{"limit":"20"}'`) becomes the parsed value.
// - An object with `additionalProperties: false` written explicitly loses the keys no `properties` or
//   `patternProperties` names; an open object keeps its extra keys.
//
// A repair is accepted only when the repaired value, after the remaining coercion, validates against the node it
// repairs. Otherwise the original value stays as it was, so a wrong guess never replaces what the model sent. Like the
// other passes it is copy-on-write: an unchanged value comes back as the same reference.

import { isSchemaObject } from "./resolver.ts";
import { sharedRegex } from "./shared.ts";
import type { SchemaObject } from "./types.ts";

/** What the repairs need from the Coercer: validation, `$ref` resolution and the rest of the coercion for a node. */
export interface RepairHost {
	/** Whether `value` passes `node`; undefined when `node` cannot be compiled. */
	passes(node: unknown, base: string, value: unknown): boolean | undefined;
	baseOf(node: unknown, base: string): string;
	/** The node a `$ref` names, or undefined when it names nothing. */
	resolve(ref: string, base: string): { node: unknown; base: string } | undefined;
	/** `value` run through the three passes of coerce.ts for `node`. */
	coerceNode(node: unknown, base: string, value: unknown): unknown;
	readonly draft7: boolean;
}

// A `$ref` that points at itself never consumes the value, so the walk needs its own bound.
const MAX_DEPTH = 64;

/** `value` with the structural repairs applied for the schema `node`; `value` itself when nothing was repaired. */
export function repairValue(host: RepairHost, value: unknown, node: unknown, base: string, depth = 0): unknown {
	if (depth > MAX_DEPTH || !isSchemaObject(node)) return value;
	if (typeof value === "string") return repairString(host, value, node, base, depth);
	if (typeof value !== "object" || value === null) return value;
	const b = host.baseOf(node, base);
	let next: unknown = value;
	if (typeof node.$ref === "string") {
		const target = host.resolve(node.$ref, b);
		if (target !== undefined) next = repairValue(host, next, target.node, target.base, depth + 1);
		if (host.draft7) return next;
	}
	if (Array.isArray(node.allOf)) for (const member of node.allOf) next = repairValue(host, next, member, b, depth + 1);
	if (Array.isArray(node.anyOf)) next = repairUnion(host, next, node.anyOf, b, depth);
	if (Array.isArray(node.oneOf)) next = repairUnion(host, next, node.oneOf, b, depth);
	if (Array.isArray(next)) return repairItems(host, next, node, b, depth);
	// Not an array and an object by the typeof check above: a plain object.
	return repairObject(host, next as Record<string, unknown>, node, b, depth);
}

/** A string that holds a JSON object or array where the node wants one; every other string stays. */
function repairString(host: RepairHost, value: string, node: unknown, base: string, depth: number): unknown {
	if (!isSchemaObject(node) || depth > MAX_DEPTH) return value;
	const b = host.baseOf(node, base);
	if (typeof node.$ref === "string") {
		const target = host.resolve(node.$ref, b);
		const viaRef = target === undefined ? value : repairString(host, value, target.node, target.base, depth + 1);
		if (viaRef !== value || host.draft7) return viaRef;
	}
	for (const key of ["anyOf", "oneOf"] as const) {
		const branches = node[key];
		if (Array.isArray(branches)) {
			if (branches.some((branch) => host.passes(branch, b, value) === true)) return value;
			for (const branch of branches) {
				const repaired = repairString(host, value, branch, b, depth + 1);
				if (repaired !== value) return repaired;
			}
		}
	}
	const kinds = containerKinds(node);
	if (kinds === undefined) return value;
	let parsed: unknown;
	try {
		parsed = JSON.parse(value);
	} catch {
		return value;
	}
	const isArray = Array.isArray(parsed);
	if (typeof parsed !== "object" || parsed === null || (isArray ? !kinds.array : !kinds.object)) return value;
	const candidate = host.coerceNode(node, b, repairValue(host, parsed, node, b, depth + 1));
	return host.passes(node, b, candidate) === true ? candidate : value;
}

/** Whether `node` asks for an object, an array or both; undefined when a string is a valid value or nothing is asked. */
function containerKinds(node: SchemaObject): { object: boolean; array: boolean } | undefined {
	if (Object.hasOwn(node, "const") || Array.isArray(node.enum)) return undefined;
	const types = typeof node.type === "string" ? [node.type] : Array.isArray(node.type) ? node.type : [];
	if (types.includes("string")) return undefined;
	const object =
		types.includes("object") ||
		(types.length === 0 && (node.properties !== undefined || node.patternProperties !== undefined));
	const array =
		types.includes("array") || (types.length === 0 && (node.items !== undefined || node.prefixItems !== undefined));
	return object || array ? { object, array } : undefined;
}

/** A union keeps a value one branch accepts; else the first branch whose repair the whole branch accepts. */
function repairUnion(
	host: RepairHost,
	value: unknown,
	branches: readonly unknown[],
	base: string,
	depth: number,
): unknown {
	if (branches.some((branch) => host.passes(branch, base, value) === true)) return value;
	for (const branch of branches) {
		const repaired = repairValue(host, value, branch, base, depth + 1);
		if (repaired === value) continue;
		const candidate = host.coerceNode(branch, base, repaired);
		if (host.passes(branch, base, candidate) === true) return candidate;
	}
	return value;
}

function repairItems(host: RepairHost, items: unknown[], node: SchemaObject, base: string, depth: number): unknown[] {
	let out: unknown[] | undefined;
	for (let i = 0; i < items.length; i++) {
		const itemSchema = itemSchemaAt(node, i);
		if (itemSchema === undefined) continue;
		const next = repairValue(host, items[i], itemSchema, base, depth + 1);
		if (next === items[i]) continue;
		out ??= items.slice();
		out[i] = next;
	}
	return out ?? items;
}

function itemSchemaAt(node: SchemaObject, index: number): unknown {
	if (Array.isArray(node.items)) return node.items[index];
	if (Array.isArray(node.prefixItems) && index < node.prefixItems.length) return node.prefixItems[index];
	return node.items;
}

function repairObject(
	host: RepairHost,
	value: Record<string, unknown>,
	node: SchemaObject,
	base: string,
	depth: number,
): Record<string, unknown> {
	const properties = isSchemaObject(node.properties) ? node.properties : {};
	const patterns = isSchemaObject(node.patternProperties)
		? Object.entries(node.patternProperties).map(([pattern, schema]) => [sharedRegex(pattern), schema] as const)
		: [];
	const additional = isSchemaObject(node.additionalProperties) ? node.additionalProperties : undefined;
	let out: Record<string, unknown> | undefined;
	const extras: string[] = [];
	for (const key of Object.keys(value)) {
		const schema: unknown = Object.hasOwn(properties, key) ? properties[key] : undefined;
		let matched = schema !== undefined;
		let current = value[key];
		if (schema !== undefined) current = repairValue(host, current, schema, base, depth + 1);
		for (const [pattern, item] of patterns) {
			if (!pattern.test(key)) continue;
			matched = true;
			current = repairValue(host, current, item, base, depth + 1);
		}
		if (!matched) {
			if (additional !== undefined) current = repairValue(host, current, additional, base, depth + 1);
			else extras.push(key);
		}
		if (current !== value[key]) {
			out ??= { ...value };
			out[key] = current;
		}
	}
	if (node.additionalProperties !== false || extras.length === 0) return out ?? value;
	const closed = { ...(out ?? value) };
	for (const key of extras) delete closed[key];
	const candidate = host.coerceNode(node, base, closed);
	return host.passes(node, base, candidate) === true ? (candidate as Record<string, unknown>) : (out ?? value);
}
