// Assertion helpers shared by the telemetry tests of this directory.

export function must<T>(value: T | undefined, what: string): T {
	if (value === undefined) throw new Error(`expected ${what} to be defined`);
	return value;
}
