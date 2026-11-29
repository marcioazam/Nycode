/**
 * Native guard analyzer for PowerShell commands (Breach 3 fix).
 *
 * Tokenizes PowerShell pipelines and statements, extracts `$(...)` / `& { ... }`
 * subexpressions, and detects destructive disk/system commands, recursive forced deletes,
 * download-and-execute cradles, elevation/execution-policy asks, and `readDenied` secret reads.
 */

import type { Finding } from "./lex/tokens.ts";
import { abspath, expanduser, isabs, join, normpath, realpath } from "./py-path.ts";
import { readDenied } from "./rules/read.ts";

const MAX_DEPTH = 3;
const MAX_CMD = 262_144;

const DESTRUCTIVE_CMDS = new Set([
	"format-volume",
	"clear-disk",
	"initialize-disk",
	"stop-computer",
	"restart-computer",
	"shutdown",
]);

const REMOVE_CMDS = new Set(["remove-item", "rm", "del", "ri", "rd", "rmdir", "erase"]);
const FETCH_CMDS = new Set(["invoke-webrequest", "iwr", "invoke-restmethod", "irm", "curl", "wget"]);
const EXEC_CMDS = new Set(["invoke-expression", "iex", "pwsh", "powershell", "powershell.exe", "pwsh.exe"]);
const READ_CMDS = new Set([
	"get-content",
	"gc",
	"cat",
	"type",
	"format-hex",
	"fhx",
	"copy-item",
	"cpi",
	"cp",
	"move-item",
	"mi",
	"mv",
	"compress-archive",
]);
const SELECT_STRING_CMDS = new Set(["select-string", "sls"]);
const DOWNLOAD_CRADLE_RE =
	/\b(invoke-webrequest|iwr|invoke-restmethod|irm|downloadstring|downloadfile|net\.webclient|curl|wget)\b/i;
const IO_FILE_READ_RE = /\[(?:system\.)?io\.file\]::read(?:alltext|alllines|allbytes)\s*\(\s*(['"])([^'"]+)\1/gi;
const PS_HOME_VAR_RE = /^(\$\{?HOME\}?|\$env:USERPROFILE)(?=[\\/]|$)/i;

const CATASTROPHIC_TARGETS = new Set([
	"/",
	"c:/",
	"c:",
	"c:/windows",
	"c:/windows/system32",
	"~",
	"/etc",
	"/usr",
	"/var",
	"/home",
	"/root",
	"/bin",
	"/sbin",
	"/opt",
]);

interface PsSegment {
	tokens: string[];
	piped: boolean;
}

/** Splits PowerShell command text into quote-aware tokens and pipeline/statement segments. */
function tokenizePowerShell(cmd: string): PsSegment[] {
	const segments: PsSegment[] = [];
	let current: string[] = [];
	let word = "";
	let quote: "'" | '"' | undefined;
	let piped = false;

	const flushWord = () => {
		if (word !== "") {
			current.push(word);
			word = "";
		}
	};
	const flushSegment = (nextPiped: boolean) => {
		flushWord();
		if (current.length > 0) {
			segments.push({ tokens: current, piped });
			current = [];
		}
		piped = nextPiped;
	};

	for (let i = 0; i < cmd.length; i++) {
		const ch = cmd[i];
		if (quote === "'") {
			if (ch === "'" && cmd[i + 1] === "'") {
				word += "'";
				i++;
			} else if (ch === "'") {
				quote = undefined;
			} else {
				word += ch;
			}
			continue;
		}
		if (quote === '"') {
			if (ch === "`" && i + 1 < cmd.length) {
				word += cmd[++i];
			} else if (ch === '"') {
				quote = undefined;
			} else {
				word += ch;
			}
			continue;
		}

		if (ch === "'" || ch === '"') {
			quote = ch;
			continue;
		}
		if (ch === "`" && i + 1 < cmd.length) {
			word += cmd[++i];
			continue;
		}
		if (ch === "\n" || ch === "\r" || ch === ";") {
			flushSegment(false);
			continue;
		}
		if (ch === "|" && cmd[i + 1] === "|") {
			i++;
			flushSegment(false);
			continue;
		}
		if (ch === "&" && cmd[i + 1] === "&") {
			i++;
			flushSegment(false);
			continue;
		}
		if (ch === "|") {
			flushSegment(true);
			continue;
		}
		if (ch === "<") {
			flushWord();
			current.push("<");
			continue;
		}
		if (/\s/.test(ch)) {
			flushWord();
			continue;
		}
		word += ch;
	}
	flushSegment(false);
	return segments;
}

/** Extracts `$(...)` subexpressions and `& { ... }` scriptblock bodies for recursive analysis. */
function extractSubexpressions(cmd: string): string[] {
	const bodies: string[] = [];
	let quote: "'" | '"' | undefined;
	for (let i = 0; i < cmd.length; i++) {
		const ch = cmd[i];
		if (quote) {
			if (ch === "`" && quote === '"') i++;
			else if (ch === quote) quote = undefined;
			continue;
		}
		if (ch === "'" || ch === '"') {
			quote = ch;
			continue;
		}
		if (ch === "$" && cmd[i + 1] === "(") {
			const body = readBalanced(cmd, i + 2, "(", ")");
			if (body) bodies.push(body);
		} else if (ch === "&") {
			let j = i + 1;
			while (j < cmd.length && /\s/.test(cmd[j])) j++;
			if (cmd[j] === "{") {
				const body = readBalanced(cmd, j + 1, "{", "}");
				if (body) bodies.push(body);
			}
		}
	}
	return bodies;
}

function readBalanced(text: string, start: number, open: string, close: string): string | undefined {
	let depth = 1;
	let quote: "'" | '"' | undefined;
	for (let i = start; i < text.length; i++) {
		const ch = text[i];
		if (quote) {
			if (ch === "`" && quote === '"') i++;
			else if (ch === quote) quote = undefined;
			continue;
		}
		if (ch === "'" || ch === '"') {
			quote = ch;
			continue;
		}
		if (ch === open) depth++;
		else if (ch === close) {
			depth--;
			if (depth === 0) return text.slice(start, i);
		}
	}
	return undefined;
}

function normalizePsPath(raw: string): string {
	const stripped = raw
		.trim()
		.replace(/^['"]|['"]$/g, "")
		.replaceAll("\\", "/");
	if (PS_HOME_VAR_RE.test(stripped)) return stripped.replace(PS_HOME_VAR_RE, expanduser("~"));
	return stripped.startsWith("~") ? expanduser(stripped) : stripped;
}

function checkPsReadPath(raw: string, cwd: string): Finding | undefined {
	const cleaned = normalizePsPath(raw);
	if (cleaned === "" || cleaned === "-" || /^https?:\/\//i.test(cleaned)) return undefined;
	const abs = abspath(isabs(cleaned) ? cleaned : join(cwd || process.cwd(), cleaned));
	if (readDenied(abs) || readDenied(realpath(abs))) {
		return ["deny", `leitura de segredo bloqueada: ${abs}`];
	}
	return undefined;
}

function isCatastrophicPsTarget(raw: string): boolean {
	const normalized = normalizePsPath(raw).toLowerCase().replace(/\/+$/, "") || "/";
	const home = expanduser("~").replaceAll("\\", "/").toLowerCase().replace(/\/+$/, "");
	if (normalized === home) return true;
	const collapsed = normalized.startsWith("/") ? normpath(normalized) : normalized;
	return CATASTROPHIC_TARGETS.has(collapsed) || CATASTROPHIC_TARGETS.has(normalized);
}

function hasFlag(args: string[], prefixes: readonly string[]): boolean {
	return args.some((a) => {
		const lower = a.toLowerCase();
		return lower.startsWith("-") && prefixes.some((p) => lower === p || lower.startsWith(`${p}:`));
	});
}

function flagValue(args: string[], names: readonly string[]): string | undefined {
	for (let i = 0; i < args.length; i++) {
		const lower = args[i].toLowerCase();
		for (const name of names) {
			if (lower === name && i + 1 < args.length) return args[i + 1];
			if (lower.startsWith(`${name}:`)) return args[i].slice(name.length + 1);
		}
	}
	return undefined;
}

function positionalArgs(args: string[], valueFlags: ReadonlySet<string>): string[] {
	const out: string[] = [];
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		const lower = a.toLowerCase();
		if (lower === "--") {
			out.push(...args.slice(i + 1));
			break;
		}
		if (a.startsWith("-")) {
			const colon = lower.indexOf(":");
			if (colon < 0 && valueFlags.has(lower) && i + 1 < args.length) i++;
			continue;
		}
		out.push(a);
	}
	return out;
}

/** Evaluates a PowerShell command string and returns guard findings (`deny` / `ask`). */
export function checkPowerShell(command: string, cwd = "", depth = 0): Finding[] {
	if (depth > MAX_DEPTH) return [["ask", `PowerShell aninhado além de ${MAX_DEPTH} níveis`]];
	if (command.length > MAX_CMD) return [["ask", `comando maior que ${MAX_CMD / 1024} KB: não analisado`]];

	const found: Finding[] = [];
	for (const match of command.matchAll(IO_FILE_READ_RE)) {
		const hit = checkPsReadPath(match[2], cwd);
		if (hit) found.push(hit);
	}
	for (const body of extractSubexpressions(command)) {
		found.push(...checkPowerShell(body, cwd, depth + 1));
	}

	const segments = tokenizePowerShell(command);
	let prevFetched = false;

	for (const seg of segments) {
		if (!seg.piped) prevFetched = false;
		const tokens = seg.tokens;
		for (let i = 0; i < tokens.length; i++) {
			if (tokens[i] === "<" && i + 1 < tokens.length) {
				const hit = checkPsReadPath(tokens[i + 1], cwd);
				if (hit) found.push(hit);
			}
		}

		let startIdx = 0;
		if (tokens[0] === "&" || tokens[0] === ".") startIdx = 1;
		if (startIdx >= tokens.length) continue;

		const cmd = tokens[startIdx].toLowerCase();
		const args = tokens.slice(startIdx + 1);
		const joinedArgs = args.join(" ");

		if (DESTRUCTIVE_CMDS.has(cmd)) {
			found.push(["deny", `PowerShell destrutivo: ${tokens[startIdx]}`]);
		} else if (REMOVE_CMDS.has(cmd)) {
			const rec = hasFlag(args, ["-recurse", "-rec", "-r"]);
			const force = hasFlag(args, ["-force", "-fo", "-f"]);
			const targets = [
				...(flagValue(args, ["-path", "-literalpath"])
					? [flagValue(args, ["-path", "-literalpath"]) as string]
					: []),
				...positionalArgs(args, new Set(["-path", "-literalpath", "-include", "-exclude", "-filter"])),
			];
			if (rec && force) found.push(["deny", "Remove-Item recursivo forçado"]);
			else if (rec && targets.some(isCatastrophicPsTarget)) {
				found.push(["deny", "Remove-Item recursivo em diretório raiz, home ou sistema"]);
			} else if (rec) {
				found.push(["ask", "Remove-Item recursivo"]);
			}
		} else if (EXEC_CMDS.has(cmd)) {
			const isIex = cmd === "iex" || cmd === "invoke-expression";
			const hasEnc = hasFlag(args, ["-encodedcommand", "-enc", "-ec", "-e"]);
			if (prevFetched && (isIex || hasEnc || cmd.startsWith("pwsh") || cmd.startsWith("powershell"))) {
				found.push(["deny", "PowerShell download com execução direta (iwr/irm | iex)"]);
			} else if (isIex && DOWNLOAD_CRADLE_RE.test(joinedArgs)) {
				found.push(["deny", "PowerShell download-cradle via Invoke-Expression"]);
			} else if (isIex) {
				found.push(["ask", "Invoke-Expression executa código dinâmico"]);
			} else if (hasEnc) {
				found.push(["ask", "PowerShell com -EncodedCommand"]);
			}
		} else if (cmd === "start-process" || cmd === "saps" || cmd === "start") {
			const verb = flagValue(args, ["-verb"]);
			if (verb?.toLowerCase() === "runas") found.push(["ask", "Start-Process com elevação (-Verb RunAs)"]);
		} else if (cmd === "set-executionpolicy") {
			found.push(["ask", "Set-ExecutionPolicy altera política de execução"]);
		} else if ((cmd === "stop-process" || cmd === "spps" || cmd === "kill") && hasFlag(args, ["-force", "-fo"])) {
			found.push(["ask", "Stop-Process -Force"]);
		} else if (READ_CMDS.has(cmd)) {
			const explicitPath = flagValue(args, ["-path", "-literalpath"]);
			if (explicitPath) {
				const hit = checkPsReadPath(explicitPath, cwd);
				if (hit) found.push(hit);
			}
			const pos = positionalArgs(
				args,
				new Set([
					"-path",
					"-literalpath",
					"-encoding",
					"-totalcount",
					"-tail",
					"-head",
					"-delimiter",
					"-destination",
				]),
			);
			for (const p of pos) {
				const hit = checkPsReadPath(p, cwd);
				if (hit) found.push(hit);
			}
		} else if (SELECT_STRING_CMDS.has(cmd)) {
			const explicitPath = flagValue(args, ["-path", "-literalpath"]);
			const hasExplicitPattern = flagValue(args, ["-pattern"]) !== undefined;
			if (explicitPath) {
				const hit = checkPsReadPath(explicitPath, cwd);
				if (hit) found.push(hit);
			}
			const pos = positionalArgs(args, new Set(["-path", "-literalpath", "-pattern", "-encoding", "-context"]));
			const filePos = hasExplicitPattern || explicitPath ? pos : pos.slice(1);
			for (const p of filePos) {
				const hit = checkPsReadPath(p, cwd);
				if (hit) found.push(hit);
			}
		}

		if (FETCH_CMDS.has(cmd) || DOWNLOAD_CRADLE_RE.test(tokens.join(" "))) {
			prevFetched = true;
		}
	}

	return found;
}
