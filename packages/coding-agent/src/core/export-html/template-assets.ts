import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getExportTemplateDir } from "../../config.ts";

const EXPORT_TEMPLATE_CSS_PARTS = ["styles/layout-and-sidebar.css", "styles/messages-and-content.css"] as const;

const EXPORT_TEMPLATE_JS_PARTS = [
	"scripts/01-data-and-tree.js",
	"scripts/02-filters-and-format.js",
	"scripts/03-rendering.js",
	"scripts/04-navigation-and-init.js",
] as const;

export function loadExportTemplateCss(templateDir: string = getExportTemplateDir()): string {
	return EXPORT_TEMPLATE_CSS_PARTS.map((part) => readFileSync(join(templateDir, part), "utf-8")).join("");
}

export function loadExportTemplateJs(templateDir: string = getExportTemplateDir()): string {
	const body = EXPORT_TEMPLATE_JS_PARTS.map((part) => readFileSync(join(templateDir, part), "utf-8")).join("");
	return `    (function() {\n      'use strict';\n${body}    })();\n`;
}

/** A fresh nonce for one export: it goes in the policy and on each inline `<style>` and `<script>` block. */
export function newExportNonce(): string {
	return randomBytes(16).toString("base64");
}

/**
 * The export's Content-Security-Policy. Inline scripts and style blocks run only with the nonce (no `unsafe-inline`
 * for scripts, so markup in a transcript cannot run code); style attributes stay allowed because the ANSI renderer
 * emits them; images are data URIs (embedded images) or https; nothing may connect, frame or submit.
 */
export function buildExportCsp(nonce: string): string {
	return [
		"default-src 'none'",
		`script-src 'nonce-${nonce}'`,
		`style-src 'nonce-${nonce}'`,
		"style-src-attr 'unsafe-inline'",
		"img-src data: https:",
		"base-uri 'none'",
		"form-action 'none'",
	].join("; ");
}
