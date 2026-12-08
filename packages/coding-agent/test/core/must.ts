// Shared test helper: narrow indexed access under noUncheckedIndexedAccess; throws instead of asserting.
export function must<T>(value: T | undefined, what: string): T {
	if (value === undefined) throw new Error(`expected ${what}`);
	return value;
}
