import { posix } from "node:path";

// Bash prints nothing when a command of a pipeline other than the last dies from a signal, so `./app | tail -5` ends
// with exit 0 after a segmentation fault. A DEBUG trap (before each command) and an EXIT trap read the PIPESTATUS of
// the pipeline that just ended and add one line to stderr. Bash restores `$?` after a trap, and PIPESTATUS too from
// 4.2 on, so neither changes; an older Bash (macOS /bin/bash is 3.2) gets only the EXIT trap, which reads the last
// pipeline of the call. The statuses are 128 + SIGILL, SIGTRAP, SIGABRT, SIGBUS, SIGFPE, SIGKILL, SIGUSR1 (SIGBUS on
// macOS), SIGSEGV, SIGXCPU, SIGXFSZ and SIGSYS. SIGPIPE, SIGINT and SIGTERM are left out: they are normal ends in a
// pipeline (`| head`, `timeout`). The DEBUG trap removes itself after 5,000 commands; the EXIT trap stays and makes each
// external command (a fork) about 0.05 ms slower.
const PRELUDE = `unset NYCODE_BASH_PRELUDE
__nycode_n=0
__nycode_pipe() {
	local i=0 n=$#
	while ((i += 1, i < n)); do
		case $1 in
		13[2-9] | 15[239])
			echo "[pipeline: command $i of $n was killed by SIG$(kill -l "$1") (status $1); reported once per call]" >&2
			__nycode_pipe() { :; }
			return
			;;
		esac
		shift
	done
}
__nycode_t='case "\${PIPESTATUS[*]-}" in *13[2-9]?* | *15[239]?*) __nycode_pipe "\${PIPESTATUS[@]}" ;; esac'
trap "$__nycode_t" EXIT
((BASH_VERSINFO[0] * 100 + BASH_VERSINFO[1] < 402)) ||
	trap "$__nycode_t; ((__nycode_n += 1, __nycode_n < 5000)) || trap - DEBUG" DEBUG
`;

const SINGLE_PIPE = /(?<!\|)\|(?!\|)/;
// `set -x` and `set -v` would print the trap's commands; a DEBUG trap of the command would replace ours.
const TRACES_OR_TRAPS_DEBUG = /\bset\s[^;|&\n]*(?:-\w*[vx]|\bverbose\b)|\bxtrace\b|\btrap\b[\s\S]*\bDEBUG\b/;

/** Prepends the crash-note prelude to a Bash command with a pipeline; returns the inputs when it does not apply. */
export function withPipeCrashNote(
	shell: string,
	command: string,
	env: NodeJS.ProcessEnv,
): { command: string; env: NodeJS.ProcessEnv } {
	if (
		posix.basename(shell) !== "bash" || // `bash.exe` (native Windows) is left out on purpose
		process.env.NYCODE_BASH_PIPE_CRASH === "0" ||
		!SINGLE_PIPE.test(command) ||
		TRACES_OR_TRAPS_DEBUG.test(command)
	) {
		return { command, env };
	}
	// Same line as the command: `$LINENO` and the line numbers of errors do not move.
	return { command: `eval "$NYCODE_BASH_PRELUDE";${command}`, env: { ...env, NYCODE_BASH_PRELUDE: PRELUDE } };
}
