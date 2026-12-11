// A compile-time cache of values by schema object and base URI. A schema object reused under two resources
// compiles once per base, because its relative references resolve against the base of the place it sits in.

interface Entry<T> {
	readonly base: string;
	value: T;
	/** The values under every other base the object was met with; absent for an object met under one base. */
	others?: Map<string, T>;
}

export class BaseCache<T> {
	private readonly entries = new Map<object, Entry<T>>();

	get(node: object, base: string): T | undefined {
		const entry = this.entries.get(node);
		if (entry === undefined) return undefined;
		return entry.base === base ? entry.value : entry.others?.get(base);
	}

	set(node: object, base: string, value: T): void {
		const entry = this.entries.get(node);
		if (entry === undefined) this.entries.set(node, { base, value });
		else if (entry.base === base) entry.value = value;
		else if (entry.others === undefined) entry.others = new Map([[base, value]]);
		else entry.others.set(base, value);
	}
}
