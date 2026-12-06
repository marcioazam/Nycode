// What a view selects, resolved at open (`world-views.ts`'s `#resolve`): every spec rule the types can't state,
// checked at open — the marks it names exist, its sort keys fit, its kinds, every summary field it reads declared by
// every selected kind's summary in use, a text field ascending. Type-level: the schema parts a summary field's type
// is read from.

import { invalid } from "@earendil-works/p4/v1";
import type { Mark } from "../../../lists/facts/marks.ts";
import { sortRefusal, type ViewSpec } from "../../../lists/selections/selection-spec.ts";
import { conditionsOf, type Resolved } from "../world-view.ts";
import type { ViewsWorld } from "../world-views.ts";

/** What a summary field's values are, by its schema (`SummaryField`: numbers or texts). */
type FieldType = "text" | "number";

/** The parts of a JSON Schema a summary field's type is read from (Chord's schemas: a type, or any of several). */
type FieldSchema = {
	readonly type?: unknown;
	readonly anyOf?: readonly FieldSchema[];
	readonly oneOf?: readonly FieldSchema[];
};

/** The types of the values `schema` accepts: its own `type` (a `lit` carries one beside its `const`), or its members'. */
function typesOf(schema: FieldSchema): FieldType[] {
	const members = schema.anyOf ?? schema.oneOf;
	if (members !== undefined) return members.flatMap(typesOf);
	return schema.type === "string" ? ["text"] : ["number"];
}

/** What a view that does not resolve resolves to: nothing. */
export const UNRESOLVED: Resolved = { lineKinds: new Set(), thingKinds: new Set(), marks: new Map(), texts: new Set() };

/** Every spec rule the types can't state, checked at open: the marks it names exist, its sort keys fit, its kinds. */
export function resolveSpec(w: ViewsWorld, spec: ViewSpec): Resolved {
	const declared = w.marks();
	// Its rows carry every mark the viewer has on them: it reads every declared mark.
	const marks = new Map<string, Mark>();
	for (const [name, { value }] of declared) marks.set(name, value);
	const need = (name: string) => {
		if (!marks.has(name)) throw invalid("args", `things: no mark ${name}`);
	};
	for (const condition of conditionsOf(spec.where))
		if (condition.op === "mine" || condition.op === "before") need(condition.mark);
	for (const sort of spec.sort) if (sort.by === "mark") need(sort.mark);
	const sorted = sortRefusal(spec.sort);
	if (sorted !== undefined) throw invalid("args", `things: ${sorted}`);
	const { lines, things } = w.kindsOf(spec.of);
	const owner = spec.viewer.kind === "person" && w.isOwner(spec.viewer.person);
	if (things.size > 0 && !owner) {
		throw invalid("args", "things: a view of things is an owner's (anyone else's things are a workspace's lists)");
	}
	const fields = [
		...conditionsOf(spec.where).flatMap((condition) =>
			condition.op === "since" || condition.op === "before" ? [condition.field] : [],
		),
		...spec.sort.flatMap((sort) => (sort.by === "summary" ? [`summary.${sort.field}`] : [])),
	];
	for (const field of fields.filter((each) => each.startsWith("summary."))) {
		const name = field.slice("summary.".length);
		// Every selected kind's summary in use declares it (a kind with none declares no field).
		for (const kind of [...lines, ...things]) {
			const fieldsOf: readonly string[] = w.summaries.of(kind)?.fields ?? [];
			if (!fieldsOf.includes(name)) throw invalid("args", `things: ${kind}'s summary declares no field ${name}`);
		}
	}
	const texts = new Set<string>();
	for (const sort of spec.sort) {
		if (sort.by !== "summary") continue;
		if (!textField(w, sort.field, [...lines, ...things])) continue;
		// A text sorts ascending, as names do (a row's order fields are compared ascending).
		if (sort.dir === "desc")
			throw invalid("args", `things: summary field ${sort.field} is a text: it sorts ascending`);
		texts.add(sort.field);
	}
	return { lineKinds: spec.of.kind === "lines" ? "every" : lines, thingKinds: things, marks, texts };
}

/**
 * Whether summary field `field` holds texts in every one of `kinds` (their summaries in use: a field is declared a
 * number or a text, `SummaryField`, in any form its schema allows: `str()`, a `lit` or `oneOf` of texts), or numbers;
 * a field holding both, in one kind or across them, sorts no list.
 */
function textField(w: ViewsWorld, field: string, kinds: readonly string[]): boolean {
	const types = new Set<FieldType>();
	for (const kind of kinds) {
		// A summary's schema is an object (`defineSummary`), a JSON Schema whose properties carry their types.
		const schema = w.summaries.of(kind)?.schema as
			| { readonly properties?: Readonly<Record<string, FieldSchema>> }
			| undefined;
		const property = schema?.properties?.[field];
		if (property !== undefined) for (const type of typesOf(property)) types.add(type);
	}
	if (types.size > 1) throw invalid("args", `things: summary field ${field} holds texts and numbers`);
	return types.has("text");
}
