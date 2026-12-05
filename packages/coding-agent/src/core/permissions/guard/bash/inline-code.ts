// One-liners run by an interpreter (`python -c`, `node -e`, `ruby -e`, `perl -e`): the code is text the Bash lexer never
// splits, so its string literals are judged here. A literal naming a secret denies like Read; when the code hands text
// to a shell (os.system, subprocess, child_process, backticks) each literal, and all of them joined, is judged as Bash;
// a call that deletes files asks. Harmless one-liners (`python -c "print(1+1)"`) stay allowed.
import type { Finding } from "../lex/tokens.ts";
import { secretReadFinding } from "./commands.ts";

/** The flags that take the program text, per interpreter family. */
const CODE_FLAGS: ReadonlyMap<string, readonly string[]> = new Map([
	["python", ["-c"]],
	["node", ["-e", "--eval", "-p", "--print"]],
	["ruby", ["-e"]],
	["perl", ["-e", "-E"]],
]);
/** Options that take the next word as their value, so it is not mistaken for a script path. */
const VALUE_FLAGS: ReadonlyMap<string, readonly string[]> = new Map([
	["python", ["-W", "-X"]],
	["node", ["-r", "--require", "--import", "--loader", "--experimental-loader", "-C", "--conditions"]],
	["ruby", ["-I", "-r"]],
	["perl", ["-I", "-M", "-m"]],
]);
const FAMILY_RE = /^(python|node|ruby|perl)/;

/** Index proved by the surrounding loop bound; fail closed if that invariant is ever broken. */
function at<T>(values: readonly T[], index: number): T {
	const value = values[index];
	if (value === undefined) throw new Error("inline-code argv index out of bounds");
	return value;
}
// One unambiguous quantifier per alternative keeps the scan linear on hostile text.
const LITERAL_RE = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
const SHELL_EXEC_RE =
	/\b(?:os\.system|os\.popen|os\.exec\w*|subprocess|child_process|exec(?:Sync|File|FileSync)?|spawn(?:Sync)?|system|popen|Popen|Open3|IO\.popen)\b|`/;
const DELETE_RE =
	/\b(?:shutil\.rmtree|os\.remove|os\.unlink|os\.rmdir|os\.removedirs|rmSync|unlinkSync|rmdirSync|rm|unlink|rmdir|File\.delete|FileUtils\.rm\w*|rmtree)\s*\(|\bunlink\b/;

/** The program text of an interpreter one-liner, or undefined when the command runs a script file or stdin. */
export function inlineCode(name: string, args: string[]): string | undefined {
	const family = FAMILY_RE.exec(name)?.[1];
	if (family === undefined) return undefined;
	const flags = CODE_FLAGS.get(family) ?? [];
	const valueFlags = VALUE_FLAGS.get(family) ?? [];
	const shortChars = flags.filter((f) => f.length === 2).map((f) => f.charAt(1));
	for (let i = 0; i < args.length; i++) {
		const a = at(args, i);
		if (a === "--" || !a.startsWith("-")) return undefined;
		const eq = a.indexOf("=");
		if (a.startsWith("--") && eq > 0 && flags.includes(a.slice(0, eq))) return a.slice(eq + 1);
		if (flags.includes(a)) return args[i + 1];
		if (valueFlags.includes(a)) {
			i++;
			continue;
		}
		// `--long` without code, or a value attached to its short option (`-Werror`, `-Ilib`)
		if (a.startsWith("--") || valueFlags.includes(a.slice(0, 2))) continue;
		// a short cluster: `-Bc CODE` and `-pe CODE` (only code flags after it) or `-cCODE` (the code attached)
		for (let k = 1; k < a.length; k++) {
			if (!shortChars.includes(a.charAt(k))) continue;
			const tail = a.slice(k + 1);
			return [...tail].every((c) => shortChars.includes(c)) ? args[i + 1] : tail;
		}
	}
	return undefined;
}

/** Findings of an interpreter one-liner; `judgeShell` judges text the code would hand to a shell. */
export function inlineCodeFindings(
	name: string,
	args: string[],
	cwd: string,
	judgeShell: (text: string) => Finding[],
): Finding[] {
	const code = inlineCode(name, args);
	if (code === undefined) return [];
	const literals = [...code.matchAll(LITERAL_RE)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
	const found: Finding[] = [];
	for (const lit of literals) {
		// blanks mean prose or a command; glob characters are literal to an interpreter (`open('*')` opens no `.env`)
		if (lit === "" || /[\s*?[]/.test(lit)) continue;
		const hit = secretReadFinding(lit, cwd);
		if (hit) found.push(["deny", `${name} lendo segredo: ${hit[1]}`, "secret.interpreter-read"]);
	}
	if (SHELL_EXEC_RE.test(code)) {
		const texts = literals.length > 1 ? [...literals, literals.join(" ")] : literals;
		for (const text of texts) {
			for (const [level, reason, ruleId] of judgeShell(text))
				found.push([level, `${name} executa no shell: ${reason}`, ruleId ?? "interpreter.shell-exec"]);
		}
	}
	if (DELETE_RE.test(code)) found.push(["ask", `${name} apaga arquivos em c\u00f3digo inline`, "interpreter.delete"]);
	return found;
}
