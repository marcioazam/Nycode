// H-N19 (ADR-0070): which turns end with a result that the model typed and that nothing it ran computed or checked.
import { describe, expect, it } from "vitest";
import { typedResult } from "../../../src/extensions/completion-gate/typed-result.ts";

const bash = (...commands: string[]) => commands.map((command) => ({ name: "bash", arguments: { command } }));
const look = { name: "read", arguments: { path: "/app/board.png" } };

describe("typedResult", () => {
	it.each([
		["echo", "echo e2g4 > /app/move.txt"],
		["printf, its errors thrown away", "printf 'e2e4\\ng2g4\\n' >/app/move.txt 2>/dev/null"],
		["append", "cd /app && echo 1 >> out.txt && cat out.txt"],
		["a here-document that names a program", "cat > /app/x.ics <<'E'\npython3 solve.py | sort\nE\ncat /app/x.ics"],
		["a here-string", 'cat <<< "10:30" > slot.txt'],
		["an indented here-document", "cat <<-E > a.txt\n\t10:30\n\tE\nls -l a.txt"],
		[
			"looks and moves around it",
			"mkdir -p out; ls -la; grep -rn free rota.txt | head -5; echo 10:30 > out/slot.txt",
		],
		[
			"behind a condition and a loop",
			"if [ -f a ]; then for f in *.txt; do echo == $f; cat $f; done; fi; echo 3 > n",
		],
		["behind sudo", "sudo echo 3 > n"],
		["comments around it", "# the run's best move\ncat > n <<'E'\n# python3 x\n3\nE\n  # look\ncat n"],
		["a # line that closes the quoted text", "echo 'a\n# b' > notes.md"],
		["a system program by its path", "/bin/ls -la; /usr/bin/printf 3 > n"],
		["some lines looked at with sed", "sed -n '1,5p' a.txt; echo 3 > n"],
		["the digit of a file descriptor", "echo 2 > n"],
		["a note of its own beside it", "echo 'e2e4?' > /tmp/n; echo g2g4 > m"],
	])("sees a result typed with %s", (_, command) => {
		expect(typedResult([look, ...bash(command)])).toBe(true);
	});

	it.each([
		["ran a program before", bash("python3 solve.py", "echo 3 > n")],
		["ran a program after", bash("echo 3 > n", "./check n")],
		["ran one in a pipe", bash("cat a | awk '{s+=$1} END {print s}'", "echo 3 > n")],
		["installed one", bash("pip install chess", "echo 3 > n")],
		["counted lines", bash("wc -l a", "echo 3 > n")],
		["counted matches", bash("grep -ic error log", "echo 3 > n")],
		["counted matches, long option", bash("rg --count error log", "echo 3 > n")],
		["sorted", bash("sort a | head -1", "echo 3 > n")],
		["ran one through find", bash("find . -name '*.py' -exec python3 {} +", "echo 3 > n")],
		["edited in place", bash("sed s/a/b/ -i a", "echo 3 > n")],
		["edited in place, options together", bash("sed -ni s/a/b/p a", "echo 3 > n")],
		["ran one through sed", bash("sed -n '1e python3 solve.py' a", "echo 3 > n")],
		["ran one through rg", bash("rg --pre ./prog x", "echo 3 > n")],
		["listed files into a file", bash("find . -fprint o", "echo 3 > n")],
		["listed files into a file, long form", bash("find . -fls o", "echo 3 > n")],
		["edited in place, the option last", bash("sed -n 1p a -i", "echo 3 > n")],
		["ran one between quoted texts with a # line", bash("echo 'a\n# b'; python3 x; echo 'c\nd' > f")],
		["ran its own program with the name of a look", bash("echo 3 > n", "./test")],
		["ran its own program by a full path", bash("/app/stat a", "echo 3 > n")],
		["computed in the shell", bash("echo $((2 + 3)) > n")],
		["wrote what a program said", bash("echo $(date +%A) > day")],
		["wrote what a program said, old style", bash("echo `date +%A` > day")],
		["ran one inside the here-document", bash("cat > day <<E\n$(date +%A)\nE")],
		["wrote what a look showed", bash("ls /app > files.txt")],
		["copied a file", bash("cat a > b")],
		["used another tool", [...bash("echo 3 > n"), { name: "web_fetch", arguments: { url: "https://x.y" } }]],
		["edited with a tool", [...bash("echo 3 > n"), { name: "edit", arguments: { path: "a.md" } }]],
		["sent a command that does not parse", bash("echo 'x > n")],
	])("stays out when the turn %s", (_, calls) => {
		expect(typedResult(calls)).toBe(false);
	});

	it.each([
		["nothing", []],
		["only a look", [look]],
		["only commands that look", bash("ls -la; cat a.txt 2>/dev/null", "echo done >&2")],
		["a text with a sign in it", bash("echo 'a > b'")],
		["a line into nothing", bash("echo a > /dev/null")],
		["a line to the terminal", bash("echo a > /dev/stderr; echo b >> /dev/tty")],
		["a note of its own", bash("echo 'plan: read, then answer' > /tmp/plan.txt; cat /tmp/plan.txt")],
	])("needs a file that was written: %s", (_, calls) => {
		expect(typedResult(calls)).toBe(false);
	});
});
