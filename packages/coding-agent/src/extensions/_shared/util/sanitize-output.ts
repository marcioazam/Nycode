/**
 * Anti-injection sanitization for third-party text that reaches the model: subagent handbacks and command output.
 *
 * Neutralizes reserved harness XML delimiters and forged conversation role prefixes
 * without deleting legitimate content, appends an explicit harness warning when
 * instruction-shaped patterns matched, and wraps the text in an untrusted-data
 * envelope (`<subagent_report ...>` for subagents, `<command_output ...>` for command output).
 */

import { escapeXmlAttr } from "../../../text/xml-escape.ts";

const RESERVED_TAG_RE =
	/<(\/?)(system-reminder|available-deferred-tools|fast_mode_info|memory|command-message|subagent_report|command_output)(\b[^>]*)>/gi;

const FORGED_ROLE_RE = /^(Human|Assistant):/gm;

const WRAPPED_REPORT_RE =
	/^(<subagent_report(?:\s+agent="[^"\n<>]*")?(?:\s+run_id="[^"\n<>]*")?\s+trust="untrusted-tool-data">)\n([\s\S]*)\n(<\/subagent_report>)$/;

const SUBAGENT_REPORT_TAG_RE = /<\/?subagent_report\b/i;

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

/** Neutralize reserved harness XML tags and forged role headers in raw text; `source` names it in the warning. */
export function neutralizeInstructionDelimiters(raw: string, source: string): SanitizedOutput {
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
		// Names escaped like the tags themselves: a raw `</subagent_report>` here would close the envelope.
		// nosemgrep: javascript.audit.detect-replaceall-sanitization.detect-replaceall-sanitization -- not HTML: only stops a pattern name from closing the plain-text envelope tag
		const named = matchedPatterns.map((pattern) => pattern.replaceAll("<", "&lt;")).join(", ");
		const notice = `[harness: ${source} matched instruction-shaped pattern(s): ${named}]`;
		sanitized = sanitized ? `${sanitized}\n${notice}` : notice;
	}

	return { text: sanitized, matchedPatterns };
}

/** Neutralize reserved harness XML tags and forged role headers in raw subagent text. */
export function sanitizeSubagentText(raw: string): SanitizedOutput {
	return neutralizeInstructionDelimiters(raw, "subagent output");
}

/**
 * Command output (a run's log tail) as data: delimiters neutralized, inside
 * `<command_output ... trust="untrusted-tool-data">`.
 */
export function fenceCommandOutput(raw: string, runId: string): string {
	const neutralized = neutralizeInstructionDelimiters(raw, "command output").text;
	return `<command_output run_id="${escapeXmlAttr(runId)}" trust="untrusted-tool-data">\n${neutralized}\n</command_output>`;
}

/**
 * Sanitize subagent output and optionally wrap in `<subagent_report ... trust="untrusted-tool-data">`.
 * Idempotent on already-wrapped reports so double wrapping cannot occur across handoff layers.
 */
export function sanitizeSubagentOutput(raw: string, meta?: SanitizeOutputMeta): SanitizedOutput {
	if (!meta || meta.wrapXml === false) {
		return sanitizeSubagentText(raw);
	}
	const trimmed = raw.trim();
	const wrapped = WRAPPED_REPORT_RE.exec(trimmed);
	if (wrapped !== null) {
		const openTag = wrapped[1] ?? "";
		const inner = wrapped[2] ?? "";
		const closeTag = wrapped[3] ?? "";
		if (!SUBAGENT_REPORT_TAG_RE.test(inner)) {
			const sanitizedInner = sanitizeSubagentText(inner);
			return {
				text: `${openTag}\n${sanitizedInner.text}\n${closeTag}`,
				matchedPatterns: sanitizedInner.matchedPatterns,
			};
		}
	}
	const { text, matchedPatterns } = sanitizeSubagentText(raw);
	const agentAttr = escapeXmlAttr(meta.agent);
	const runAttr = meta.runId ? ` run_id="${escapeXmlAttr(meta.runId)}"` : "";
	return {
		text: `<subagent_report agent="${agentAttr}"${runAttr} trust="untrusted-tool-data">\n${text}\n</subagent_report>`,
		matchedPatterns,
	};
}
