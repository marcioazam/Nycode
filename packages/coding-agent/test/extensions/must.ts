// Shared test helper: narrow indexed access under noUncheckedIndexedAccess; throws instead of asserting.
export function must<T>(value: T, what = "value"): NonNullable<T> {
	if (value === undefined || value === null) throw new Error(`missing ${what}`);
	return value;
}
