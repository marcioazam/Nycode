import type { Theme } from "../../../modes/interactive/theme/theme.ts";
import type { EventBus } from "../../event-bus.ts";
import type { ExtensionFactory, InlineExtension, LoadExtensionsResult } from "../../extensions/types.ts";
import type { PromptTemplate } from "../../prompts/prompt-templates.ts";
import type { Skill } from "../../prompts/skills.ts";
import type { SettingsManager } from "../../settings/settings-manager.ts";
import type { PackageCommandOutput, PathMetadata, ProgressCallback } from "../package-manager/types.ts";
import type { DefaultPackageManager } from "../package-manager.ts";
import type { ResourceDiagnostic } from "../resource-diagnostics.ts";
import type { SourceInfo } from "../source-info.ts";

export type BuiltinExtension = Exclude<InlineExtension, ExtensionFactory>;

export interface ResourceExtensionPaths {
	skillPaths?: Array<{ path: string; metadata: PathMetadata }>;
	promptPaths?: Array<{ path: string; metadata: PathMetadata }>;
	themePaths?: Array<{ path: string; metadata: PathMetadata }>;
}

export interface ResourceLoaderReloadOptions {
	resolveProjectTrust?: (input: { extensionsResult: LoadExtensionsResult }) => Promise<boolean>;
}

export interface ResourceLoader {
	getExtensions(): LoadExtensionsResult;
	getSkills(): { skills: Skill[]; diagnostics: ResourceDiagnostic[] };
	getPrompts(): { prompts: PromptTemplate[]; diagnostics: ResourceDiagnostic[] };
	getThemes(): { themes: Theme[]; diagnostics: ResourceDiagnostic[] };
	getAgentsFiles(): { agentsFiles: Array<{ path: string; content: string }> };
	getSystemPrompt(): string | undefined;
	getSystemPromptSource(): { path: string } | undefined;
	getAppendSystemPrompt(): string[];
	getAppendSystemPromptSources(): Array<{ path: string }>;
	extendResources(paths: ResourceExtensionPaths): void;
	reload(options?: ResourceLoaderReloadOptions): Promise<void>;
}

export interface DefaultResourceLoaderOptions {
	cwd: string;
	agentDir: string;
	settingsManager?: SettingsManager | undefined;
	eventBus?: EventBus | undefined;
	/** Where git and npm output goes when packages are installed or refreshed. Default `inherit`. */
	packageCommandOutput?: PackageCommandOutput | undefined;
	/** Called when packages are installed or refreshed, e.g. to show `Installing npm:foo...`. */
	onPackageProgress?: ProgressCallback | undefined;
	additionalExtensionPaths?: string[] | undefined;
	additionalSkillPaths?: string[] | undefined;
	additionalPromptTemplatePaths?: string[] | undefined;
	additionalThemePaths?: string[] | undefined;
	extensionFactories?: InlineExtension[] | undefined;
	noExtensions?: boolean | undefined;
	/** Built-in extensions not to load, by name (such as `mcp`), even when settings or `-e` enable them. */
	disabledBuiltinExtensions?: string[] | undefined;
	noSkills?: boolean | undefined;
	noPromptTemplates?: boolean | undefined;
	noThemes?: boolean | undefined;
	noContextFiles?: boolean | undefined;
	systemPrompt?: string | undefined;
	appendSystemPrompt?: string[] | undefined;
	extensionsOverride?: ((base: LoadExtensionsResult) => LoadExtensionsResult) | undefined;
	skillsOverride?:
		| ((base: { skills: Skill[]; diagnostics: ResourceDiagnostic[] }) => {
				skills: Skill[];
				diagnostics: ResourceDiagnostic[];
		  })
		| undefined;
	promptsOverride?:
		| ((base: { prompts: PromptTemplate[]; diagnostics: ResourceDiagnostic[] }) => {
				prompts: PromptTemplate[];
				diagnostics: ResourceDiagnostic[];
		  })
		| undefined;
	themesOverride?:
		| ((base: { themes: Theme[]; diagnostics: ResourceDiagnostic[] }) => {
				themes: Theme[];
				diagnostics: ResourceDiagnostic[];
		  })
		| undefined;
	agentsFilesOverride?:
		| ((base: { agentsFiles: Array<{ path: string; content: string }> }) => {
				agentsFiles: Array<{ path: string; content: string }>;
		  })
		| undefined;
	systemPromptOverride?: ((base: string | undefined) => string | undefined) | undefined;
	appendSystemPromptOverride?: ((base: string[]) => string[]) | undefined;
}

export interface ResourceLoaderState {
	cwd: string;
	agentDir: string;
	settingsManager: SettingsManager;
	eventBus: EventBus;
	packageManager: DefaultPackageManager;
	additionalExtensionPaths: string[];
	additionalSkillPaths: string[];
	additionalPromptTemplatePaths: string[];
	additionalThemePaths: string[];
	extensionFactories: InlineExtension[];
	builtinExtensions: Map<string, BuiltinExtension>;
	noExtensions: boolean;
	disabledBuiltinExtensions: Set<string>;
	noSkills: boolean;
	noPromptTemplates: boolean;
	noThemes: boolean;
	noContextFiles: boolean;
	systemPromptSource: string | undefined;
	appendSystemPromptSource: string[] | undefined;
	extensionsOverride: ((base: LoadExtensionsResult) => LoadExtensionsResult) | undefined;
	skillsOverride:
		| ((base: { skills: Skill[]; diagnostics: ResourceDiagnostic[] }) => {
				skills: Skill[];
				diagnostics: ResourceDiagnostic[];
		  })
		| undefined;
	promptsOverride:
		| ((base: { prompts: PromptTemplate[]; diagnostics: ResourceDiagnostic[] }) => {
				prompts: PromptTemplate[];
				diagnostics: ResourceDiagnostic[];
		  })
		| undefined;
	themesOverride:
		| ((base: { themes: Theme[]; diagnostics: ResourceDiagnostic[] }) => {
				themes: Theme[];
				diagnostics: ResourceDiagnostic[];
		  })
		| undefined;
	agentsFilesOverride:
		| ((base: { agentsFiles: Array<{ path: string; content: string }> }) => {
				agentsFiles: Array<{ path: string; content: string }>;
		  })
		| undefined;
	systemPromptOverride: ((base: string | undefined) => string | undefined) | undefined;
	appendSystemPromptOverride: ((base: string[]) => string[]) | undefined;
	extensionsResult: LoadExtensionsResult;
	skills: Skill[];
	skillDiagnostics: ResourceDiagnostic[];
	prompts: PromptTemplate[];
	promptDiagnostics: ResourceDiagnostic[];
	themes: Theme[];
	themeDiagnostics: ResourceDiagnostic[];
	agentsFiles: Array<{ path: string; content: string }>;
	systemPrompt: string | undefined;
	systemPromptSourcePath: string | undefined;
	appendSystemPrompt: string[];
	appendSystemPromptSourcePaths: string[];
	lastSkillPaths: string[];
	extensionSkillSourceInfos: Map<string, SourceInfo>;
	extensionPromptSourceInfos: Map<string, SourceInfo>;
	extensionThemeSourceInfos: Map<string, SourceInfo>;
	resourceMetadataByPath: Map<string, PathMetadata>;
	lastPromptPaths: string[];
	lastThemePaths: string[];
	loaded: boolean;
}
