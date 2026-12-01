/**
 * Self-contained guest bootstrap script executed inside an isolated Node worker
 * (`new Worker(script, { eval: true, execArgv: ["--permission"], env: {} })`).
 *
 * Uses `node:worker_threads` only. All host capabilities (UI prompts, mediated
 * `op:*` calls, registrations) are proxied over the host-owned `MessagePort`.
 */

export const WORKER_BOOTSTRAP_SOURCE: string = `
"use strict";
const { workerData } = require("node:worker_threads");

(async () => {
	const { code, port, origin } = workerData;
	const handlers = new Map();
	const tools = new Map();
	const commands = new Map();
	const flags = new Map();
	const pendingOps = new Map();
	let nextHandlerId = 1;
	let nextOpCallId = 1;

	function callOp(op, args) {
		return new Promise((resolve, reject) => {
			const callId = nextOpCallId++;
			pendingOps.set(callId, { resolve, reject });
			port.postMessage({ kind: "op_call", callId, op, args });
		});
	}

	function createWorkerContext(snapshot) {
		const ui = {
			notify(message, type) {
				void callOp("ui.notify", { message, type });
			},
			select(title, options) {
				return callOp("ui.select", { title, options });
			},
			confirm(title, message) {
				return callOp("ui.confirm", { title, message });
			},
			input(title, placeholder) {
				return callOp("ui.input", { title, placeholder });
			},
			setStatus(key, text) {
				void callOp("ui.setStatus", { key, text });
			},
			setWidget(key, content) {
				void callOp("ui.setWidget", { key, content });
			},
		};
		return Object.freeze({
			cwd: snapshot.cwd,
			mode: snapshot.mode,
			hasUI: snapshot.hasUI,
			ui,
			isIdle: () => snapshot.isIdle,
			isProjectTrusted: () => snapshot.isProjectTrusted,
			origin: Object.freeze({ ...origin }),
			op: callOp,
		});
	}

	const api = {
		origin: Object.freeze({ ...origin }),
		op: callOp,
		ops: Object.freeze({
			fs: Object.freeze({
				read: (filePath) => callOp("op:fs.read", { path: filePath }),
				write: (filePath, content) => callOp("op:fs.write", { path: filePath, content }),
			}),
			env: Object.freeze({
				get: (name) => callOp("op:env.get", { name }),
			}),
			process: Object.freeze({
				run: (command, args) => callOp("op:process.run", { command, args }),
			}),
		}),
		on(event, handler) {
			const handlerId = "h_" + String(nextHandlerId++);
			handlers.set(handlerId, handler);
			port.postMessage({ kind: "register_handler", event, handlerId });
			return () => {
				if (!handlers.delete(handlerId)) return;
				port.postMessage({ kind: "unregister_handler", event, handlerId });
			};
		},
		registerTool(tool) {
			tools.set(tool.name, tool);
			port.postMessage({
				kind: "register_tool",
				name: tool.name,
				label: tool.label ?? tool.name,
				description: tool.description ?? "",
				parameters: tool.parameters ?? { type: "object", properties: {} },
				exposure: tool.exposure,
			});
			return () => api.unregisterTool(tool.name);
		},
		unregisterTool(name) {
			const existed = tools.delete(name);
			if (existed) port.postMessage({ kind: "unregister_tool", name });
			return existed;
		},
		registerCommand(name, options) {
			commands.set(name, options);
			port.postMessage({
				kind: "register_command",
				name,
				description: options.description,
			});
			return () => api.unregisterCommand(name);
		},
		unregisterCommand(name) {
			const existed = commands.delete(name);
			if (existed) port.postMessage({ kind: "unregister_command", name });
			return existed;
		},
		registerFlag(name, options) {
			flags.set(name, options);
			port.postMessage({
				kind: "register_flag",
				name,
				flagType: options.type,
				description: options.description,
				defaultValue: options.default,
			});
			return () => api.unregisterFlag(name);
		},
		unregisterFlag(name) {
			const existed = flags.delete(name);
			if (existed) port.postMessage({ kind: "unregister_flag", name });
			return existed;
		},
		sendMessage(message, options) {
			void callOp("runtime.sendMessage", { message, options });
		},
		appendEntry(customType, data) {
			void callOp("runtime.appendEntry", { customType, data });
		},
	};

	port.on("message", async (msg) => {
		if (!msg || typeof msg !== "object") return;
		if (msg.kind === "op_result") {
			const pending = pendingOps.get(msg.callId);
			if (!pending) return;
			pendingOps.delete(msg.callId);
			if (msg.ok) pending.resolve(msg.value);
			else pending.reject(new Error(msg.error ?? "Host operation denied"));
			return;
		}
		if (msg.kind === "shutdown") {
			port.close();
			process.exit(0);
			return;
		}
		if (msg.kind === "invoke_handler") {
			const fn = handlers.get(msg.handlerId);
			if (!fn) {
				port.postMessage({ kind: "rpc_result", callId: msg.callId, ok: true, value: undefined });
				return;
			}
			try {
				const ctx = createWorkerContext(msg.ctxSnapshot);
				const value = await fn(msg.event, ctx);
				port.postMessage({ kind: "rpc_result", callId: msg.callId, ok: true, value });
			} catch (err) {
				port.postMessage({
					kind: "rpc_result",
					callId: msg.callId,
					ok: false,
					error: err instanceof Error ? err.message : String(err),
					stack: err instanceof Error ? err.stack : undefined,
				});
			}
			return;
		}
		if (msg.kind === "invoke_tool") {
			const tool = tools.get(msg.name);
			if (!tool) {
				port.postMessage({
					kind: "rpc_result",
					callId: msg.callId,
					ok: false,
					error: "Unknown worker tool: " + msg.name,
				});
				return;
			}
			try {
				const ctx = createWorkerContext(msg.ctxSnapshot);
				const value = await tool.execute(msg.toolCallId, msg.params, undefined, undefined, ctx);
				port.postMessage({ kind: "rpc_result", callId: msg.callId, ok: true, value });
			} catch (err) {
				port.postMessage({
					kind: "rpc_result",
					callId: msg.callId,
					ok: false,
					error: err instanceof Error ? err.message : String(err),
					stack: err instanceof Error ? err.stack : undefined,
				});
			}
			return;
		}
		if (msg.kind === "invoke_command") {
			const cmd = commands.get(msg.name);
			if (!cmd) {
				port.postMessage({
					kind: "rpc_result",
					callId: msg.callId,
					ok: false,
					error: "Unknown worker command: " + msg.name,
				});
				return;
			}
			try {
				const ctx = createWorkerContext(msg.ctxSnapshot);
				await cmd.handler(msg.args, ctx);
				port.postMessage({ kind: "rpc_result", callId: msg.callId, ok: true, value: undefined });
			} catch (err) {
				port.postMessage({
					kind: "rpc_result",
					callId: msg.callId,
					ok: false,
					error: err instanceof Error ? err.message : String(err),
					stack: err instanceof Error ? err.stack : undefined,
				});
			}
		}
	});

	try {
		const b64 = Buffer.from(code, "utf8").toString("base64");
		const mod = await import("data:text/javascript;base64," + b64);
		const factory = mod.default;
		if (typeof factory !== "function") {
			throw new Error("Isolated extension must export a default factory function");
		}
		await factory(api);
		port.postMessage({ kind: "ready" });
	} catch (err) {
		port.postMessage({
			kind: "init_error",
			message: err instanceof Error ? err.message : String(err),
			stack: err instanceof Error ? err.stack : undefined,
		});
	}
})();
`;
