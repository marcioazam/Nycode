# Configure shell commands

Nycode starts a separate non-interactive shell process for each Bash command. Non-interactive Bash does not expand aliases by default and usually does not load the same startup files as an interactive terminal.

Use `shellPath` to choose the Bash executable and `shellCommandPrefix` to run setup before each command.

## Understand which shell Nycode uses

| Command source | Shell |
|---|---|
| Model calls the built-in `bash` tool | Nycode's resolved Bash executable |
| You enter `!command` or `!!command` | The same resolved Bash executable |
| Model calls the optional `powershell` tool | PowerShell 7 (`pwsh.exe`) or Windows PowerShell |
| An extension provides or replaces a shell tool | The operations implemented by that extension |

Nycode normally invokes Bash with `bash -c`. On Unix systems, it uses `/bin/bash`, then `bash` on `PATH`, and finally `sh` when Bash is unavailable. Native Windows first checks the configured path, then Git Bash under Program Files, then Git Bash of the `git.exe` on `PATH`, then `bash.exe` on `PATH`.

Bash prints nothing when a command of a pipeline other than the last is killed by a signal, so `./server | tail -5` looks fine after a crash. For a command with a pipeline, Nycode sets an `EXIT` and a `DEBUG` trap first (`eval "$NYCODE_BASH_PRELUDE"` at the start of its first line) that add one line to the error output, for example `[pipeline: command 1 of 2 was killed by SIGSEGV (status 139); reported once per call]`. The exit code, `$?`, `PIPESTATUS` and line numbers stay the same. The line comes from the exit status (128 plus the signal number), so a program that returns such a status by itself, like `exit 137`, gets it too. `SIGPIPE`, `SIGINT` and `SIGTERM` are not reported: they are normal ends in a pipeline.

Not covered: pipelines inside functions, subshells and command substitutions; background commands; commands that run inside the OS sandbox of `sandbox.enabled`; other shells, and Bash on native Windows; a command that uses `set -x`, `set -v` or its own `DEBUG` trap. After 5,000 commands, and in Bash older than 4.2 (macOS `/bin/bash` is 3.2), only the last pipeline of the call is read. `NYCODE_BASH_PIPE_CRASH=0` turns the line off.

## Choose a Bash executable

Set `shellPath` in `~/.nycode/agent/settings.json` when Nycode should use a specific executable:

```json
{
  "shellPath": "~/.local/bin/bash"
}
```

On Windows, use forward slashes or escape backslashes:

```json
{
  "shellPath": "C:\\cygwin64\\bin\\bash.exe"
}
```

Run `/reload` after changing the setting. See [Run Nycode on Windows](windows.md) for the native Windows defaults.

## Run setup before every Bash command

Set `shellCommandPrefix` to prepend shell setup to both the built-in `bash` tool and user-entered `!` or `!!` commands:

```json
{
  "shellCommandPrefix": "export CI=1"
}
```

Nycode joins the prefix and requested command with a newline. The prefix runs again for every command, so keep it fast and free of interactive prompts.

## Enable Bash aliases

Store aliases needed by Nycode in a Bash-compatible file instead of parsing an entire interactive shell configuration.

Create `~/.bash_aliases`:

```bash
alias ll='ls -la'
alias gs='git status --short'
```

Then configure Nycode to enable alias expansion and load the file:

```json
{
  "shellCommandPrefix": "shopt -s expand_aliases\nsource ~/.bash_aliases"
}
```

Run `/reload`, then verify the alias through Nycode:

```text
!ll
```

The command should produce the same listing as `ls -la`.

Aliases must use Bash-compatible syntax. Do not source an arbitrary `.zshrc` into Bash because zsh options, functions, and plugins may not parse or behave correctly there.

## Troubleshooting

### The prefix works for `!` but not for an extension tool

`shellCommandPrefix` configures Nycode's built-in Bash execution. An extension that replaces the `bash` tool or provides its own shell operations controls its own setup. Check that extension's documentation.

### `shopt` is not found

Nycode has fallen back to `sh` or `shellPath` points to a non-Bash shell. Install Bash or set `shellPath` to a Bash executable before using Bash-specific setup such as `shopt`.

### A setup command waits for input

Remove interactive commands from `shellCommandPrefix`. The prefix runs in a non-interactive process before every Bash command.

For the complete setting definitions, see [Shell settings](settings.md#shell).
