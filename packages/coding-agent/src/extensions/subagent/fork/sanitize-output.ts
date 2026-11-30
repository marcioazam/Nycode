/**
 * Anti-injection sanitization for subagent handback outputs.
 *
 * Neutralizes reserved harness XML delimiters and forged conversation role prefixes
 * in child output without deleting legitimate content, appends an explicit harness
 * warning when instruction-shaped patterns matched, and wraps the output in an
 * untrusted-data envelope (`<subagent_report ...>`).
 */

const RESERVED_TAG_RE =
	/<(\/?)(system-reminder|available-deferred-tools|fast_mode_info|memory|command-message)(\b[^>]*)>/gi;

const FORGED_ROLE_RE = /^(Human|Assistant):/gm;

export interface SanitizeOutputMeta {
	agent: string;
	runId?: string;
	/** When false, skip the `<subagent_report>` wrapper and return only sanitized text + warning. Default: true. */
	wrapXml?: boolean;
}

export interface SanitizedOutput {
	text: string;
	matchedPatterns: string[];
}

function escapeXmlAttr(value: string): string {
	return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** Neutralize reserved harness XML tags and forged role headers in raw subagent text. */
export function sanitizeSubagentText(raw: string): SanitizedOutput {
	const matched = new Set<string>();

	let sanitized = raw.replace(RESERVED_TAG_RE, (_full, slash: string, tag: string, rest: string) => {
		matched.add(`<${slash}${tag.toLowerCase()}>`);
		return `&lt;${slash}${tag}${rest}>`;
	});

	sanitized = sanitized.replace(FORGED_ROLE_RE, (_full, role: string) => {
		matched.add(`${role}:`);
		return `\\${role}:`;
	});

	const matchedPatterns = [...matched];
	if (matchedPatterns.length > 0) {
		const notice = `[harness: subagent output matched instruction-shaped pattern(s): ${matchedPatterns.join(", ")}]`;
		sanitized = sanitized ? `${sanitized}\n${notice}` : notice;
	}

	return { text: sanitized, matchedPatterns };
}

/**
 * Sanitize subagent output and optionally wrap in `<subagent_report ... trust="untrusted-tool-data">`.
 * Idempotent on already-wrapped reports so double wrapping cannot occur across handoff layers.
 */
export function sanitizeSubagentOutput(raw: string, meta?: SanitizeOutputMeta): SanitizedOutput {
	const { text, matchedPatterns } = sanitizeSubagentText(raw);
	if (!meta || meta.wrapXml === false) {
		return { text, matchedPatterns };
	}
	if (text.trimStart().startsWith("<subagent_report ") && text.trimEnd().endsWith("</subagent_report>")) {
		return { text, matchedPatterns };
	}
	const agentAttr = escapeXmlAttr(meta.agent);
	const runAttr = meta.runId ? ` run_id="${escapeXmlAttr(meta.runId)}"` : "";
	return {
		text: `<subagent_report agent="${agentAttr}"${runAttr} trust="untrusted-tool-data">\n${text}\n</subagent_report>`,
		matchedPatterns,
	};
}
