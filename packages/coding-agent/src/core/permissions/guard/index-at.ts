/** Index proved by the surrounding length check; fail closed if that invariant is ever broken. */
export function at<T>(values: readonly T[], index: number): T {
	const value = values[index];
	if (value === undefined) throw new Error("guard index out of bounds");
	return value;
}
