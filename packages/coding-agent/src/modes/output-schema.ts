/**
 * Deterministic JSON Schema output validation for headless print mode (`--output-schema` / `--json-schema`).
 */

import { readFileSync } from "node:fs";
import * as path from "node:path";
import type { TSchema } from "typebox";
import { Compile } from "typebox/compile";
import type { TLocalizedValidationError } from "typebox/error";

type CompiledValidator = ReturnType<typeof Compile>;

export interface CompiledOutputSchema {
	schema: Record<string, unknown>;
	rawJson: string;
	validator: CompiledValidator;
}

export type OutputSchemaValidationResult =
	| { ok: true; canonicalJson: string; value: unknown }
	| { ok: false; errors: string[] };

function formatValidationPath(error: TLocalizedValidationError): string {
	if (error.keyword === "required") {
		const requiredProperties = (error.params as { requiredProperties?: string[] }).requiredProperties;
		const requiredProperty = requiredProperties?.[0];
		if (requiredProperty) {
			const basePath = error.instancePath.replace(/^\//, "").replace(/\//g, ".");
			return basePath ? `${basePath}.${requiredProperty}` : requiredProperty;
		}
	}
	const dotted = error.instancePath.replace(/^\//, "").replace(/\//g, ".");
	return dotted || "root";
}

/**
 * Load and compile a JSON Schema supplied either as inline JSON (`{...}`) or as a file path.
 * Throws an Error with an actionable message on missing file, invalid JSON, or invalid schema.
 */
export function loadOutputSchema(spec: string, cwd = process.cwd()): CompiledOutputSchema {
	const trimmed = spec.trim();
	if (!trimmed) {
		throw new Error("--output-schema requires a file path or inline JSON object");
	}
	let rawText: string;
	let sourceLabel: string;
	if (trimmed.startsWith("{")) {
		rawText = trimmed;
		sourceLabel = "inline JSON";
	} else {
		const resolved = path.resolve(cwd, trimmed);
		sourceLabel = resolved;
		try {
			rawText = readFileSync(resolved, "utf-8");
		} catch (error) {
			const msg = error instanceof Error ? error.message : String(error);
			throw new Error(`Failed to read --output-schema file (${resolved}): ${msg}`);
		}
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(rawText);
	} catch (error) {
		const msg = error instanceof Error ? error.message : String(error);
		throw new Error(`Invalid JSON in --output-schema (${sourceLabel}): ${msg}`);
	}

	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		throw new Error(`Invalid --output-schema (${sourceLabel}): top-level value must be a JSON Schema object`);
	}

	try {
		const validator = Compile(parsed as TSchema);
		return {
			schema: parsed as Record<string, unknown>,
			rawJson: JSON.stringify(parsed),
			validator,
		};
	} catch (error) {
		const msg = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to compile --output-schema (${sourceLabel}): ${msg}`);
	}
}

function unwrapJsonFence(rawText: string): string {
	const trimmed = rawText.trim();
	const fenced = /^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed);
	return fenced ? fenced[1].trim() : trimmed;
}

/**
 * Validate assistant output text against a compiled schema without invoking any LLM.
 */
export function validateOutputAgainstSchema(
	rawText: string,
	compiled: CompiledOutputSchema,
): OutputSchemaValidationResult {
	const candidate = unwrapJsonFence(rawText);
	if (!candidate) {
		return { ok: false, errors: ["root: empty output; expected valid JSON"] };
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(candidate);
	} catch (error) {
		const msg = error instanceof Error ? error.message : String(error);
		return { ok: false, errors: [`root: output is not valid JSON (${msg})`] };
	}
	if (compiled.validator.Check(parsed)) {
		return { ok: true, canonicalJson: JSON.stringify(parsed), value: parsed };
	}
	const errors = [...compiled.validator.Errors(parsed)].map((err) => `${formatValidationPath(err)}: ${err.message}`);
	return { ok: false, errors: errors.length > 0 ? errors : ["root: value does not match schema"] };
}

/** Turn-local constraint appended only when `--output-schema` / `--json-schema` is explicitly active. */
export function buildOutputSchemaPromptSuffix(compiled: CompiledOutputSchema): string {
	return `\n\nRespond ONLY with a valid JSON value conforming to this JSON Schema (no surrounding prose or markdown fences):\n${compiled.rawJson}`;
}

/** Single bounded repair turn instruction sent when the initial output fails deterministic validation. */
export function buildOutputSchemaRepairPrompt(errors: readonly string[], compiled: CompiledOutputSchema): string {
	const list = errors.map((e) => `- ${e}`).join("\n");
	return `Your previous response did not match the required JSON Schema:\n${list}\n\nRespond ONLY with a corrected valid JSON value conforming to this JSON Schema (no surrounding prose or markdown fences):\n${compiled.rawJson}`;
}
