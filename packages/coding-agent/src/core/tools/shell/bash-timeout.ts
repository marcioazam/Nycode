/**
 * Time limit policy of the `bash` tool (Nycode seam K8): no `timeout` or an invalid one gets 600 s, anything above
 * 1800 s is capped at 1800 s, and a timeout result carries a hint block about running long work in the background.
 *
 * Why: without a default a hung command freezes the session until the user presses Esc, and foreground sleeps or
 * CI polls burn wall time. Refusing a request above the cap discarded the whole tool call (heredocs included), so
 * the cap clamps instead. 600 s is deliberate: a repository gate runs in a single `bash` call and takes minutes.
 *
 * `tools.bash.backgroundOnTimeout` (env NYCODE_BASH_TIMEOUT_BG, on by default): a command that exceeds a timeout of
 * `BACKGROUND_MIN_TIMEOUT_S` or more is not killed; it keeps running in the background and the model receives where
 * its output goes. A shorter timeout is a probe and stops the command.
 */

export const DEFAULT_TIMEOUT_S = 600;
export const MAX_TIMEOUT_S = 1800;
/** Shortest timeout whose expiry leaves the command running: the main session's default (`bash.mainGuard.timeoutSec`)
 * and Claude Code's. Shorter timeouts are probes the model chose to stop (a server started with `timeout: 5` to read
 * its log); 60 s, 30 s and 10 s are most of the timeouts in recorded sessions (ADR-0044). */
export const BACKGROUND_MIN_TIMEOUT_S = 120;
/** Extra seconds the tool waits past the script's own deadline so the shell trap fires before the tool kills it. */
const BACKGROUND_SLACK_S = 60;

const envSeconds = (raw: string | undefined): number | undefined => {
	const ms = Number(raw);
	return raw?.trim() && Number.isFinite(ms) && ms > 0 ? ms / 1000 : undefined;
};

/** Timeout to apply, in seconds: the default (`tools.timeouts.bash` or 600 s) when missing or invalid, the cap when
 * above it. Claude Code's BASH_DEFAULT_TIMEOUT_MS replaces the default and BASH_MAX_TIMEOUT_MS the cap, whose effective value is the larger
 * of the two. */
export function decideTimeout(
	timeout: number | undefined,
	env: NodeJS.ProcessEnv = process.env,
	defaultSeconds = DEFAULT_TIMEOUT_S,
): number {
	const fallback = envSeconds(env.BASH_DEFAULT_TIMEOUT_MS) ?? defaultSeconds;
	const cap = Math.max(fallback, envSeconds(env.BASH_MAX_TIMEOUT_MS) ?? MAX_TIMEOUT_S);
	if (timeout === undefined || !Number.isFinite(timeout) || timeout <= 0) return fallback;
	return Math.min(timeout, cap);
}

/** Own content block added to a bash "Command timed out" result: the tool only says how long it waited, not that more is capped. */
const TIMEOUT_HINT = `[bash-timeout] Timeouts are capped at ${MAX_TIMEOUT_S} s. For longer work run it in the background (nohup <cmd> > log 2>&1 & echo $!) and wait with: while kill -0 PID 2>/dev/null; do sleep 5; done (returns as soon as it ends; no fixed sleep), then read the log.`;
/** The hint where the bash tool can start a background run: the main session refuses the `while kill -0` loop above. */
const TIMEOUT_HINT_BACKGROUND =
	"[bash-timeout] For work that needs more time, run it again with run_in_background: true: it keeps running and you are notified when it finishes (no polling or sleep).";
/** Says in a bash timeout message why the command was not adopted by the run registry (`onTimeoutAdopt` threw). */
export const NOT_MOVED_TO_BACKGROUND = "It could not move to the background";

/**
 * Content with the timeout hint as a last text block when a bash call failed with "Command timed out after"; else the
 * same array. `canBackground` says whether the session can start a `run_in_background` command; it is asked only for
 * a bash timeout. A timeout that says why the command could not move to the background gets no hint: that cause (a
 * full run registry) would refuse a background retry too, and the main session refuses the nohup recipe's wait.
 */
export function withTimeoutHint<T extends { type: string }>(
	toolName: string,
	isError: boolean,
	content: T[],
	canBackground: () => boolean,
): (T | { type: "text"; text: string })[] {
	if (toolName !== "bash" || !isError) return content;
	const says = (text: string): boolean =>
		content.some((c) => c.type === "text" && (c as { text?: string }).text?.includes(text));
	return says("Command timed out after") && !says(NOT_MOVED_TO_BACKGROUND)
		? [...content, { type: "text", text: canBackground() ? TIMEOUT_HINT_BACKGROUND : TIMEOUT_HINT }]
		: content;
}

/** A command that hits a timeout of `seconds` keeps running in the background instead of being killed: it is not empty,
 * not already in the background (trailing `&`), not a plain wait (leading `sleep`), and the timeout is no probe. */
export function keepsRunningOnTimeout(command: string, seconds: number): boolean {
	return (
		seconds >= BACKGROUND_MIN_TIMEOUT_S &&
		command.trim().length > 0 &&
		!/&\s*$/.test(command) &&
		!/^\s*sleep /.test(command)
	);
}

// biome-ignore lint/suspicious/noTemplateCurlyInString: shell expansion, not JS
const BG_DIR = "${TMPDIR:-/tmp}/nycode-bg-$(id -u)";

/**
 * POSIX sh script: runs `command` in the background with its output in a log; a watcher sends USR1 to the shell after
 * `seconds` and the trap prints the log tail and exits 0 without killing the command. Normal end: the original
 * output and exit code. The command sits on its own lines (heredocs and trailing comments work).
 * The pid is that of a subshell: killing it alone leaves its child running, and `timeout` moves its child to another process
 * group, so the message lists the whole tree (pgrep, or /proc where a small image has no pgrep). Nobody waits for a command
 * left running, so it writes its own exit code. A shell starts a background command with SIGINT ignored; the reset makes
 * `timeout -s INT` work as in the foreground (bash; dash keeps the signal ignored). `__nycode_sub` comes from
 * process/pipe-crash.ts, for a command with a pipeline in bash.
 */
export function wrapForBackground(command: string, seconds: number, id: string, dir = BG_DIR): string {
	const msg = `[bash-timeout] Still running after ${seconds} s: left running in the background (pid $__nycodebg_p, log $__nycodebg_l). Do not start another copy. To wait for it, use: while kill -0 $__nycodebg_p 2>/dev/null; do sleep 2; done (returns as soon as it ends; prefer this to a fixed sleep). Then read: tail -n 50 $__nycodebg_l; its exit code is in $__nycodebg_l.rc. To stop it: kill $__nycodebg_p$(__nycodebg_t $__nycodebg_p)`;
	// CWE-377/CWE-59: the log directory is private to the user (0700). One that is a symlink or belongs to someone else
	// (pre-created in a shared TMPDIR) is not used: a fresh mktemp directory takes its place.
	return `__nycodebg_d="${dir}"; mkdir -p -m 700 "$__nycodebg_d" 2>/dev/null
if [ -L "$__nycodebg_d" ] || [ ! -d "$__nycodebg_d" ] || [ ! -O "$__nycodebg_d" ]; then __nycodebg_d=$(mktemp -d "\${TMPDIR:-/tmp}/nycode-bg.XXXXXX") || exit 1; fi
chmod 700 "$__nycodebg_d" 2>/dev/null; __nycodebg_l="$__nycodebg_d/${id}.log"
__nycodebg_t() { for __nycodebg_c in $(pgrep -P "$1" 2>/dev/null || cat /proc/"$1"/task/*/children 2>/dev/null); do printf ' %s' "$__nycodebg_c"; __nycodebg_t "$__nycodebg_c"; done; }
{
trap - INT QUIT; trap 'echo $? >"$__nycodebg_l.rc"' EXIT; eval "\${__nycode_sub-}"
${command}
} >"$__nycodebg_l" 2>&1 &
__nycodebg_p=$!
trap 'tail -c 4000 "$__nycodebg_l"; echo; echo "${msg}"; exit 0' USR1
( sleep ${seconds}; kill -0 $__nycodebg_p 2>/dev/null && kill -USR1 $$ ) >/dev/null 2>&1 &
__nycodebg_w=$!
wait $__nycodebg_p; __nycodebg_rc=$?
pkill -P $__nycodebg_w 2>/dev/null; kill $__nycodebg_w 2>/dev/null
cat "$__nycodebg_l"; exit $__nycodebg_rc
`;
}

/** Command and timeout (seconds) the tool runs, after the policy. */
export function applyBashTimeout(
	command: string,
	timeout: number | undefined,
	toolCallId: string,
	backgroundOnTimeout: boolean,
	defaultSeconds = DEFAULT_TIMEOUT_S,
): { command: string; timeout: number } {
	const t = decideTimeout(timeout, process.env, defaultSeconds);
	// Claude Code: CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 stops a command at its timeout.
	if (
		backgroundOnTimeout &&
		process.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS !== "1" &&
		keepsRunningOnTimeout(command, t)
	) {
		const id = toolCallId.replace(/[^A-Za-z0-9_-]/g, "_");
		return { command: wrapForBackground(command, t, id), timeout: t + BACKGROUND_SLACK_S };
	}
	return { command, timeout: t };
}
