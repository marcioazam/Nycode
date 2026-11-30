// PowerShell rules of the native guard: baseline Bash checks plus PowerShell-specific destructive delete,
// disk/power commands, secret/credential read, download-and-execute, Invoke-Expression, elevation,
// execution-policy, forced process termination, and -EncodedCommand checks.
import { checkBash, MAX_CMD, MAX_DEPTH } from "./bash/rules.ts";
import type { Finding } from "./lex/tokens.ts";
import { abspath, basename, expanduser, isabs, join, normpath, realpath } from "./py-path.ts";
import { readDenied } from "./rules/read.ts";

const HARD_DEPTH = 24;
const DEEP_ASK: Finding = ["ask", `shell aninhado além de ${MAX_DEPTH} níveis`];
const DOWNLOAD_EXEC_REASON = "download com execução direta em PowerShell";

const words = (s: string): Set<string> => new Set(s.split(" "));
const DESTRUCTIVE_CMDS = words("format-volume clear-disk initialize-disk stop-computer restart-computer");
const ELEVATE_CMDS = words("start-process saps start");
const STOP_PROCESS_CMDS = words("stop-process spps kill");
const REMOVE_CMDS = words("remove-item ri rm rmdir rd del erase");
const SHORT_FORCE_REMOVE_CMDS = words("rm rmdir rd del erase");
const READ_CMDS = words(
	"get-content gc cat type import-csv import-clixml import-powershelldatafile format-hex fhx copy-item cpi move-item mi compress-archive",
);
const SELECT_STRING_CMDS = words("select-string sls");
const FETCH_CMDS = words("invoke-webrequest iwr invoke-restmethod irm curl wget start-bitstransfer");
const IEX_CMDS = words("invoke-expression iex");
const PS_SHELLS = words("powershell powershell.exe pwsh pwsh.exe");
const EXEC_CMDS = words(
	"invoke-expression iex invoke-command icm powershell powershell.exe pwsh pwsh.exe cmd cmd.exe sh bash zsh dash ash python python3 node perl ruby",
);
const COMMON_NON_PATH_OPTS =
	"-include -exclude -outvariable -errorvariable -erroraction -warningaction -informationaction";
const REMOVE_NON_PATH_OPTS = words(`-filter -credential -stream ${COMMON_NON_PATH_OPTS}`);
const READ_NON_PATH_OPTS = words(
	`-totalcount -head -first -tail -last -readcount -delimiter -encoding -filter -credential -stream -destination ${COMMON_NON_PATH_OPTS}`,
);
const SELECT_NON_PATH_OPTS = words(`-pattern -encoding -context -culture ${COMMON_NON_PATH_OPTS}`);
const POSIX_SYSTEM_ROOTS = words("/home /usr /etc /bin /sbin /lib /lib64 /boot /var /opt /root /srv");
const HOME_VAR_TARGETS = words(
	// biome-ignore lint/suspicious/noTemplateCurlyInString: literal PowerShell variable expressions a command may contain
	"~ $home ${home} $env:home ${env:home} $env:userprofile ${env:userprofile} $env:homedrive ${env:homedrive} $env:systemroot ${env:systemroot} $env:windir ${env:windir} $env:systemdrive ${env:systemdrive}",
);

const WIN_DRIVE_ROOT_RE = /^[a-z]:$/i;
const WIN_SYSTEM_ROOT_RE = /^[a-z]:\/(windows|program files|program files \(x86\)|users)$/i;
const WIN_USER_PATH_RE = /^[a-z]:\/users\/[^/]+\/(.+)$/i;
const HOME_VAR_PREFIX_RE = /^(\$(?:home|env:home|env:userprofile)|\$\{(?:home|env:home|env:userprofile)\})(\/.*)?$/i;
const PROVIDER_PREFIX_RE = /^[a-z0-9_.\\]+::/i;
const ENV_GLOB_RE = /^\.env[*?]/i;
const FETCH_METHOD_RE =
	/(?:\.download(?:string|data|file)\s*\(|\.getstringasync\s*\(|(?:system\.)?net\.(?:webclient|http\.httpclient))/i;
const DOTNET_READ_RE =
	/\[(?:system\.)?io\.(?:file|streamreader)\]::(?:readalltext|readalllines|readallbytes|readlines|opentext|openread|open|new)\s*\(/gi;
const SCRIPTBLOCK_CREATE_RE = /\[(?:system\.management\.automation\.)?scriptblock\]::create\s*\(/i;
const FILE_VAR_READ_RE = /\$\{([^}]+)\}/g;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

type PsWord = { kind: "word"; value: string; raw: string; quoted: boolean; quote: "" | "'" | '"' };
type PsToken = { kind: "sep"; value: ";" | "|" | "&&" | "||" } | PsWord;

const BACKTICK_ESCAPES: Record<string, string> = {
	"0": "\0",
	a: "\x07",
	b: "\b",
	f: "\f",
	n: "\n",
	r: "\r",
	t: "\t",
	v: "\v",
};

function scanBalanced(cmd: string, start: number, open: string, close: string): [number, string] {
	let depth = 1;
	let i = start + 1;
	let quote: "" | "'" | '"' = "";
	while (i < cmd.length && depth > 0) {
		const c = cmd[i];
		if (quote === "'") {
			if (c === "'" && cmd[i + 1] === "'") {
				i += 2;
				continue;
			}
			if (c === "'") quote = "";
		} else if (quote === '"') {
			if (c === "`" && i + 1 < cmd.length) {
				i += 2;
				continue;
			}
			if (c === '"') quote = "";
		} else {
			if (c === "`" && i + 1 < cmd.length) {
				i += 2;
				continue;
			}
			if (c === "'" || c === '"') quote = c;
			else if (c === open) depth++;
			else if (c === close) depth--;
		}
		i++;
	}
	return [i, cmd.slice(start + 1, depth === 0 ? i - 1 : cmd.length)];
}

/** Linear-time PowerShell tokenizer preserving balanced groups and extracting inner blocks/subexpressions. */
function tokenizePs(cmd: string): { tokens: PsToken[]; inners: string[] } {
	const tokens: PsToken[] = [];
	const inners: string[] = [];
	let val = "";
	let raw = "";
	let active = false;
	let parts = 0;
	let quoteKind: "" | "'" | '"' = "";

	const flush = (): void => {
		if (!active) return;
		const quoted = parts === 1 && quoteKind !== "";
		tokens.push({ kind: "word", value: val, raw, quoted, quote: quoted ? quoteKind : "" });
		val = "";
		raw = "";
		active = false;
		parts = 0;
		quoteKind = "";
	};

	const consumeGroup = (start: number, openIdx: number, open: string, close: string): number => {
		const [nextIdx, inner] = scanBalanced(cmd, openIdx, open, close);
		inners.push(inner);
		const slice = cmd.slice(start, nextIdx);
		val += slice;
		raw += slice;
		return nextIdx;
	};

	let i = 0;
	while (i < cmd.length) {
		const c = cmd[i];
		if (c === " " || c === "\t" || c === "\r") {
			flush();
			i++;
		} else if (c === "\n") {
			flush();
			tokens.push({ kind: "sep", value: ";" });
			i++;
		} else if (c === "<" && cmd[i + 1] === "#") {
			flush();
			const end = cmd.indexOf("#>", i + 2);
			i = end < 0 ? cmd.length : end + 2;
		} else if (c === "#" && !active) {
			const end = cmd.indexOf("\n", i + 1);
			i = end < 0 ? cmd.length : end;
		} else if (c === "`" && (cmd[i + 1] === "\n" || (cmd[i + 1] === "\r" && cmd[i + 2] === "\n"))) {
			i += cmd[i + 1] === "\r" ? 3 : 2;
		} else if ((c === "&" && cmd[i + 1] === "&") || (c === "|" && cmd[i + 1] === "|")) {
			flush();
			tokens.push({ kind: "sep", value: c === "&" ? "&&" : "||" });
			i += 2;
		} else if (c === ";" || c === "|") {
			flush();
			tokens.push({ kind: "sep", value: c });
			i++;
		} else if (c === "'") {
			active = true;
			parts++;
			quoteKind = "'";
			raw += "'";
			i++;
			while (i < cmd.length) {
				if (cmd[i] === "'" && cmd[i + 1] === "'") {
					val += "'";
					raw += "''";
					i += 2;
				} else if (cmd[i] === "'") {
					raw += "'";
					i++;
					break;
				} else {
					val += cmd[i];
					raw += cmd[i];
					i++;
				}
			}
		} else if (c === '"') {
			active = true;
			parts++;
			quoteKind = '"';
			raw += '"';
			i++;
			while (i < cmd.length) {
				const ch = cmd[i];
				if (ch === "`" && i + 1 < cmd.length) {
					const next = cmd[i + 1];
					val += BACKTICK_ESCAPES[next] ?? next;
					raw += `\`${next}`;
					i += 2;
				} else if (ch === "$" && cmd[i + 1] === "(") {
					i = consumeGroup(i, i + 1, "(", ")");
				} else if (ch === '"' && cmd[i + 1] === '"') {
					val += '"';
					raw += '""';
					i += 2;
				} else if (ch === '"') {
					raw += '"';
					i++;
					break;
				} else {
					val += ch;
					raw += ch;
					i++;
				}
			}
		} else if (c === "$" && cmd[i + 1] === "(") {
			active = true;
			parts++;
			quoteKind = "";
			i = consumeGroup(i, i + 1, "(", ")");
		} else if (c === "(" || c === "{") {
			active = true;
			parts++;
			quoteKind = "";
			i = consumeGroup(i, i, c, c === "(" ? ")" : "}");
		} else if (c === "`" && i + 1 < cmd.length) {
			active = true;
			parts++;
			quoteKind = "";
			val += cmd[i + 1];
			raw += cmd.slice(i, i + 2);
			i += 2;
		} else {
			active = true;
			if (parts === 0 || quoteKind !== "") {
				parts++;
				quoteKind = "";
			}
			val += c;
			raw += c;
			i++;
		}
	}
	flush();
	return { tokens, inners };
}

function splitPsSegments(tokens: PsToken[]): Array<[PsWord[], boolean]> {
	const out: Array<[PsWord[], boolean]> = [];
	let cur: PsWord[] = [];
	let piped = false;
	for (const tok of tokens) {
		if (tok.kind === "sep") {
			if (cur.length > 0) out.push([cur, piped]);
			cur = [];
			piped = tok.value === "|";
		} else cur.push(tok);
	}
	if (cur.length > 0) out.push([cur, piped]);
	return out;
}

function cmdletName(raw: string): string {
	const normalized = raw.replaceAll("\\", "/").toLowerCase();
	const slash = normalized.lastIndexOf("/");
	return slash >= 0 ? normalized.slice(slash + 1) : normalized;
}

function parseParam(word: PsWord): { name: string; attached: string | undefined } | undefined {
	if (word.quoted || !word.value.startsWith("-") || word.value.length < 2) return undefined;
	const colon = word.value.indexOf(":");
	return colon >= 0
		? { name: word.value.slice(0, colon).toLowerCase(), attached: word.value.slice(colon + 1) }
		: { name: word.value.toLowerCase(), attached: undefined };
}

const isParamPrefix = (name: string, full: string, minLen: number): boolean =>
	name.length >= minLen && full.startsWith(name);

const isPathParam = (name: string): boolean =>
	isParamPrefix(name, "-path", 2) || isParamPrefix(name, "-literalpath", 3) || name === "-lp" || name === "-pspath";

const isSwitchEnabled = (attached: string | undefined): boolean => {
	if (attached === undefined) return true;
	const v = attached.trim().toLowerCase();
	return v !== "$false" && v !== "false" && v !== "0";
};

function stripQuotes(text: string): string {
	let trimmed = text.trim();
	while (trimmed.length >= 2 && trimmed.startsWith("(") && trimmed.endsWith(")")) {
		trimmed = trimmed.slice(1, -1).trim();
	}
	if (
		trimmed.length >= 2 &&
		((trimmed.startsWith("'") && trimmed.endsWith("'")) || (trimmed.startsWith('"') && trimmed.endsWith('"')))
	) {
		return trimmed.slice(1, -1);
	}
	return trimmed;
}

function splitPathCandidate(word: PsWord): string[] {
	if (word.quoted) return [word.value];
	return word.value
		.split(",")
		.map((part) => stripQuotes(part))
		.filter((part) => part !== "");
}

function stripTrailingSlashes(text: string): string {
	let end = text.length;
	for (;;) {
		if (end >= 1 && text[end - 1] === "/") end -= 1;
		else if (end >= 2 && text[end - 1] === "*" && text[end - 2] === "/") end -= 2;
		else break;
	}
	return text.slice(0, end);
}

function catastrophicPsTarget(rawTarget: string): boolean {
	const cleaned = stripQuotes(rawTarget).replace(PROVIDER_PREFIX_RE, "").replaceAll("\\", "/");
	if (cleaned === "") return false;
	const collapsed = cleaned.startsWith("/") ? normpath(cleaned).replace(/^\/+/, "/") : cleaned.replace(/\/+/g, "/");
	const stripped = stripTrailingSlashes(collapsed);
	return (
		(stripped === "" && cleaned.startsWith("/")) ||
		POSIX_SYSTEM_ROOTS.has(stripped) ||
		HOME_VAR_TARGETS.has(stripped.toLowerCase()) ||
		stripped === expanduser("~") ||
		WIN_DRIVE_ROOT_RE.test(stripped) ||
		WIN_SYSTEM_ROOT_RE.test(stripped)
	);
}

function isPsSecretPath(rawPath: string, cwd: string): boolean {
	const cleaned = stripQuotes(rawPath).replace(PROVIDER_PREFIX_RE, "").replaceAll("\\", "/");
	if (cleaned === "") return false;
	const home = expanduser("~");
	const homeVarMatch = HOME_VAR_PREFIX_RE.exec(cleaned);
	const expanded = homeVarMatch
		? `${home.replace(/\/+$/, "")}${homeVarMatch[2] ?? ""}`
		: cleaned.startsWith("~")
			? expanduser(cleaned)
			: cleaned;
	const resolved = abspath(isabs(expanded) ? expanded : join(cwd || process.cwd(), expanded));
	if (readDenied(resolved) || readDenied(realpath(resolved))) return true;
	const base = basename(resolved);
	if (ENV_GLOB_RE.test(base)) return true;
	if (base !== base.toLowerCase() && readDenied(join(cwd || process.cwd(), base.toLowerCase()))) return true;
	const winUserMatch = WIN_USER_PATH_RE.exec(cleaned);
	return winUserMatch !== null && readDenied(normpath(join(home, winUserMatch[1])));
}

function hasRunAsVerb(args: PsWord[]): boolean {
	for (let i = 0; i < args.length; i++) {
		const param = parseParam(args[i]);
		if (!param || !isParamPrefix(param.name, "-verb", 2)) continue;
		const value = param.attached !== undefined ? stripQuotes(param.attached) : args[i + 1]?.value;
		if (value?.toLowerCase() === "runas") return true;
	}
	return false;
}

function checkRemoveItem(name: string, args: PsWord[]): Finding[] {
	const found: Finding[] = [];
	let rec = false;
	let force = false;
	const targets: string[] = [];
	const allowShortForce = SHORT_FORCE_REMOVE_CMDS.has(name);

	for (let i = 0; i < args.length; i++) {
		const param = parseParam(args[i]);
		if (!param) {
			targets.push(...splitPathCandidate(args[i]));
			continue;
		}
		const { name: pName, attached } = param;
		if (isParamPrefix(pName, "-recurse", 2) || pName === "--recursive") {
			if (isSwitchEnabled(attached)) rec = true;
		} else if (isParamPrefix(pName, "-force", 3) || pName === "--force" || (allowShortForce && pName === "-f")) {
			if (isSwitchEnabled(attached)) force = true;
		} else if (attached === undefined && /^-[rfiv]+$/i.test(pName) && pName.length > 2) {
			if (pName.includes("r")) rec = true;
			if (pName.includes("f")) force = true;
		} else if (isPathParam(pName)) {
			if (attached !== undefined) targets.push(...attached.split(",").map(stripQuotes).filter(Boolean));
			else if (i + 1 < args.length) targets.push(...splitPathCandidate(args[++i]));
		} else if (
			attached === undefined &&
			[...REMOVE_NON_PATH_OPTS].some((o) => o.startsWith(pName) && pName.length >= 3)
		) {
			if (i + 1 < args.length) i++;
		}
	}

	if (rec && targets.some(catastrophicPsTarget)) {
		found.push(["deny", "Remove-Item recursivo em diretório raiz, home ou sistema"]);
	}
	if (rec && force) found.push(["deny", "Remove-Item recursivo forçado"]);
	else if (rec) found.push(["ask", "Remove-Item recursivo"]);
	return found;
}

function collectReadTargets(
	args: PsWord[],
	nonPathOpts: Set<string>,
	skipFirstPositionalWithoutPattern: boolean,
): string[] {
	const targets: string[] = [];
	const positional: string[] = [];
	let hasExplicitPattern = false;

	for (let i = 0; i < args.length; i++) {
		const param = parseParam(args[i]);
		if (!param) {
			positional.push(...splitPathCandidate(args[i]));
			continue;
		}
		const { name: pName, attached } = param;
		if (isParamPrefix(pName, "-pattern", 4)) {
			hasExplicitPattern = true;
			if (attached === undefined && i + 1 < args.length) i++;
		} else if (isPathParam(pName)) {
			if (attached !== undefined) targets.push(...attached.split(",").map(stripQuotes).filter(Boolean));
			else if (i + 1 < args.length) targets.push(...splitPathCandidate(args[++i]));
		} else if (attached === undefined && [...nonPathOpts].some((o) => o.startsWith(pName) && pName.length >= 3)) {
			if (i + 1 < args.length) i++;
		}
	}

	return [
		...targets,
		...(skipFirstPositionalWithoutPattern && !hasExplicitPattern ? positional.slice(1) : positional),
	];
}

function checkDotNetReads(wordsList: PsWord[], cwd: string): Finding[] {
	const found: Finding[] = [];
	for (const word of wordsList) {
		if (word.quoted) continue;
		const text = word.raw;
		for (const match of text.matchAll(DOTNET_READ_RE)) {
			const [, argList] = scanBalanced(text, (match.index ?? 0) + match[0].length - 1, "(", ")");
			const firstArg = argList.split(",")[0]?.trim() ?? "";
			if (firstArg && isPsSecretPath(firstArg, cwd)) {
				found.push(["deny", `leitura de segredo bloqueada: ${stripQuotes(firstArg)}`]);
			}
		}
		for (const match of text.matchAll(FILE_VAR_READ_RE)) {
			const candidate = match[1];
			if (
				(candidate.includes("/") || candidate.includes("\\") || candidate.includes(":")) &&
				isPsSecretPath(candidate, cwd)
			) {
				found.push(["deny", `leitura de segredo bloqueada: ${candidate}`]);
			}
		}
	}
	return found;
}

function hasFetchInCode(code: string, depth: number): boolean {
	if (depth > HARD_DEPTH) return false;
	if (FETCH_METHOD_RE.test(code)) return true;
	const { tokens, inners } = tokenizePs(code);
	return (
		splitPsSegments(tokens).some(([seg]) => segmentHasFetch(seg, depth + 1)) ||
		inners.some((inner) => hasFetchInCode(inner, depth + 1))
	);
}

function wordHasFetch(word: PsWord, depth: number): boolean {
	if (word.quote === "'") return false;
	if (!word.quoted && FETCH_METHOD_RE.test(word.value)) return true;
	if (word.raw.includes("(") || word.raw.includes("{")) {
		return tokenizePs(word.raw).inners.some((inner) => hasFetchInCode(inner, depth + 1));
	}
	return false;
}

function segmentHasFetch(wordsList: PsWord[], depth: number): boolean {
	if (wordsList.length === 0) return false;
	let start = !wordsList[0].quoted && (wordsList[0].value === "&" || wordsList[0].value === ".") ? 1 : 0;
	if (
		start + 1 < wordsList.length &&
		!wordsList[start].quoted &&
		wordsList[start].value.startsWith("$") &&
		!wordsList[start + 1].quoted &&
		wordsList[start + 1].value === "="
	) {
		start += 2;
	}
	if (start >= wordsList.length) return false;
	const name = cmdletName(wordsList[start].value);
	if (FETCH_CMDS.has(name)) return true;
	if (
		name === "new-object" &&
		wordsList.slice(start + 1).some((w) => /(?:system\.)?net\.(?:webclient|http\.httpclient)/i.test(w.value))
	) {
		return true;
	}
	return wordsList.slice(start).some((w) => wordHasFetch(w, depth));
}

function referencesFetchedVar(wordsList: PsWord[], fetchedVars: Set<string>): boolean {
	if (fetchedVars.size === 0) return false;
	for (const word of wordsList) {
		if (word.quote === "'") continue;
		const lower = word.value.toLowerCase();
		for (const v of fetchedVars) {
			const idx = lower.indexOf(v);
			if (idx >= 0) {
				const after = lower[idx + v.length];
				if (after === undefined || !/[a-z0-9_]/i.test(after)) return true;
			}
		}
	}
	return false;
}

function decodeEncodedCommand(rawB64: string): string | undefined {
	const cleaned = stripQuotes(rawB64).trim();
	if (cleaned.length < 4 || cleaned.length % 4 !== 0 || !BASE64_RE.test(cleaned)) return undefined;
	const decoded = Buffer.from(cleaned, "base64").toString("utf16le").replaceAll("\0", "");
	return decoded.trim().length > 0 ? decoded : undefined;
}

function checkShellOptions(name: string, args: PsWord[], cwd: string, depth: number): Finding[] {
	const found: Finding[] = [];
	const isPsShell = PS_SHELLS.has(name);
	for (let i = 0; i < args.length; i++) {
		const param = parseParam(args[i]);
		if (!param) continue;
		const { name: pName, attached } = param;
		const isEncodedFlag = isPsShell
			? isParamPrefix(pName, "-encodedcommand", 2) || pName === "-ec"
			: isParamPrefix(pName, "-encodedcommand", 4);
		if (isEncodedFlag) {
			const payload = attached ?? (i + 1 < args.length ? args[++i].value : undefined);
			if (isPsShell || (payload !== undefined && BASE64_RE.test(stripQuotes(payload)))) {
				found.push(["ask", "comando codificado em PowerShell (-EncodedCommand)"]);
				const decoded = payload !== undefined ? decodeEncodedCommand(payload) : undefined;
				if (decoded !== undefined) found.push(...checkPs(decoded, cwd, depth + 1));
			}
		} else if (isPsShell && isParamPrefix(pName, "-command", 2)) {
			const script =
				attached !== undefined
					? stripQuotes(attached)
					: i + 1 < args.length
						? i + 2 === args.length
							? args[i + 1].value
							: args
									.slice(i + 1)
									.map((w) => w.raw)
									.join(" ")
						: undefined;
			if (script !== undefined) found.push(...checkPs(script, cwd, depth + 1));
			break;
		}
	}
	return found;
}

function checkPsSegment(
	wordsList: PsWord[],
	piped: boolean,
	prevFetch: boolean,
	fetchedVars: Set<string>,
	cwd: string,
	depth: number,
): [Finding[], boolean] {
	if (wordsList.length === 0) return [[], false];
	const found: Finding[] = checkDotNetReads(wordsList, cwd);

	if (
		wordsList.length >= 3 &&
		!wordsList[0].quoted &&
		/^\$[a-z0-9_:]+$/i.test(wordsList[0].value) &&
		!wordsList[1].quoted &&
		wordsList[1].value === "="
	) {
		const [rhsFindings, rhsFetched] = checkPsSegment(wordsList.slice(2), false, false, fetchedVars, cwd, depth);
		found.push(...rhsFindings);
		if (rhsFetched) fetchedVars.add(wordsList[0].value.toLowerCase());
		return [found, rhsFetched];
	}

	const hasFetch = segmentHasFetch(wordsList, depth);
	const receivesDownload = (argsToCheck: PsWord[]): boolean =>
		(piped && prevFetch) ||
		argsToCheck.some((w) => wordHasFetch(w, depth)) ||
		referencesFetchedVar(argsToCheck, fetchedVars);

	if (!wordsList[0].quoted && (wordsList[0].value === "&" || wordsList[0].value === ".")) {
		const rest = wordsList.slice(1);
		if (receivesDownload(rest)) found.push(["deny", DOWNLOAD_EXEC_REASON]);
		if (rest.length > 0) found.push(...checkPsSegment(rest, piped, prevFetch, fetchedVars, cwd, depth)[0]);
		return [found, hasFetch];
	}

	for (const word of wordsList) {
		if (!word.quoted && SCRIPTBLOCK_CREATE_RE.test(word.raw)) {
			if (wordHasFetch(word, depth) || referencesFetchedVar([word], fetchedVars)) {
				found.push(["deny", DOWNLOAD_EXEC_REASON]);
			}
		}
	}

	const name = cmdletName(wordsList[0].value);
	const args = wordsList.slice(1);

	if (piped && prevFetch && (name === "foreach-object" || name === "%")) {
		if (args.some((a) => !a.quoted && /\b(?:iex|invoke-expression)\b/i.test(a.value))) {
			found.push(["deny", DOWNLOAD_EXEC_REASON]);
		}
	}

	if (DESTRUCTIVE_CMDS.has(name)) found.push(["deny", `PowerShell destrutivo: ${wordsList[0].value}`]);
	if (REMOVE_CMDS.has(name)) found.push(...checkRemoveItem(name, args));
	if (ELEVATE_CMDS.has(name) && hasRunAsVerb(args)) {
		found.push(["ask", "Start-Process com elevação (-Verb RunAs)"]);
	}
	if (name === "set-executionpolicy") {
		found.push(["ask", "Set-ExecutionPolicy altera política de execução"]);
	}
	if (
		STOP_PROCESS_CMDS.has(name) &&
		args.some((a) => {
			const p = parseParam(a);
			return p !== undefined && isParamPrefix(p.name, "-force", 3) && isSwitchEnabled(p.attached);
		})
	) {
		found.push(["ask", "Stop-Process -Force"]);
	}

	if (READ_CMDS.has(name)) {
		for (const target of collectReadTargets(args, READ_NON_PATH_OPTS, false)) {
			if (isPsSecretPath(target, cwd)) found.push(["deny", `leitura de segredo bloqueada: ${target}`]);
		}
	} else if (SELECT_STRING_CMDS.has(name)) {
		for (const target of collectReadTargets(args, SELECT_NON_PATH_OPTS, true)) {
			if (isPsSecretPath(target, cwd)) found.push(["deny", `leitura de segredo bloqueada: ${target}`]);
		}
	} else if (name === "new-object" && args.some((a) => /(?:system\.)?io\.streamreader/i.test(a.value))) {
		for (const arg of args) {
			if (/(?:system\.)?io\.streamreader/i.test(arg.value) || parseParam(arg)) continue;
			for (const target of splitPathCandidate(arg)) {
				if (isPsSecretPath(target, cwd)) found.push(["deny", `leitura de segredo bloqueada: ${target}`]);
			}
		}
	}

	if (EXEC_CMDS.has(name) && receivesDownload(args)) found.push(["deny", DOWNLOAD_EXEC_REASON]);

	if (IEX_CMDS.has(name)) {
		found.push(["ask", "Invoke-Expression executa código dinâmico"]);
		for (const arg of args) {
			const param = parseParam(arg);
			if (param) {
				if (isParamPrefix(param.name, "-command", 2) && param.attached !== undefined) {
					found.push(...checkPs(stripQuotes(param.attached), cwd, depth + 1));
				}
			} else if (arg.quoted) {
				found.push(...checkPs(arg.value, cwd, depth + 1));
			}
		}
	}

	found.push(...checkShellOptions(name, args, cwd, depth));
	return [found, hasFetch];
}

function checkPs(cmd: string, cwd: string, depth: number): Finding[] {
	if (depth > HARD_DEPTH) return [DEEP_ASK];
	const found: Finding[] = depth > MAX_DEPTH ? [DEEP_ASK] : [];
	const { tokens, inners } = tokenizePs(cmd);
	for (const inner of inners) found.push(...checkPs(inner, cwd, depth + 1));
	const fetchedVars = new Set<string>();
	let prevFetch = false;
	for (const [seg, piped] of splitPsSegments(tokens)) {
		if (!piped) prevFetch = false;
		const [segFindings, segFetched] = checkPsSegment(seg, piped, prevFetch, fetchedVars, cwd, depth);
		found.push(...segFindings);
		if (segFetched) prevFetch = true;
	}
	return found;
}

/** Findings of a PowerShell command: baseline Bash rules combined with PowerShell-specific rules. */
export function checkPowerShell(cmd: string, cwd = ""): Finding[] {
	const baseline = checkBash(cmd, cwd);
	if (cmd.length > MAX_CMD) return baseline;
	return [...baseline, ...checkPs(cmd, cwd, 0)];
}
