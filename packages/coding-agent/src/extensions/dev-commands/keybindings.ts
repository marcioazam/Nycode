/** /keybindings: edita keybindings.json no editor do Nycode, valida, grava com .bak e recarrega. */

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getAgentDir } from "../../config.ts";
import type { ExtensionCommandContext } from "../../core/extensions/types.ts";
import { writeFileAtomicSync } from "../../fs/atomic-write.ts";

export interface Validation {
	errors: string[];
	warnings: string[];
}

// ponytail: o pacote não exporta a lista de ids em valor; vale só o formato app.x / tui.x.
const ID_SHAPE = /^(app|tui)\.[A-Za-z][\w.]*$/;

function isPlainObject(v: unknown): v is Record<string, unknown> {
	return typeof v === "object" && v !== null && !Array.isArray(v);
}

function validateBindingEntry(id: string, v: unknown, errors: string[], warnings: string[]): void {
	if (!(typeof v === "string" || (Array.isArray(v) && v.every((x) => typeof x === "string"))))
		errors.push(`"${id}": o valor deve ser texto ou lista de textos.`);
	if (!ID_SHAPE.test(id)) warnings.push(`Id desconhecido: "${id}" (esperado app.* ou tui.*).`);
}

function validateBindingsField(v: unknown, errors: string[], warnings: string[]): void {
	if (isPlainObject(v)) {
		for (const [id, entry] of Object.entries(v)) validateBindingEntry(id, entry, errors, warnings);
		return;
	}
	if (Array.isArray(v)) {
		for (let i = 0; i < v.length; i++) {
			const block = v[i];
			if (!isPlainObject(block) || typeof block.context !== "string" || !isPlainObject(block.bindings)) {
				errors.push(`"bindings[${i}]": esperado objeto com "context" (texto) e "bindings" (objeto).`);
				continue;
			}
			for (const [key, action] of Object.entries(block.bindings)) {
				if (
					!(
						action === null ||
						typeof action === "string" ||
						(Array.isArray(action) && action.every((x) => typeof x === "string"))
					)
				)
					errors.push(`"bindings[${i}].bindings.${key}": o valor deve ser texto, lista de textos ou null.`);
			}
		}
		return;
	}
	errors.push('"bindings": o valor deve ser um objeto ou lista de blocos de atalhos.');
}

export function validateKeybindings(text: string): Validation {
	const errors: string[] = [];
	const warnings: string[] = [];
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch (e) {
		return { errors: [`JSON inválido: ${e instanceof Error ? e.message : String(e)}`], warnings };
	}
	if (!isPlainObject(data)) return { errors: ["O JSON deve ser um objeto."], warnings };
	for (const [id, v] of Object.entries(data)) {
		if (id === "$schema") {
			if (typeof v !== "string") errors.push('"$schema": o valor deve ser texto.');
			continue;
		}
		if (id === "bindings") {
			validateBindingsField(v, errors, warnings);
			continue;
		}
		validateBindingEntry(id, v, errors, warnings);
	}
	return { errors, warnings };
}

export async function editKeybindings(
	ctx: ExtensionCommandContext,
	path: string = join(getAgentDir(), "keybindings.json"),
): Promise<void> {
	if (!ctx.hasUI) return ctx.ui.notify(`Arquivo de atalhos: ${path}`, "info");
	const existed = existsSync(path);
	const edited = await ctx.ui.editor("keybindings.json", existed ? readFileSync(path, "utf8") : "{\n}\n");
	if (edited === undefined) return ctx.ui.notify("Edição cancelada; nada foi gravado.", "info");
	const { errors, warnings } = validateKeybindings(edited);
	if (errors.length) return ctx.ui.notify(`keybindings.json não gravado:\n${errors.join("\n")}`, "error");
	try {
		mkdirSync(dirname(path), { recursive: true });
		if (existed) copyFileSync(path, `${path}.bak`);
		writeFileAtomicSync(path, edited);
	} catch (e) {
		return ctx.ui.notify(`keybindings.json não gravado: ${e instanceof Error ? e.message : String(e)}`, "error");
	}
	ctx.ui.notify(
		`keybindings.json gravado${existed ? " (backup em .bak)" : ""}.${warnings.length ? `\n${warnings.join("\n")}` : ""}`,
		warnings.length ? "warning" : "info",
	);
	await ctx.reload();
}
