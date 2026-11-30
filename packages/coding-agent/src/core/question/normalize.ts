// Arguments as some models and gateways send them, made valid before the schema check: `questions` or `options`
// serialized as a JSON string (seen behind vLLM and LiteLLM), and carriage returns that redraw a terminal line (a lone
// `\r` lets text overwrite what precedes it on screen).

/** `\r\n` and `\r` read as newlines are left as `\n`; a lone `\r` is dropped. */
export function normalizeLineTerminators(text: string): string {
	return text.replace(/\r\n/g, "\n").replace(/\r/g, "");
}

const TEXT_FIELDS = ["question", "header", "label", "description", "preview"];

/** The arguments with double-encoded lists decoded and every text field's line terminators normalized. */
export function prepareQuestionArguments(raw: unknown): unknown {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return raw;
	const args = { ...(raw as Record<string, unknown>) };
	for (const key of TEXT_FIELDS) if (typeof args[key] === "string") args[key] = normalizeLineTerminators(args[key]);
	if (args.options !== undefined) args.options = decodeList(args.options).map(prepareQuestionArguments);
	if (args.questions !== undefined) args.questions = decodeList(args.questions).map(prepareQuestionArguments);
	return args;
}

/** A list, or a string holding one as JSON; anything else is left for the schema to reject. */
function decodeList(value: unknown): unknown[] {
	if (Array.isArray(value)) return value;
	if (typeof value !== "string") return [value];
	try {
		const parsed: unknown = JSON.parse(value);
		return Array.isArray(parsed) ? parsed : [value];
	} catch {
		return [value];
	}
}
