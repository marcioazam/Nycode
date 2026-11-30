// Secret-read and secret-laundering rules for Bash segments: closes shell bypasses of `rules/read.ts`
// (`cat .env`, `< .env`, `cp .env /tmp/x`, `curl -d @.env`, `cat ~/.gcloud/...`, etc.).
import { type Finding, shortFlags } from "../lex/tokens.ts";
import { isSecretFile } from "./read.ts";

/** Commands whose positional operands are directly read as input files. */
const DIRECT_READ_CMDS = new Set([
	"cat",
	"head",
	"tail",
	"less",
	"more",
	"base64",
	"xxd",
	"hexdump",
	"od",
	"strings",
	"nl",
	"tac",
	"rev",
	"cut",
	"sort",
	"uniq",
	"wc",
	"bat",
	"source",
	".",
	"diff",
	"cmp",
	"comm",
	"paste",
	"fold",
	"fmt",
	"pr",
	"iconv",
	"file",
]);

/** Commands where the first positional is a pattern/script unless `-e`/`-f` provides it. */
const PATTERN_FIRST_CMDS = new Set(["grep", "egrep", "fgrep", "rg", "awk", "gawk", "mawk", "sed", "jq", "yq"]);
const YQ_SUBCOMMANDS = new Set(["eval", "e", "eval-all", "ea"]);

/** Commands that copy, move, link, or archive source files (secret laundering). */
const LAUNDER_SOURCE_CMDS = new Set(["cp", "mv", "ln", "install", "rsync"]);
const LAUNDER_ALL_POS_CMDS = new Set(["tar", "zip", "gzip", "bzip2", "xz", "scp"]);

/** Value-taking flags per command so their option arguments are not mistaken for filenames (or vice versa). */
const HEAD_TAIL_VAL_OPTS = new Set(["-n", "-c", "--lines", "--bytes"]);
const GREP_VAL_OPTS = new Set([
	"-e",
	"--regexp",
	"-f",
	"--file",
	"-m",
	"--max-count",
	"-A",
	"-B",
	"-C",
	"--after-context",
	"--before-context",
	"--context",
	"--include",
	"--exclude",
	"--exclude-dir",
	"-g",
	"--glob",
	"-t",
	"--type",
	"-T",
	"--type-not",
]);
const SED_VAL_OPTS = new Set(["-e", "--expression", "-f", "--file"]);
const AWK_VAL_OPTS = new Set(["-F", "-v", "-f", "--file"]);
const JQ_VAL_OPTS = new Set(["-f", "--from-file", "--arg", "--argjson", "--slurpfile", "--rawfile", "-L"]);
const CP_MV_VAL_OPTS = new Set(["-t", "--target-directory", "-S", "--suffix", "--backup"]);

const CURL_DATA_FLAGS = new Set([
	"-d",
	"--data",
	"--data-ascii",
	"--data-binary",
	"--data-raw",
	"--data-urlencode",
	"-F",
	"--form",
	"--form-string",
]);
const CURL_FILE_FLAGS = new Set(["-T", "--upload-file", "-K", "--config", "--netrc-file", "-E", "--cert", "--key"]);

const DIGITS_RE = /^\d+$/;
const REDIRECT_TOKENS = new Set([">", ">>", ">|", "&>", ">&", "&>>", "<", "<>", "<<", "<<-", "<<<", "<&"]);
const FD_REDIRECT_TOKENS = new Set([">", ">>", ">|", "<", "<>", ">&", "<&"]);

/** Removes shell redirection operator/target pairs from an argument list so positionals reflect real operands. */
function stripRedirects(args: string[]): string[] {
	const out: string[] = [];
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (REDIRECT_TOKENS.has(a)) {
			if (FD_REDIRECT_TOKENS.has(a) && out.length > 0 && DIGITS_RE.test(out[out.length - 1])) out.pop();
			i++;
			continue;
		}
		if ((a.startsWith("<") || a.startsWith(">")) && a.length > 1 && !a.startsWith("<<")) continue;
		out.push(a);
	}
	return out;
}

/** Extracts file paths from input redirections (`< .env`, `<> .env`, `<.env`). */
function inputRedirectTargets(argv: string[]): string[] {
	const targets: string[] = [];
	for (let i = 0; i < argv.length; i++) {
		const t = argv[i];
		if ((t === "<" || t === "<>") && i + 1 < argv.length) {
			targets.push(argv[i + 1]);
		} else if (
			t.startsWith("<") &&
			t.length > 1 &&
			!t.startsWith("<<") &&
			!t.startsWith("<&") &&
			!t.startsWith("<(")
		) {
			targets.push(t.startsWith("<>") ? t.slice(2) : t.slice(1));
		}
	}
	return targets;
}

/** Parses positional operands for `grep`/`awk`/`sed`/`jq`, also returning any `-f`/`--file` paths. */
function patternCommandFileArgs(name: string, args: string[]): string[] {
	const valOpts =
		name === "sed"
			? SED_VAL_OPTS
			: name === "awk" || name === "gawk" || name === "mawk"
				? AWK_VAL_OPTS
				: name === "jq" || name === "yq"
					? JQ_VAL_OPTS
					: GREP_VAL_OPTS;
	const fileArgs: string[] = [];
	const positionals: string[] = [];
	let hasExplicitProgram = false;
	let afterDoubleDash = false;
	let skippedSubcommand = false;

	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (afterDoubleDash) {
			positionals.push(a);
			continue;
		}
		if (a === "--") {
			afterDoubleDash = true;
			continue;
		}
		if (a.startsWith("-")) {
			const eq = a.indexOf("=");
			const key = eq >= 0 ? a.slice(0, eq) : a;
			const val = eq >= 0 ? a.slice(eq + 1) : i + 1 < args.length ? args[i + 1] : undefined;
			if (key === "-e" || key === "--regexp" || key === "--expression") hasExplicitProgram = true;
			if (key === "-f" || key === "--file" || key === "--from-file") {
				hasExplicitProgram = true;
				if (val) fileArgs.push(val);
			}
			if ((name === "jq" || name === "yq") && (key === "--rawfile" || key === "--slurpfile")) {
				if (eq < 0 && i + 2 < args.length) {
					fileArgs.push(args[i + 2]);
					i += 2;
				}
				continue;
			}
			if ((name === "jq" || name === "yq") && (key === "--arg" || key === "--argjson")) {
				if (eq < 0) i += 2;
				continue;
			}
			if (eq < 0 && valOpts.has(key)) i++;
			continue;
		}
		if (
			!hasExplicitProgram &&
			!skippedSubcommand &&
			positionals.length === 0 &&
			name === "yq" &&
			YQ_SUBCOMMANDS.has(a)
		) {
			skippedSubcommand = true;
			continue;
		}
		positionals.push(a);
	}

	const startIdx = hasExplicitProgram ? 0 : 1;
	for (let i = startIdx; i < positionals.length; i++) fileArgs.push(positionals[i]);
	return fileArgs;
}

/** Extracts file operands from direct file readers (`cat`, `head`, `tail`, `base64`, `xxd`, etc.). */
function directReadFileArgs(name: string, args: string[]): string[] {
	const out: string[] = [];
	let afterDoubleDash = false;
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (afterDoubleDash) {
			out.push(a);
			continue;
		}
		if (a === "--") {
			afterDoubleDash = true;
			continue;
		}
		if (a.startsWith("-")) {
			if ((name === "head" || name === "tail") && HEAD_TAIL_VAL_OPTS.has(a)) i++;
			continue;
		}
		out.push(a);
	}
	return out;
}

/** Extracts `@path` or file arguments passed to `curl` (`-d @.env`, `-F k=@.env`, `-T .env`, `-K ...`). */
function curlSecretTargets(args: string[]): string[] {
	const targets: string[] = [];
	const extractAt = (value: string): void => {
		if (value.startsWith("@") && value.length > 1) {
			targets.push(value.slice(1));
			return;
		}
		const eqAt = value.indexOf("=@");
		if (eqAt >= 0 && eqAt + 2 < value.length) {
			const raw = value.slice(eqAt + 2);
			const semi = raw.indexOf(";");
			targets.push(semi >= 0 ? raw.slice(0, semi) : raw);
		}
	};
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		const eq = a.indexOf("=");
		if (eq > 0 && a.startsWith("--")) {
			const key = a.slice(0, eq);
			const val = a.slice(eq + 1);
			if (CURL_DATA_FLAGS.has(key)) extractAt(val);
			else if (CURL_FILE_FLAGS.has(key) && val) targets.push(val);
			continue;
		}
		if (CURL_DATA_FLAGS.has(a) && i + 1 < args.length) {
			extractAt(args[++i]);
		} else if (CURL_FILE_FLAGS.has(a) && i + 1 < args.length) {
			targets.push(args[++i]);
		} else if ((a.startsWith("-d") || a.startsWith("-F")) && a.length > 2) {
			extractAt(a.slice(2));
		} else if ((a.startsWith("-T") || a.startsWith("-K")) && a.length > 2) {
			targets.push(a.slice(2));
		}
	}
	return targets;
}

/** Extracts source paths for `cp`/`mv`/`ln`/`install`/`rsync` laundering checks. */
function launderSourceArgs(args: string[]): string[] {
	const flags = shortFlags(args);
	const hasTargetDir =
		flags.has("-t") || args.some((a) => a === "--target-directory" || a.startsWith("--target-directory="));
	const positionals: string[] = [];
	let afterDoubleDash = false;
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (afterDoubleDash) {
			positionals.push(a);
			continue;
		}
		if (a === "--") {
			afterDoubleDash = true;
			continue;
		}
		if (a.startsWith("-")) {
			if (!a.includes("=") && CP_MV_VAL_OPTS.has(a)) i++;
			continue;
		}
		positionals.push(a);
	}
	return hasTargetDir ? positionals : positionals.slice(0, -1);
}

/** Checks a single Bash segment for secret file reads, redirections, curl uploads, and cp/mv laundering. */
export function checkBashSecretOperands(name: string, rawArgs: string[], argv: string[], cwd: string): Finding[] {
	const found: Finding[] = [];

	for (const target of inputRedirectTargets(argv)) {
		const denied = isSecretFile(target, cwd);
		if (denied !== undefined) {
			found.push([
				"deny",
				`leitura de segredo via redirecionamento bloqueada: ${denied}`,
				{ ruleId: "secret.bash-redirect", nonWaivableInChild: true },
			]);
		}
	}

	const args = stripRedirects(rawArgs);

	if (DIRECT_READ_CMDS.has(name)) {
		for (const operand of directReadFileArgs(name, args)) {
			const denied = isSecretFile(operand, cwd);
			if (denied !== undefined) {
				found.push([
					"deny",
					`leitura de segredo via ${name} bloqueada: ${denied}`,
					{ ruleId: "secret.bash-read", nonWaivableInChild: true },
				]);
			}
		}
	} else if (PATTERN_FIRST_CMDS.has(name)) {
		for (const operand of patternCommandFileArgs(name, args)) {
			const denied = isSecretFile(operand, cwd);
			if (denied !== undefined) {
				found.push([
					"deny",
					`leitura de segredo via ${name} bloqueada: ${denied}`,
					{ ruleId: "secret.bash-read", nonWaivableInChild: true },
				]);
			}
		}
	} else if (name === "curl") {
		for (const target of curlSecretTargets(args)) {
			const denied = isSecretFile(target, cwd);
			if (denied !== undefined) {
				found.push([
					"deny",
					`exfiltração de segredo via curl bloqueada: ${denied}`,
					{ ruleId: "secret.bash-curl", nonWaivableInChild: true },
				]);
			}
		}
	} else if (name === "wget") {
		for (let i = 0; i < args.length; i++) {
			const a = args[i];
			const file = a.startsWith("--post-file=")
				? a.slice("--post-file=".length)
				: a === "--post-file" && i + 1 < args.length
					? args[++i]
					: undefined;
			if (file) {
				const denied = isSecretFile(file, cwd);
				if (denied !== undefined) {
					found.push([
						"deny",
						`exfiltração de segredo via wget bloqueada: ${denied}`,
						{ ruleId: "secret.bash-wget", nonWaivableInChild: true },
					]);
				}
			}
		}
	} else if (name === "dd") {
		for (const a of args) {
			if (a.startsWith("if=")) {
				const denied = isSecretFile(a.slice(3), cwd);
				if (denied !== undefined) {
					found.push([
						"deny",
						`leitura de segredo via dd bloqueada: ${denied}`,
						{ ruleId: "secret.bash-read", nonWaivableInChild: true },
					]);
				}
			}
		}
	} else if (LAUNDER_SOURCE_CMDS.has(name)) {
		for (const src of launderSourceArgs(args)) {
			const denied = isSecretFile(src, cwd);
			if (denied !== undefined) {
				found.push([
					"deny",
					`cópia/movimentação de segredo bloqueada (${name}): ${denied}`,
					{ ruleId: "secret.bash-launder", nonWaivableInChild: true },
				]);
			}
		}
	} else if (LAUNDER_ALL_POS_CMDS.has(name)) {
		for (const arg of args) {
			if (arg.startsWith("-")) continue;
			const denied = isSecretFile(arg, cwd);
			if (denied !== undefined) {
				found.push([
					"deny",
					`empacotamento/transferência de segredo bloqueada (${name}): ${denied}`,
					{ ruleId: "secret.bash-launder", nonWaivableInChild: true },
				]);
			}
		}
	}

	return found;
}
