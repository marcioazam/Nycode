export function must<T>(value: T | null | undefined, what: string): T {
	if (value === undefined || value === null) throw new Error(`expected ${what}`);
	return value;
}
