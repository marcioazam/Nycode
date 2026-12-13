// Reference resolution of one compile: schema resources, anchors and JSON Pointers over the root schema and the
// registered documents. A Resolver lives only while a schema compiles (or while its errors are explained).

import type { CompileOptions, JsonSchema, SchemaObject } from "../types.ts";
import { deepEqual } from "./checks.ts";

/** A schema and the base URI its references resolve against. */
export interface Resolved {
	readonly node: unknown;
	readonly base: string;
}

/** The base URI of a root schema without `$id`; relative references resolve against it. */
const DEFAULT_BASE = "https://json-schema.invalid/root.json";

/** A schema no value passes: what the dynamic scope finds at an ambiguous `$dynamicAnchor` (reject mode). */
const NOTHING: SchemaObject = { not: {} };

/**
 * Resolves references in the root schema and the registered documents. The schema is indexed on the first
 * reference or the first `$id` a walker meets, so a schema with neither is never walked for identifiers.
 */
export class Resolver {
	readonly draft: "2020-12" | "7";
	/** The base URI the root schema is walked from; walkers apply the root's own `$id` through `baseFor`. */
	readonly rootBase = DEFAULT_BASE;
	/** Schema object to the base URI it was indexed under. */
	readonly baseOf = new Map<object, string>();
	/** URI (with a `#name` fragment) of every `$dynamicAnchor`, to its schema. */
	private readonly dynamicAnchors = new Map<string, SchemaObject>();
	private readonly root: JsonSchema;
	private readonly options: CompileOptions;
	private readonly registry = new Map<string, JsonSchema>();
	private readonly rejectUnresolved: boolean;
	/** The references that named nothing and resolved to `false` (with `unresolvedRefs: "reject"`). */
	private readonly unresolved = new Set<string>();
	private readonly resources = new Map<string, unknown>();
	private readonly anchors = new Map<string, SchemaObject>();
	/** Identifier (a plain `$id`'s document, or a `#name` fragment URI) to the first schema that claimed it. */
	private readonly claims = new Map<string, SchemaObject>();
	/** Identifiers two different schemas claim (reject mode); references to them resolve to `false`. */
	private readonly ambiguous = new Set<string>();
	private indexed = false;

	constructor(root: JsonSchema, options: CompileOptions) {
		this.draft = options.draft === "7" ? "7" : "2020-12";
		this.root = root;
		this.options = options;
		this.rejectUnresolved = options.unresolvedRefs === "reject";
	}

	/**
	 * The base URI of `node`, whose parent has `base`: its `$id` changes it, unless draft 7 makes the `$id` inert. Once
	 * the schema is indexed, the indexed base (a resolved reference target already has its own). A node without `$id`
	 * keeps `base`, because an object reused under two resources is indexed only under the first one.
	 */
	baseFor(node: SchemaObject, base: string): string {
		const id = node.$id;
		if (typeof id !== "string") return base;
		let indexed = this.baseOf.get(node);
		if (indexed !== undefined) return indexed;
		// Index before applying an `$id`: a caller's `base` may already include it, and the index applies it once.
		if (!this.indexed) {
			this.ensureIndexed();
			indexed = this.baseOf.get(node);
			if (indexed !== undefined) return indexed;
		}
		if (this.draft === "7" && (typeof node.$ref === "string" || id.startsWith("#"))) return base;
		return documentOf(resolveUri(id, base));
	}

	/** Indexes the root schema and the registered documents' URIs (once). */
	ensureIndexed(): void {
		if (this.indexed) return;
		this.indexed = true;
		for (const [uri, schema] of Object.entries(this.options.schemas ?? {})) {
			const doc = documentOf(resolveUri(uri, DEFAULT_BASE));
			this.registry.set(doc, schema);
			// A document identifies as its key unless an `$id` of its own says otherwise; it is indexed only when a
			// reference loads it, but it claims the key now, so a schema with the same `$id` is an ambiguity (§9.1.2).
			if (isSchemaObject(schema) && this.baseOfDocument(schema, doc) === doc) this.claims.set(doc, schema);
		}
		this.resources.set(DEFAULT_BASE, this.root);
		this.index(this.root, DEFAULT_BASE);
	}

	/**
	 * The schema a reference names, with the base URI it compiles under. Throws if it names nothing or an identifier two
	 * different schemas claim, or, with `unresolvedRefs: "reject"`, resolves to `false`, the schema no value passes.
	 */
	resolve(ref: string, base: string): Resolved {
		this.ensureIndexed();
		if (!this.rejectUnresolved) return this.find(ref, base);
		try {
			return this.find(ref, base);
		} catch {
			this.unresolved.add(resolveUri(ref, base));
			return { node: false, base };
		}
	}

	/** Whether `ref`, from `base`, named nothing and resolved to `false`. */
	isUnresolved(ref: string, base: string): boolean {
		return this.unresolved.has(resolveUri(ref, base));
	}

	/**
	 * The schema of the `$dynamicAnchor` at `uri`; one that two different schemas claim lets no value pass. A name only
	 * `$anchor`s make ambiguous is no dynamic anchor, so the dynamic scope passes over it.
	 */
	dynamicAnchor(uri: string): SchemaObject | undefined {
		return this.ambiguous.has(uri) && this.dynamicAnchors.has(uri) ? NOTHING : this.dynamicAnchors.get(uri);
	}

	/** The document `schema`, stored under `key`, identifies as: its own `$id`'s, else `key`. */
	private baseOfDocument(schema: SchemaObject, key: string): string {
		const id = schema.$id;
		if (typeof id !== "string") return key;
		// Draft 7: an `$id` next to a `$ref`, or one that is only a fragment, names no document.
		if (this.draft === "7" && (typeof schema.$ref === "string" || id.startsWith("#"))) return key;
		return documentOf(resolveUri(id, key));
	}

	private find(ref: string, base: string): Resolved {
		const uri = resolveUri(ref, base);
		const doc = documentOf(uri);
		const fragment = uri.length > doc.length ? decodeFragment(ref, uri.slice(doc.length + 1)) : "";
		const root = this.resources.has(doc) ? this.resources.get(doc) : this.load(doc);
		if (root === undefined) throw new Error(`Unresolved $ref ${ref} (no schema registered for ${doc})`);
		if (this.ambiguous.has(doc)) throw ambiguity(doc);
		if (fragment === "") return { node: root, base: doc };
		if (fragment.startsWith("/")) return this.pointer(root, doc, fragment);
		const anchor = `${doc}#${fragment}`;
		if (this.ambiguous.has(anchor)) throw ambiguity(anchor);
		const target = this.anchors.get(anchor);
		if (target === undefined) throw new Error(`Unresolved $ref ${ref} (no anchor ${fragment} in ${doc})`);
		return { node: target, base: this.baseOf.get(target) ?? doc };
	}

	/** Whether `node` is the root of the schema resource at `base`. */
	isResource(node: object, base: string): boolean {
		this.ensureIndexed();
		return this.resources.get(base) === node;
	}

	// Walks only keywords that hold subschemas: an `$id` inside `enum`, `const` or an unknown keyword names nothing.
	private index(node: unknown, base: string): void {
		if (!isSchemaObject(node) || this.baseOf.has(node)) return;
		let b = base;
		// In draft 7 a `$ref` makes every sibling keyword, `$id` included, inert.
		const refOnly = this.draft === "7" && typeof node.$ref === "string";
		if (!refOnly && typeof node.$id === "string") {
			if (this.draft === "7" && node.$id.startsWith("#")) this.claim(this.anchors, documentOf(b) + node.$id, node);
			else {
				const uri = resolveUri(node.$id, b);
				b = documentOf(uri);
				// An `$id` with a fragment claims that fragment, not the document it also registers.
				if (uri.length > b.length + 1) {
					this.resources.set(b, node);
					this.claim(this.anchors, uri, node);
				} else this.claim(this.resources, b, node);
			}
		}
		this.baseOf.set(node, b);
		if (refOnly) return;
		if (this.draft !== "7") {
			if (typeof node.$anchor === "string") this.claim(this.anchors, `${b}#${node.$anchor}`, node);
			if (typeof node.$dynamicAnchor === "string") {
				this.claim(this.anchors, `${b}#${node.$dynamicAnchor}`, node);
				this.dynamicAnchors.set(`${b}#${node.$dynamicAnchor}`, node);
			}
		}
		for (const key of SCHEMA_KEYWORDS) this.index(node[key], b);
		for (const key of MAP_KEYWORDS) {
			const map = node[key];
			if (isSchemaObject(map)) for (const k of Object.keys(map)) this.index(map[k], b);
		}
		for (const key of ARRAY_KEYWORDS) {
			const list = node[key];
			if (Array.isArray(list)) for (const s of list) this.index(s, b);
		}
	}

	/**
	 * Sets `map[uri]` to `node`, which claims identifier `uri`. Two different schemas claiming one identifier is an
	 * error (JSON Schema 2020-12 Core §9.1.2 and §8.2.2); with `unresolvedRefs: "reject"`, references to it resolve to
	 * `false` instead. One schema met twice, or two equal copies, are one schema.
	 */
	private claim(map: Map<string, unknown>, uri: string, node: SchemaObject): void {
		const first = this.claims.get(uri);
		if (first === undefined) this.claims.set(uri, node);
		else if (first !== node && !deepEqual(first, node)) {
			if (!this.rejectUnresolved) throw ambiguity(uri);
			this.ambiguous.add(uri);
		}
		map.set(uri, node);
	}

	private load(doc: string): JsonSchema | undefined {
		const schema = this.registry.get(doc);
		if (schema === undefined) return undefined;
		this.resources.set(doc, schema);
		this.index(schema, doc);
		return schema;
	}

	private pointer(root: unknown, base: string, fragment: string): Resolved {
		let node = root;
		let b = base;
		for (const raw of fragment.split("/").slice(1)) {
			const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
			node =
				typeof node === "object" && node !== null && Object.hasOwn(node, key)
					? (node as SchemaObject)[key]
					: undefined;
			if (node === undefined) throw new Error(`Unresolved $ref #${fragment} in ${base}`);
			if (typeof node === "object" && node !== null) b = this.baseOf.get(node) ?? b;
		}
		return { node, base: b };
	}
}

const SCHEMA_KEYWORDS = [
	"additionalProperties",
	"propertyNames",
	"contains",
	"not",
	"if",
	"then",
	"else",
	"unevaluatedProperties",
	"unevaluatedItems",
	"additionalItems",
	"contentSchema",
	"items",
];

const MAP_KEYWORDS = ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas", "dependencies"];

const ARRAY_KEYWORDS = ["allOf", "anyOf", "oneOf", "prefixItems", "items"];

/** Whether `value` is a schema object (not `true`/`false`, an array or a primitive). */
export function isSchemaObject(value: unknown): value is SchemaObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `ref` resolved against `base`. URNs and other bases a URL parser rejects take fragment-only references. */
export function resolveUri(ref: string, base: string): string {
	try {
		return new URL(ref, base).href;
	} catch {
		return ref.startsWith("#") ? documentOf(base) + ref : ref;
	}
}

/** The error for an identifier two different schemas claim. */
function ambiguity(uri: string): Error {
	return new Error(`Ambiguous identifier ${uri}: two different schemas claim it`);
}

/** The percent-decoded fragment of reference `ref`; a malformed escape names nothing and throws with `ref`. */
function decodeFragment(ref: string, fragment: string): string {
	try {
		return decodeURIComponent(fragment);
	} catch {
		throw new Error(`Unresolved $ref ${ref} (malformed percent-encoding)`);
	}
}

/** `uri` without its fragment. */
export function documentOf(uri: string): string {
	const hash = uri.indexOf("#");
	return hash < 0 ? uri : uri.slice(0, hash);
}
