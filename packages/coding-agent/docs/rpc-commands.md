# RPC Commands

This reference lists commands accepted on stdin in [RPC mode](rpc.md). Each command and response is one JSON object. Shared message values use the [message types](message-types.md).

## Prompting

### prompt

Send a user prompt to the agent. The command response is emitted after the prompt is accepted, queued, or handled. Events continue streaming asynchronously after acceptance.

```json
{"id": "req-1", "type": "prompt", "message": "Hello, world!"}
```

With images:

```json
{"type": "prompt", "message": "What's in this image?", "images": [{"type": "image", "data": "base64-encoded-data", "mimeType": "image/png"}]}
```

**During streaming**: If the agent is already streaming, you must specify `streamingBehavior` to queue the message:

```json
{"type": "prompt", "message": "New instruction", "streamingBehavior": "steer"}
```

- `"steer"`: Queue the message while the agent is running. It is delivered after the current assistant turn finishes executing its tool calls, before the next LLM call.
- `"followUp"`: Wait until the agent finishes. Message is delivered only when agent stops.

If the agent is streaming and no `streamingBehavior` is specified, the command returns an error.

**Extension commands**: If the message is an extension command (e.g., `/mycommand`), it executes immediately even during streaming. Extension commands manage their own LLM interaction via `nycode.sendMessage()`.

**Input expansion**: Skill commands (`/skill:name`) and prompt templates (`/template`) are expanded before sending/queueing.

Response:

```json
{"id": "req-1", "type": "response", "command": "prompt", "success": true, "data": {"disposition": "started"}}
```

`data.disposition` is `"handled"` if an extension command or input handler consumed the prompt, `"queued"` if Nycode queued it during a run, or `"started"` if Nycode accepted it to start a run. This describes the submitted prompt, not independent work started by an extension or a guarantee of completion.

`success: true` means the prompt was accepted, queued, or handled immediately. `success: false` means the prompt was rejected before acceptance. Failures after acceptance are reported through the normal event and message stream, not as a second `response` for the same request id.

The `images` field is optional. Each image uses `ImageContent` format: `{"type": "image", "data": "base64-encoded-data", "mimeType": "image/png"}`.

### steer

Queue a steering message while the agent is running. It is delivered after the current assistant turn finishes executing its tool calls, before the next LLM call. Skill commands and prompt templates are expanded. Extension commands are not allowed (use `prompt` instead).

```json
{"type": "steer", "message": "Stop and do this instead"}
```

With images:

```json
{"type": "steer", "message": "Look at this instead", "images": [{"type": "image", "data": "base64-encoded-data", "mimeType": "image/png"}]}
```

The `images` field is optional. Each image uses `ImageContent` format (same as `prompt`).

Response:

```json
{"type": "response", "command": "steer", "success": true, "data": {"disposition": "queued"}}
```

`data.disposition` is `"handled"` if an input handler consumed this steer, or `"queued"` if Nycode queued it (including after a handler transformed it). It does not guarantee this message remains queued.

See [set_steering_mode](#set_steering_mode) for controlling how steering messages are processed.

### follow_up

Queue a follow-up message to be processed after the agent finishes. Delivered only when agent has no more tool calls or steering messages. Skill commands and prompt templates are expanded. Extension commands are not allowed (use `prompt` instead).

```json
{"type": "follow_up", "message": "After you're done, also do this"}
```

With images:

```json
{"type": "follow_up", "message": "Also check this image", "images": [{"type": "image", "data": "base64-encoded-data", "mimeType": "image/png"}]}
```

The `images` field is optional. Each image uses `ImageContent` format (same as `prompt`).

Response:

```json
{"type": "response", "command": "follow_up", "success": true, "data": {"disposition": "queued"}}
```

`data.disposition` has the same `"handled"` or `"queued"` meaning as for `steer`, applied to this follow-up.

See [set_follow_up_mode](#set_follow_up_mode) for controlling how follow-up messages are processed.

### Idempotent resend (`promptId`)

`prompt`, `steer` and `follow_up` take an optional string `promptId`. A command whose `promptId` was already accepted in this process is not run again: the response stored for the first one comes back with the new `id` and `"replayed": true`, and the agent and the provider see nothing.

```json
{"id": "a", "type": "prompt", "message": "Hello", "promptId": "turn-17"}
{"id": "a", "type": "response", "command": "prompt", "success": true, "data": {"disposition": "started"}}
{"id": "b", "type": "prompt", "message": "Hello", "promptId": "turn-17"}
{"id": "b", "type": "response", "command": "prompt", "success": true, "data": {"disposition": "started"}, "replayed": true}
```

- Only a successful acceptance is stored. A preflight error is not, so resending that `promptId` runs the command again.
- A duplicate that arrives while the first is still being accepted waits for it and gets the same response.
- The key is the command type plus `promptId`. The last 256 accepted commands are kept (least recently replayed dropped first); memory does not survive a restart.
- A `promptId` that is not a non-empty string is rejected. `id` is never used for this: two commands with the same `id` and no `promptId` both run.

### wait

Respond when the current run ends or an interaction is pending, instead of polling `get_state`.

```json
{"id": "w", "type": "wait", "timeoutMs": 30000}
```

Response:

```json
{"id": "w", "type": "response", "command": "wait", "success": true, "data": {"timedOut": false}}
```

The response comes at the next `agent_end`, when an extension dialog (`extension_ui_request`) or a `can_use_tool` request waits for the client, at once when the agent is idle, or at `min(timeoutMs ?? 60000, 60000)` milliseconds with `"timedOut": true`. The cap is 60 s whatever `timeoutMs` says. `agent_end` is not `agent_settled`: retries, compaction or queued work can still follow it. `timeoutMs` must be a non-negative number.

### abort

Abort the current operation and wait for the session to become idle before responding.

```json
{"type": "abort"}
```

Response:

```json
{"type": "response", "command": "abort", "success": true}
```

### clear_queue

Remove queued steering and follow-up messages and return their text.

```json
{"type": "clear_queue"}
```

Response:

```json
{
  "type": "response",
  "command": "clear_queue",
  "success": true,
  "data": {
    "steering": ["Change direction"],
    "followUp": ["Summarize when finished"]
  }
}
```

To implement interactive Esc behavior, send `clear_queue` before `abort`, then restore the returned text in the client editor. `abort` continues queued messages when they remain in the session.

### new_session

Start a fresh session. Can be canceled by a `session_before_switch` extension event handler.

```json
{"type": "new_session"}
```

With optional parent session tracking:

```json
{"type": "new_session", "parentSession": "/path/to/parent-session.jsonl"}
```

Response:

```json
{"type": "response", "command": "new_session", "success": true, "data": {"cancelled": false}}
```

If an extension canceled:

```json
{"type": "response", "command": "new_session", "success": true, "data": {"cancelled": true}}
```

## State

### get_state

Get current session state.

```json
{"type": "get_state"}
```

Response:

```json
{
  "type": "response",
  "command": "get_state",
  "success": true,
  "data": {
    "model": {...},
    "thinkingLevel": "medium",
    "isStreaming": false,
    "isCompacting": false,
    "steeringMode": "all",
    "followUpMode": "one-at-a-time",
    "sessionFile": "/path/to/session.jsonl",
    "sessionId": "abc123",
    "sessionName": "my-feature-work",
    "autoCompactionEnabled": true,
    "messageCount": 5,
    "pendingMessageCount": 0
  }
}
```

The `model` field is a full [Model](#model-object) object, or omitted when no model is selected. The `sessionName` field is the display name set via `set_session_name`, or omitted if not set.

### get_messages

Get all messages in the conversation.

```json
{"type": "get_messages"}
```

Response:

```json
{
  "type": "response",
  "command": "get_messages",
  "success": true,
  "data": {"messages": [...]}
}
```

Messages are `AgentMessage` objects (see [Message Types](message-types.md)).

## Model

### set_model

Switch to a specific model.

```json
{"type": "set_model", "provider": "anthropic", "modelId": "claude-sonnet-4-20250514"}
```

Response contains the full [Model](#model-object) object:

```json
{
  "type": "response",
  "command": "set_model",
  "success": true,
  "data": {...}
}
```

### cycle_model

Cycle to the next available model. Returns `null` data if only one model available.

```json
{"type": "cycle_model"}
```

Response:

```json
{
  "type": "response",
  "command": "cycle_model",
  "success": true,
  "data": {
    "model": {...},
    "thinkingLevel": "medium",
    "isScoped": false
  }
}
```

The `model` field is a full [Model](#model-object) object.

### get_available_models

List all configured models.

```json
{"type": "get_available_models"}
```

Response contains an array of full [Model](#model-object) objects:

```json
{
  "type": "response",
  "command": "get_available_models",
  "success": true,
  "data": {
    "models": [...]
  }
}
```

## Thinking

### set_thinking_level

Set the reasoning/thinking level for models that support it.

```json
{"type": "set_thinking_level", "level": "high"}
```

Levels: `"off"`, `"minimal"`, `"low"`, `"medium"`, `"high"`, `"xhigh"`, `"max"`

`"xhigh"` and `"max"` are exposed only when supported by the selected model. Some models, including GPT-5.6, expose both.

Response:

```json
{"type": "response", "command": "set_thinking_level", "success": true}
```

### cycle_thinking_level

Cycle through available thinking levels. Returns `null` data if model doesn't support thinking.

```json
{"type": "cycle_thinking_level"}
```

Response:

```json
{
  "type": "response",
  "command": "cycle_thinking_level",
  "success": true,
  "data": {"level": "high"}
}
```

### get_available_thinking_levels

List the thinking levels supported by the current model. Returns `["off"]` for a model without reasoning support.

```json
{"type": "get_available_thinking_levels"}
```

Response:

```json
{
  "type": "response",
  "command": "get_available_thinking_levels",
  "success": true,
  "data": {
    "levels": ["off", "minimal", "low", "medium", "high"]
  }
}
```

## Queue modes

### set_steering_mode

Control how steering messages (from `steer`) are delivered.

```json
{"type": "set_steering_mode", "mode": "one-at-a-time"}
```

Modes:
- `"all"`: Deliver all steering messages after the current assistant turn finishes executing its tool calls
- `"one-at-a-time"`: Deliver one steering message per completed assistant turn (default)

Any other mode is refused (`success: false`) and the current mode stays.

Response:

```json
{"type": "response", "command": "set_steering_mode", "success": true}
```

### set_frame_limit

Cap the size of event frames (one JSONL line, newline included). Without it, frames are unbounded. An event over the cap arrives with its largest strings cut to their first 2,048 characters plus a `…[truncated N chars]` marker and `"truncatedFrame": true`; read the full message with `get_messages`. Responses are never cut. `maxBytes` must be at least 16384; `null` removes the cap.

```json
{"type": "set_frame_limit", "maxBytes": 1048576}
```

Response:

```json
{"type": "response", "command": "set_frame_limit", "success": true}
```

### set_follow_up_mode

Control how follow-up messages (from `follow_up`) are delivered.

```json
{"type": "set_follow_up_mode", "mode": "one-at-a-time"}
```

Modes:
- `"all"`: Deliver all follow-up messages when agent finishes
- `"one-at-a-time"`: Deliver one follow-up message per agent completion (default)

Any other mode is refused (`success: false`) and the current mode stays.

Response:

```json
{"type": "response", "command": "set_follow_up_mode", "success": true}
```

## Compaction

### compact

Manually compact conversation context to reduce token usage.

```json
{"type": "compact"}
```

With custom instructions:

```json
{"type": "compact", "customInstructions": "Focus on code changes"}
```

Response:

```json
{
  "type": "response",
  "command": "compact",
  "success": true,
  "data": {
    "summary": "Summary of conversation...",
    "firstKeptEntryId": "abc123",
    "tokensBefore": 150000,
    "estimatedTokensAfter": 32000,
    "usage": {
      "input": 32000,
      "output": 1200,
      "cacheRead": 0,
      "cacheWrite": 0,
      "totalTokens": 33200,
      "cost": {"input": 0.01, "output": 0.02, "cacheRead": 0, "cacheWrite": 0, "total": 0.03}
    },
    "details": {}
  }
}
```

`estimatedTokensAfter` is a heuristic estimate over the rebuilt message context immediately after compaction, not a provider-exact token count. `usage` reports the LLM call or calls that generated the summary and may be omitted by custom compaction handlers.

### set_auto_compaction

Enable or disable automatic compaction when context is nearly full.

```json
{"type": "set_auto_compaction", "enabled": true}
```

Response:

```json
{"type": "response", "command": "set_auto_compaction", "success": true}
```

## Retry

### set_auto_retry

Enable or disable automatic retry on transient errors (overloaded, rate limit, 5xx).

```json
{"type": "set_auto_retry", "enabled": true}
```

Response:

```json
{"type": "response", "command": "set_auto_retry", "success": true}
```

### abort_retry

Abort an in-progress retry (cancel the delay and stop retrying).

```json
{"type": "abort_retry"}
```

Response:

```json
{"type": "response", "command": "abort_retry", "success": true}
```

## Bash

### bash

Execute a shell command and add output to conversation context. Output streams as `bash_execution_update` events while the command runs; the response contains the final result.

```json
{"id": "req-1", "type": "bash", "command": "ls -la"}
```

Set `excludeFromContext` to `true` when the command output should be stored in the session but omitted from the model context on the next prompt.

Include an `id` to associate streamed `bash_execution_update` events with this command.

Response:

```json
{
  "id": "req-1",
  "type": "response",
  "command": "bash",
  "success": true,
  "data": {
    "output": "total 48\ndrwxr-xr-x ...",
    "exitCode": 0,
    "cancelled": false,
    "truncated": false
  }
}
```

If output was truncated, includes `fullOutputPath`, or `fullOutputError` with the reason when the full output could not be saved (for example a full temp directory):

```json
{
  "type": "response",
  "command": "bash",
  "success": true,
  "data": {
    "output": "truncated output...",
    "exitCode": 0,
    "cancelled": false,
    "truncated": true,
    "fullOutputPath": "/tmp/nycode-bash-abc123.log"
  }
}
```

**How bash results reach the LLM:**

The `bash` command executes immediately and returns a `BashResult`. Internally, a `BashExecutionMessage` is created and stored in the agent's message state.

When the next `prompt` command is sent, Nycode transforms context messages before sending them to the model. Unless `excludeFromContext` is true, the `BashExecutionMessage` becomes a `UserMessage` with this format:

````text
Ran `ls -la`
```
total 48
drwxr-xr-x ...
```
````

This means:
1. Included bash output reaches the model on the **next prompt**, not immediately.
2. Multiple bash commands can run before a prompt; Nycode includes each output that does not set `excludeFromContext`.

### abort_bash

Abort a running bash command.

```json
{"type": "abort_bash"}
```

Response:

```json
{"type": "response", "command": "abort_bash", "success": true}
```

## Session

### get_session_stats

Get token usage, cost statistics, and current context window usage.

```json
{"type": "get_session_stats"}
```

Response:

```json
{
  "type": "response",
  "command": "get_session_stats",
  "success": true,
  "data": {
    "sessionFile": "/path/to/session.jsonl",
    "sessionId": "abc123",
    "userMessages": 5,
    "assistantMessages": 5,
    "toolCalls": 12,
    "toolResults": 12,
    "totalMessages": 22,
    "tokens": {
      "input": 50000,
      "output": 10000,
      "cacheRead": 40000,
      "cacheWrite": 5000,
      "total": 105000
    },
    "cost": 0.45,
    "contextUsage": {
      "tokens": 60000,
      "contextWindow": 200000,
      "percent": 30
    }
  }
}
```

`tokens` and `cost` include assistant messages, usage reported by tools, and compaction/branch-summary generation across the full session. `contextUsage` contains the actual current context-window estimate used for compaction and footer display.

`contextUsage` is omitted when no model or context window is available. `contextUsage.tokens` and `contextUsage.percent` are `null` immediately after compaction until a fresh post-compaction assistant response provides valid usage data.

### export_html

Export session to an HTML file.

```json
{"type": "export_html"}
```

With custom path:

```json
{"type": "export_html", "outputPath": "/tmp/session.html"}
```

Response:

```json
{
  "type": "response",
  "command": "export_html",
  "success": true,
  "data": {"path": "/tmp/session.html"}
}
```

### switch_session

Load a different session file. Can be canceled by a `session_before_switch` extension event handler.

```json
{"type": "switch_session", "sessionPath": "/path/to/session.jsonl"}
```

Response:

```json
{"type": "response", "command": "switch_session", "success": true, "data": {"cancelled": false}}
```

If an extension canceled the switch:

```json
{"type": "response", "command": "switch_session", "success": true, "data": {"cancelled": true}}
```

### fork

Create a new fork from a previous user message on the active branch. Can be canceled by a `session_before_fork` extension event handler. Returns the text of the message being forked from.

```json
{"type": "fork", "entryId": "abc123"}
```

Response:

```json
{
  "type": "response",
  "command": "fork",
  "success": true,
  "data": {"text": "The original prompt text...", "cancelled": false}
}
```

If an extension canceled the fork:

```json
{
  "type": "response",
  "command": "fork",
  "success": true,
  "data": {"cancelled": true}
}
```

### clone

Duplicate the current active branch into a new session at the current position. Can be canceled by a `session_before_fork` extension event handler.

```json
{"type": "clone"}
```

Response:

```json
{
  "type": "response",
  "command": "clone",
  "success": true,
  "data": {"cancelled": false}
}
```

If an extension canceled the clone:

```json
{
  "type": "response",
  "command": "clone",
  "success": true,
  "data": {"cancelled": true}
}
```

### get_fork_messages

Get user messages available for forking.

```json
{"type": "get_fork_messages"}
```

Response:

```json
{
  "type": "response",
  "command": "get_fork_messages",
  "success": true,
  "data": {
    "messages": [
      {"entryId": "abc123", "text": "First prompt..."},
      {"entryId": "def456", "text": "Second prompt..."}
    ]
  }
}
```

### get_entries

Get all session entries in append order (excluding the session header). The session is an append-only tree of entries with stable ids, so an entry id works as a durable cursor: pass the last entry id you have seen as `since` to get only entries strictly after it, even across client restarts. Unlike `get_messages`, this includes pre-compaction history and abandoned branches.

```json
{"type": "get_entries"}
```

With a cursor:

```json
{"type": "get_entries", "since": "abc123"}
```

Response:

```json
{
  "type": "response",
  "command": "get_entries",
  "success": true,
  "data": {
    "entries": [
      {"type": "message", "id": "def456", "parentId": "abc123", "timestamp": "...", "message": {"role": "user", "...": "..."}}
    ],
    "leafId": "def456"
  }
}
```

`leafId` is the id of the current leaf entry (`null` for an empty session), so a client can tell in one round trip whether the active branch moved. If `since` does not match any entry id, the response is `success: false`.

### get_tree

Get the session as a tree of entries. Each node is `{entry, children, label?, labelTimestamp?}`. The result is an array because navigation APIs can create multiple roots; orphaned entries with broken parent chains also appear as roots.

```json
{"type": "get_tree"}
```

Response:

```json
{
  "type": "response",
  "command": "get_tree",
  "success": true,
  "data": {
    "tree": [
      {
        "entry": {"type": "message", "id": "abc123", "parentId": null, "...": "..."},
        "children": [
          {"entry": {"type": "message", "id": "def456", "parentId": "abc123", "...": "..."}, "children": []}
        ]
      }
    ],
    "leafId": "def456"
  }
}
```

### get_last_assistant_text

Get the text content of the last assistant message. Messages without text from an aborted or failed turn, or that only call tools, are skipped.

```json
{"type": "get_last_assistant_text"}
```

Response:

```json
{
  "type": "response",
  "command": "get_last_assistant_text",
  "success": true,
  "data": {"text": "The assistant's response..."}
}
```

The `text` value is `null` if no assistant text exists.

### set_session_name

Set a display name for the current session. The name appears in session listings and helps identify sessions.

```json
{"type": "set_session_name", "name": "my-feature-work"}
```

Response:

```json
{
  "type": "response",
  "command": "set_session_name",
  "success": true
}
```

The current session name is available via `get_state` in the `sessionName` field. To set the initial name when starting RPC mode, pass `--name <name>` or `-n <name>` to the `nycode --mode rpc` process.

## Discoverable commands

### get_commands

Get available commands (extension commands, prompt templates, and skills). Run one through the `prompt` command by prefixing its name with `/`.

```json
{"type": "get_commands"}
```

Response:

```json
{
  "type": "response",
  "command": "get_commands",
  "success": true,
  "data": {
    "commands": [
      {
        "name": "fix-tests",
        "description": "Fix failing tests",
        "source": "prompt",
        "sourceInfo": {
          "path": "/path/to/project/.nycode/agent/prompts/fix-tests.md",
          "source": "local",
          "scope": "project",
          "origin": "top-level"
        }
      }
    ]
  }
}
```

Each command has:
- `name`: Command name (use `/name`)
- `description`: Human-readable description (optional for extension commands)
- `source`: What kind of command:
  - `"extension"`: Registered via `nycode.registerCommand()` in an extension
  - `"prompt"`: Loaded from a prompt template `.md` file
  - `"skill"`: Loaded from a skill directory (name is prefixed with `skill:`)
- `sourceInfo`: Metadata for the resource that registered the command:
  - `path`: Absolute path to the resource
  - `source`: How Nycode discovered it, such as `"local"`, `"auto"`, or `"cli"`
  - `scope`: `"user"`, `"project"`, or `"temporary"`
  - `origin`: `"top-level"` for a directly loaded resource or `"package"` for a package resource
  - `baseDir`: Package base directory, when applicable

**Note**: Built-in TUI commands (`/settings`, `/hotkeys`, etc.) are not included. They are handled only in interactive mode and would not execute if sent via `prompt`.

## Control plane (v2)

The control plane lets a host program answer permission and hook questions itself and steer a live session. It adds one handshake command (`initialize`), commands that act on the session, and three message types for the two-way traffic. The first block below covers the commands, the second the messages.

### initialize

Announce the host's capabilities and read the session's identity. Send it before the first prompt; sending it again replaces the capabilities.

```json
{"id": "init-1", "type": "initialize", "capabilities": {"canUseTool": true, "hooks": [{"callbackId": "pre-1", "event": "PreToolUse", "matcher": "write", "onFailure": "block", "timeoutMs": 5000}]}}
```

Both `capabilities` fields are optional:

- `canUseTool`: when `true`, every tool call raises a [`can_use_tool`](#can_use_tool-request) request before it runs.
- `hooks`: callbacks the CLI invokes with [`hook_callback`](#hook_callback-request) requests. Each has a `callbackId`, an `event`, and optionally `matcher`, `onFailure` and `timeoutMs`. `event` is one of `PreToolUse`, `PostToolUse`, `SessionStart`, `SessionEnd` and `Stop`; only `PreToolUse` and `PostToolUse` are dispatched today.

Response:

```json
{
  "id": "init-1",
  "type": "response",
  "command": "initialize",
  "success": true,
  "data": {
    "protocolVersion": 2,
    "capabilities": ["can_use_tool", "hook_callback", "hook_on_failure", "control_cancel_request", "set_permission_mode", "rewind_files", "mcp_status", "mcp_reconnect", "mcp_toggle", "stop_task", "get_context_usage"],
    "hookOnFailureSupported": true,
    "sessionId": "01a26599-0cfb-7149-9eac-7c1834c4a4bd",
    "model": {"provider": "anthropic", "id": "claude-sonnet-4-20250514"},
    "commands": [{"name": "fix-tests", "source": "prompt"}],
    "activeTools": ["read", "bash", "edit", "write"]
  }
}
```

`capabilities` lists the control commands and message kinds this build serves. `commands` has the same entries as [`get_commands`](#get_commands). `activeTools` is the set of tools the model is offered on its next request (`model` is the full [model object](#model-object), shortened here).

### set_permission_mode

Change the permission mode. Accepted modes are `ask` (also `default` or `manual`), `acceptEdits`, `auto`, `plan` and `dontAsk`. `bypassPermissions` turns bypass on. The optional `bypass` field switches bypass on or off in the same call.

```json
{"type": "set_permission_mode", "mode": "acceptEdits"}
```

Response:

```json
{"type": "response", "command": "set_permission_mode", "success": true, "data": {"mode": "acceptEdits", "bypass": false}}
```

`data.mode` is the canonical name (`ask` answers `default`). The mode applies to the next tool call. An unknown mode fails and changes nothing:

```json
{"type": "response", "command": "set_permission_mode", "success": false, "error": "Modo desconhecido \"bogus\". Use ask, acceptEdits, auto, plan, dontAsk (ou bypass on|off)."}
```

Bypass is refused when policy disables it.

### rewind_files

Restore the files that the agent changed since a user message. It needs file checkpointing, which is on by default and off with `NYCODE_DISABLE_FILE_CHECKPOINTING=1`. Name the checkpoint with `entryId` (the `entryId` of [`get_fork_messages`](#get_fork_messages)) or `userMessageId`. `dryRun: true` reports what would change without touching the disk.

```json
{"type": "rewind_files", "entryId": "6ab723be", "dryRun": true}
```

Response:

```json
{
  "type": "response",
  "command": "rewind_files",
  "success": true,
  "data": {"canRewind": true, "restored": false, "restoredFiles": 0, "filesChanged": ["a.txt"], "insertions": 1, "deletions": 1}
}
```

Without `dryRun`, `restored` is `true` and `restoredFiles` counts the files written back. The conversation is not changed. Errors, all with `success: false`:

| `error` | Cause |
|---|---|
| `entryId or userMessageId is required` | neither field was sent |
| `No checkpoint found for entry: <id>` | no checkpoint for that entry |
| `File checkpointing is disabled` | checkpointing is off |

### mcp_status

List the MCP servers and their state.

```json
{"type": "mcp_status"}
```

Response:

```json
{
  "type": "response",
  "command": "mcp_status",
  "success": true,
  "data": {"servers": [{"name": "fx", "enabled": true, "status": "connected", "transport": "stdio", "toolCount": 2}]}
}
```

`status` is `connected` for a live server and `disabled` after `mcp_toggle` with `enabled: false`; other values describe a server that is not connected, with `error` when there is one. `transport` is `stdio` or `http`. `servers` is empty when none is configured. Servers connect in the background after start, so poll until the one you need is `connected`.

### mcp_toggle

Enable or disable a server. A disabled server's tools leave the active tools at once (see `initialize` and the next model request); enabling it connects again and brings them back.

```json
{"type": "mcp_toggle", "serverName": "fx", "enabled": false}
```

Response:

```json
{"type": "response", "command": "mcp_toggle", "success": true, "data": {"serverName": "fx", "enabled": false}}
```

Errors: `MCP server not found: <name>` for an unknown server and `serverName is required` for an empty name.

### mcp_reconnect

Drop and reopen a server's connection.

```json
{"type": "mcp_reconnect", "serverName": "fx"}
```

Response:

```json
{"type": "response", "command": "mcp_reconnect", "success": true, "data": {"serverName": "fx", "reconnected": true}}
```

A disabled server is not an error: the response is a success with `reconnected: false` and `error: "MCP server \"fx\" is disabled."`. The errors of `mcp_toggle` (unknown server, empty name) apply here too.

### stop_task

Stop a background task: a `run` started by the model, or a background subagent. The task id is the one the tool returned when it started the task.

```json
{"type": "stop_task", "taskId": "rk8tl1"}
```

Response:

```json
{"type": "response", "command": "stop_task", "success": true, "data": {"taskId": "rk8tl1", "stopped": true, "status": "stopped"}}
```

`status` is `stopped` (the stop was sent; the process ends after SIGINT, then SIGTERM and SIGKILL if it resists), `not_running` (the task already ended) or `not_found` (no such id; `stopped` is `false`). An empty `taskId` fails with `taskId is required`.

### get_context_usage

Break down what fills the context window.

```json
{"type": "get_context_usage"}
```

Response:

```json
{
  "type": "response",
  "command": "get_context_usage",
  "success": true,
  "data": {
    "totalTokens": 15,
    "maxTokens": 64000,
    "percentage": 0.0234375,
    "categories": {"system": 1647, "tools": 4094, "projectContext": 0, "skills": 765, "messages": 6742, "toolResults": 61},
    "autoCompactThreshold": 47616,
    "autoCompactEnabled": true
  }
}
```

`totalTokens` and `percentage` come from the provider's last usage report (`0` in a new session). The `categories` are estimates (about four characters per token), so they do not add up to `totalTokens`. `autoCompactThreshold` is `null` when auto-compaction is off. `data` is `null` when the session has no known context window.

### control_request and control_response

With `canUseTool` or a matching hook, the CLI writes a `control_request` on stdout and waits for the host's `control_response`, which echoes the `request_id`. The call stays blocked until the host answers, cancels, or the timeout passes (30 seconds, or the hook's `timeoutMs`; `can_use_tool` has no `timeoutMs`). Neither message has a command `id`, and the host's `control_response` gets no reply. A response that is malformed or has an unknown `request_id` never allows a call: an unknown id is ignored, a malformed payload counts as an `error`.

#### can_use_tool request

Sent for each tool call once the permission gate lets it through (an allow rule, an accepting mode or an approved dialog), before the tool runs:

```json
{"type": "control_request", "request_id": "928fc802-65a3-4e19-aaaf-d4d3d4d43bef", "request": {"kind": "can_use_tool", "toolName": "write", "input": {"path": "n.txt", "content": "x\n"}, "toolCallId": "call_1_0", "reason": "Allow write?"}}
```

A permission rule that asks (`permissions.ask`) is routed here once, with its text in `reason`, instead of an `extension_ui_request` dialog. Answer with one of:

```json
{"type": "control_response", "request_id": "928fc802-65a3-4e19-aaaf-d4d3d4d43bef", "response": {"kind": "allow"}}
{"type": "control_response", "request_id": "928fc802-65a3-4e19-aaaf-d4d3d4d43bef", "response": {"kind": "allow", "updatedInput": {"path": "other.txt", "content": "y\n"}}}
{"type": "control_response", "request_id": "928fc802-65a3-4e19-aaaf-d4d3d4d43bef", "response": {"kind": "deny", "message": "Not in this repo", "interrupt": true}}
```

- `allow` runs the call; `updatedInput` replaces the tool's arguments (the call runs with exactly those).
- `deny` refuses it. `message` is the tool result the model sees and nothing runs. With `interrupt: true` the run ends without another model request.
- `{"kind": "error", "error": "..."}`, a cancel or a timeout deny the call and the result reads `Tool "write" denied (fail-closed): <error>`.

#### hook_callback request

Sent for a registered hook whose `matcher` (an exact tool name or a regular expression; `*` or none matches every tool) matches the tool:

```json
{"type": "control_request", "request_id": "…", "request": {"kind": "hook_callback", "callbackId": "pre-1", "event": "PreToolUse", "toolName": "write", "toolCallId": "call_1_0", "input": {"path": "n.txt", "content": "x\n"}}}
```

A `PostToolUse` request also carries `output` (the tool's result content) and `isError`. Answer with a `hook_result`:

```json
{"type": "control_response", "request_id": "…", "response": {"kind": "hook_result", "block": true, "reason": "Not allowed here"}}
```

- `PreToolUse`: `block: true` stops the call and `reason` is the tool result (`Blocked by PreToolUse hook (<callbackId>)` when it is empty). Without `block` the call runs, with `updatedInput` as its arguments when given. `deny` also blocks (and `interrupt` ends the run).
- `PostToolUse`: `additionalContext` is appended to the tool result the model sees.
- When the host answers `error`, or does not answer within `timeoutMs`, the hook is skipped, unless it was registered with `"onFailure": "block"`: then the call is blocked with `PreToolUse hook failed (<callbackId>): <error>`. A timeout reads `Control request timed out after <timeoutMs>ms`.

### control_cancel_request

Cancel a request that is still waiting: a [`control_request`](#control_request-and-control_response) from the CLI, or an `extension_ui_request` dialog ([RPC Extension UI](rpc-extension-ui.md)). `request_id` is the `request_id` of the control request, or the `id` of the dialog.

```json
{"id": "c-1", "type": "control_cancel_request", "request_id": "928fc802-65a3-4e19-aaaf-d4d3d4d43bef"}
```

Response (only when `id` is set):

```json
{"id": "c-1", "type": "response", "command": "control_cancel_request", "success": true, "data": {"cancelled": true}}
```

`cancelled` is `false` for an id that is unknown or already answered. A cancelled `can_use_tool` request denies the call fail-closed (`Control request cancelled`). A cancelled confirm dialog refuses the call, which ends the run like a declined confirm; the process keeps serving.

## Model object

Model commands return the complete configured model definition. Costs are in US dollars per million tokens.

```json
{
  "id": "claude-sonnet-4-20250514",
  "name": "Claude Sonnet 4",
  "api": "anthropic-messages",
  "provider": "anthropic",
  "baseUrl": "https://api.anthropic.com",
  "reasoning": true,
  "input": ["text", "image"],
  "contextWindow": 200000,
  "maxTokens": 16384,
  "cost": {
    "input": 3.0,
    "output": 15.0,
    "cacheRead": 0.3,
    "cacheWrite": 3.75
  }
}
```

For model configuration, see [Configure a compatible endpoint](models.md#configure-a-compatible-endpoint). For TypeScript, use the exported `Model` type from `@nycode/ai`.
