import assert from "node:assert";
import { describe, it } from "node:test";
import { stripTerminalSequences } from "../../../src/ansi-text/ansi-text.ts";
import { CombinedAutocompleteProvider } from "../../../src/autocomplete/autocomplete.ts";
import type { AutocompleteItem, AutocompleteProvider } from "../../../src/autocomplete/autocomplete-types.ts";
import { Editor } from "../../../src/editor/editor.ts";
import { defaultEditorTheme } from "../../test-themes.ts";
import { applyCompletion, createTestTUI, flushAutocomplete } from "../support/editor-test-support.ts";

describe("Editor component", () => {
	describe("Autocomplete", () => {
		it("moves the autocomplete selection with selection page keys (#7629)", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			let submitted = "";
			editor.onSubmit = (text) => {
				submitted = text;
			};
			editor.setAutocompleteProvider({
				getSuggestions: async () => ({
					items: Array.from({ length: 12 }, (_, index) => ({
						value: `/command-${index}`,
						label: `command-${index}`,
					})),
					prefix: "/",
				}),
				applyCompletion,
			});

			assert.strictEqual(editor.capturesViewportInput, false);
			editor.handleInput("/");
			await flushAutocomplete();
			assert.strictEqual(editor.capturesViewportInput, true);

			editor.handleInput("\x1b[6~");
			editor.handleInput("\x1b[6~");
			editor.handleInput("\x1b[5~");
			editor.handleInput("\r");

			assert.strictEqual(submitted, "/command-5");
		});

		// Regression test for #12309: Enter on a Tab menu for an absolute path submitted the prompt.
		it("Enter on a Tab path menu with a / prefix completes without submitting", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			const submitted: string[] = [];
			editor.onSubmit = (text) => submitted.push(text);
			editor.setAutocompleteProvider({
				getSuggestions: async () => ({
					items: [
						{ value: "/tmp/x/file-one.md", label: "file-one.md" },
						{ value: "/tmp/x/file-two.md", label: "file-two.md" },
					],
					prefix: "/tmp/x/fi",
				}),
				applyCompletion,
			});
			editor.setText("look at /tmp/x/fi");

			editor.handleInput("\t");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);
			editor.handleInput("\r");

			assert.deepStrictEqual(submitted, []);
			assert.strictEqual(editor.getText(), "look at /tmp/x/file-one.md");
		});

		it("Enter on an argument menu with a / prefix completes without submitting", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			const submitted: string[] = [];
			editor.onSubmit = (text) => submitted.push(text);
			editor.setAutocompleteProvider(
				new CombinedAutocompleteProvider(
					[
						{
							name: "open",
							getArgumentCompletions: (prefix) =>
								prefix.startsWith("/") ? [{ value: "/tmp/alpha", label: "alpha" }] : null,
						},
					],
					process.cwd(),
				),
			);

			for (const char of "/open /tm") editor.handleInput(char);
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);
			editor.handleInput("\r");

			assert.deepStrictEqual(submitted, []);
			assert.strictEqual(editor.getText(), "/open /tmp/alpha");
		});

		it("Enter on a Tab slash command menu submits the command", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			const submitted: string[] = [];
			editor.onSubmit = (text) => submitted.push(text);
			editor.setAutocompleteProvider(
				new CombinedAutocompleteProvider([{ name: "model" }, { name: "session" }], process.cwd()),
			);
			editor.setText("/mo");

			editor.handleInput("\t");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);
			editor.handleInput("\r");

			assert.deepStrictEqual(submitted, ["/model"]);
		});

		it("hides autocomplete when backspacing slash command to empty", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);

			// Mock provider with slash commands
			const mockProvider: AutocompleteProvider = {
				getSuggestions: async (lines, _cursorLine, cursorCol) => {
					const text = lines[0] || "";
					const prefix = text.slice(0, cursorCol);
					// Only return slash command suggestions when line starts with /
					if (prefix.startsWith("/")) {
						const commands = [
							{ value: "/model", label: "model", description: "Change model" },
							{ value: "/help", label: "help", description: "Show help" },
						];
						const query = prefix.slice(1); // Remove leading /
						const filtered = commands.filter((c) => c.value.startsWith(query));
						if (filtered.length > 0) {
							return { items: filtered, prefix };
						}
					}
					return null;
				},
				applyCompletion,
			};

			editor.setAutocompleteProvider(mockProvider);

			// Type "/" - should show slash command suggestions
			editor.handleInput("/");
			await flushAutocomplete();
			assert.strictEqual(editor.getText(), "/");
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			// Backspace to delete "/" - should hide autocomplete completely
			editor.handleInput("\x7f"); // Backspace
			await flushAutocomplete();
			assert.strictEqual(editor.getText(), "");
			assert.strictEqual(editor.isShowingAutocomplete(), false);
		});

		it("applies exact typed slash-argument value on Enter even when first item is highlighted", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);

			// Mock provider for /argtest command with argument completions
			const mockProvider: AutocompleteProvider = {
				getSuggestions: async (lines, _cursorLine, cursorCol) => {
					const text = lines[0] || "";
					const beforeCursor = text.slice(0, cursorCol);

					// Check if we're in argument completion context: "/argtest <prefix>"
					const argtestMatch = beforeCursor.match(/^\/argtest\s+(\S+)$/);
					if (argtestMatch) {
						const argumentText = argtestMatch[1]!;
						const allArguments = [
							{ value: "one", label: "one" },
							{ value: "two", label: "two" },
							{ value: "three", label: "three" },
						];
						// Return all arguments that start with the typed prefix
						const filtered = allArguments.filter((arg) => arg.value.startsWith(argumentText));
						if (filtered.length > 0) {
							return { items: filtered, prefix: argumentText };
						}
					}
					return null;
				},
				applyCompletion,
			};

			editor.setAutocompleteProvider(mockProvider);

			// Type "/argtest two"
			editor.handleInput("/");
			editor.handleInput("a");
			editor.handleInput("r");
			editor.handleInput("g");
			editor.handleInput("t");
			editor.handleInput("e");
			editor.handleInput("s");
			editor.handleInput("t");
			editor.handleInput(" ");
			editor.handleInput("t");
			editor.handleInput("w");
			editor.handleInput("o");

			assert.strictEqual(editor.getText(), "/argtest two");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			// Press Enter - should apply the exact typed value "two", not the first item
			editor.handleInput("\r");

			// The exact typed value "two" should be retained
			assert.strictEqual(editor.getText(), "/argtest two");
		});

		it("selects first prefix match on Enter when typed arg is not exact match", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);

			// Mock provider for /argtest command with argument completions
			const mockProvider: AutocompleteProvider = {
				getSuggestions: async (lines, _cursorLine, cursorCol) => {
					const text = lines[0] || "";
					const beforeCursor = text.slice(0, cursorCol);

					// Check if we're in argument completion context
					const argtestMatch = beforeCursor.match(/^\/argtest\s+(\S+)$/);
					if (argtestMatch) {
						const argumentText = argtestMatch[1]!;
						const allArguments = [
							{ value: "two", label: "two" },
							{ value: "three", label: "three" },
							{ value: "twelve", label: "twelve" },
						];
						// Return all items that start with the typed prefix
						const filtered = allArguments.filter((arg) => arg.value.startsWith(argumentText));
						if (filtered.length > 0) {
							return { items: filtered, prefix: argumentText };
						}
					}
					return null;
				},
				applyCompletion,
			};

			editor.setAutocompleteProvider(mockProvider);

			// Type "/argtest t" - filtered to [two, three, twelve], prefix "t" matches "two" first
			editor.handleInput("/");
			editor.handleInput("a");
			editor.handleInput("r");
			editor.handleInput("g");
			editor.handleInput("t");
			editor.handleInput("e");
			editor.handleInput("s");
			editor.handleInput("t");
			editor.handleInput(" ");
			editor.handleInput("t");

			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			// Press Enter - "t" prefix matches "two" (first in list), so "two" is applied
			editor.handleInput("\r");
			assert.strictEqual(editor.getText(), "/argtest two");
		});

		it("highlights unique prefix match as user types (before full exact match)", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);

			// Mock provider that returns all items unfiltered (like real extensions do)
			const mockProvider: AutocompleteProvider = {
				getSuggestions: async (lines, _cursorLine, cursorCol) => {
					const text = lines[0] || "";
					const beforeCursor = text.slice(0, cursorCol);

					const argtestMatch = beforeCursor.match(/^\/argtest\s+(\S+)$/);
					if (argtestMatch) {
						const argumentText = argtestMatch[1]!;
						// Return all items - provider does not filter
						const allArguments = [
							{ value: "one", label: "one" },
							{ value: "two", label: "two" },
							{ value: "three", label: "three" },
						];
						return { items: allArguments, prefix: argumentText };
					}
					return null;
				},
				applyCompletion,
			};

			editor.setAutocompleteProvider(mockProvider);

			// Type "/argtest tw" - "tw" is a prefix of only "two"
			editor.handleInput("/");
			editor.handleInput("a");
			editor.handleInput("r");
			editor.handleInput("g");
			editor.handleInput("t");
			editor.handleInput("e");
			editor.handleInput("s");
			editor.handleInput("t");
			editor.handleInput(" ");
			editor.handleInput("t");
			editor.handleInput("w");

			assert.strictEqual(editor.getText(), "/argtest tw");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			// Press Enter - "tw" uniquely matches "two", so "two" should be applied
			editor.handleInput("\r");
			assert.strictEqual(editor.getText(), "/argtest two");
		});

		it("selects first prefix match when multiple items match", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);

			// Mock provider that returns all items unfiltered
			const mockProvider: AutocompleteProvider = {
				getSuggestions: async (lines, _cursorLine, cursorCol) => {
					const text = lines[0] || "";
					const beforeCursor = text.slice(0, cursorCol);

					const argtestMatch = beforeCursor.match(/^\/argtest\s+(\S+)$/);
					if (argtestMatch) {
						const argumentText = argtestMatch[1]!;
						const allArguments = [
							{ value: "one", label: "one" },
							{ value: "two", label: "two" },
							{ value: "three", label: "three" },
						];
						return { items: allArguments, prefix: argumentText };
					}
					return null;
				},
				applyCompletion,
			};

			editor.setAutocompleteProvider(mockProvider);

			// Type "/argtest t" - "t" is a prefix of both "two" and "three"
			editor.handleInput("/");
			editor.handleInput("a");
			editor.handleInput("r");
			editor.handleInput("g");
			editor.handleInput("t");
			editor.handleInput("e");
			editor.handleInput("s");
			editor.handleInput("t");
			editor.handleInput(" ");
			editor.handleInput("t");

			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			// Press Enter - "t" matches "two" first, so "two" is selected
			editor.handleInput("\r");
			assert.strictEqual(editor.getText(), "/argtest two");
		});

		it("works for built-in-style command argument completion path (model-like)", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);

			// Mock provider for /model command with model completions
			const mockProvider: AutocompleteProvider = {
				getSuggestions: async (lines, _cursorLine, cursorCol) => {
					const text = lines[0] || "";
					const beforeCursor = text.slice(0, cursorCol);

					// Check if we're in /model argument completion context
					// Use [^ ]+ to match any non-space characters (including hyphens)
					const modelMatch = beforeCursor.match(/^\/model\s+(\S+)$/);
					if (modelMatch) {
						const modelText = modelMatch[1]!;
						const allModels = [
							{ value: "gpt-4o", label: "gpt-4o" },
							{ value: "gpt-4o-mini", label: "gpt-4o-mini" },
							{ value: "claude-sonnet", label: "claude-sonnet" },
						];
						// Return all models that start with the typed prefix
						const filtered = allModels.filter((m) => m.value.startsWith(modelText));
						if (filtered.length > 0) {
							return { items: filtered, prefix: modelText };
						}
					}
					return null;
				},
				applyCompletion,
			};

			editor.setAutocompleteProvider(mockProvider);

			// Type "/model gpt-4o-mini" - exact match for second item in list
			editor.handleInput("/");
			editor.handleInput("m");
			editor.handleInput("o");
			editor.handleInput("d");
			editor.handleInput("e");
			editor.handleInput("l");
			editor.handleInput(" ");
			editor.handleInput("g");
			editor.handleInput("p");
			editor.handleInput("t");
			editor.handleInput("-");
			editor.handleInput("4");
			editor.handleInput("o");
			editor.handleInput("-");
			editor.handleInput("m");
			editor.handleInput("i");
			editor.handleInput("n");
			editor.handleInput("i");

			assert.strictEqual(editor.getText(), "/model gpt-4o-mini");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			// Press Enter - should retain exact typed value, not apply first highlighted item
			editor.handleInput("\r");

			// The exact typed value should be retained
			assert.strictEqual(editor.getText(), "/model gpt-4o-mini");
		});

		it("awaits async slash command argument completions", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			const provider = new CombinedAutocompleteProvider(
				[
					{
						name: "load-skills",
						description: "Load skills",
						getArgumentCompletions: async (prefix) =>
							prefix.startsWith("s") ? [{ value: "skill-a", label: "skill-a" }] : null,
					},
				],
				process.cwd(),
			);
			editor.setAutocompleteProvider(provider);
			editor.setText("/load-skills ");

			editor.handleInput("s");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			editor.handleInput("\t");
			assert.strictEqual(editor.getText(), "/load-skills skill-a");
			assert.strictEqual(editor.isShowingAutocomplete(), false);
		});

		it("ignores invalid slash command argument completion results", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			const provider = new CombinedAutocompleteProvider(
				[
					{
						name: "load-skills",
						description: "Load skills",
						getArgumentCompletions: (() => "not-an-array") as unknown as (
							argumentPrefix: string,
						) => Promise<{ value: string; label: string }[] | null>,
					},
				],
				process.cwd(),
			);
			editor.setAutocompleteProvider(provider);
			editor.setText("/load-skills ");

			editor.handleInput("s");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), false);
			assert.strictEqual(editor.getText(), "/load-skills s");
		});

		it("drops control bytes from an applied completion and keeps the cursor after it (U09A-009)", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			// A file name may hold any byte but "/" and NUL: here an OSC title sequence.
			editor.setAutocompleteProvider({
				getSuggestions: async () => ({
					items: [{ value: "ev\x1b]0;t\x07il.txt", label: "evil.txt" }],
					prefix: "ev",
				}),
				applyCompletion,
			});
			editor.setText("see ev");

			editor.handleInput("\t"); // a single forced suggestion is applied at once
			await flushAutocomplete();

			assert.strictEqual(editor.getText(), "see ev]0;til.txt");
			assert.deepStrictEqual(editor.getCursor(), { line: 0, col: "see ev]0;til.txt".length });
		});

		it("does not show argument completions when command has no argument completer", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			const provider = new CombinedAutocompleteProvider(
				[
					{ name: "help", description: "Show help" },
					{
						name: "model",
						description: "Switch model",
						getArgumentCompletions: () => [{ value: "claude-opus", label: "claude-opus" }],
					},
				],
				process.cwd(),
			);
			editor.setAutocompleteProvider(provider);

			editor.handleInput("/");
			editor.handleInput("h");
			editor.handleInput("e");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			editor.handleInput("\t");
			assert.strictEqual(editor.getText(), "/help ");
			assert.strictEqual(editor.isShowingAutocomplete(), false);
		});

		it("neutralizes control sequences in rendered autocomplete items and passes the original item to applyCompletion", async () => {
			const editor = new Editor(createTestTUI(), defaultEditorTheme);
			const first: AutocompleteItem = {
				value: "x\x1b]2;PWNED\x07",
				label: "x\x1b]2;PWNED\x07",
				description: "d\x1b[2J",
			};
			const second: AutocompleteItem = { value: "y\x1b]2;PWNED\x07", label: "" };
			const third: AutocompleteItem = { value: "z", label: "\x1b]2;PWNED\x07" };
			const controlOnlyLabel: AutocompleteItem = { value: "w\x1b]2;PWNED\x07", label: "\x1b" };
			const c1Item: AutocompleteItem = { value: "c", label: "c\x9b2J" };
			const emptyLabelDir: AutocompleteItem = { value: "src/", label: "" };
			let activeItems: AutocompleteItem[] = [first, second, third, controlOnlyLabel, c1Item];
			let activePrefix = "";
			const recorded: AutocompleteItem[] = [];

			editor.setAutocompleteProvider({
				getSuggestions: async () => ({ items: activeItems, prefix: activePrefix }),
				applyCompletion: (lines, cursorLine, cursorCol, item, prefix) => {
					recorded.push(item);
					return applyCompletion(lines, cursorLine, cursorCol, item, prefix);
				},
			});

			editor.handleInput("\t");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			const rendered = editor.render(80);
			assert.ok(rendered.length >= 8);
			const plainLines: string[] = [];
			for (const line of rendered) {
				const cleanCursor = line.replaceAll(/\x1b_nycode:\/?fc\x07/g, "");
				assert.ok(
					!cleanCursor.includes("\x1b]"),
					`unexpected OSC sequence in rendered line: ${JSON.stringify(line)}`,
				);
				assert.ok(!cleanCursor.includes("\x07"), `unexpected BEL byte in rendered line: ${JSON.stringify(line)}`);
				assert.ok(
					!cleanCursor.includes("\x1b[2J"),
					`unexpected CSI erase sequence in rendered line: ${JSON.stringify(line)}`,
				);
				plainLines.push(stripTerminalSequences(cleanCursor));
			}
			const plainText = plainLines.join("\n");
			for (const expected of ["x ]2;PWNED ", "d [2J", "y ]2;PWNED ", " ]2;PWNED ", "c 2J"]) {
				assert.ok(
					plainText.includes(expected),
					`expected ${JSON.stringify(expected)} in rendered menu:\n${plainText}`,
				);
			}
			assert.ok(
				plainLines.every((line) => !line.includes("w ]2;PWNED") && !line.includes("w]2;PWNED")),
				`unexpected raw value for control-only label in rendered menu:\n${plainText}`,
			);

			editor.handleInput("\t");
			assert.strictEqual(editor.getText(), "x]2;PWNED");
			assert.strictEqual(recorded.length, 1);
			assert.strictEqual(recorded[0], first);

			activeItems = [emptyLabelDir, { value: "dst/", label: "dst/" }];
			activePrefix = "src";
			editor.setText("src");
			editor.handleInput("\t");
			await flushAutocomplete();
			assert.strictEqual(editor.isShowingAutocomplete(), true);

			editor.handleMouse({
				type: "click",
				button: "left",
				x: 1,
				y: 3,
				screenX: 1,
				screenY: 3,
				width: 80,
				height: 24,
				shift: false,
				alt: false,
				ctrl: false,
			});
			assert.strictEqual(recorded.length, 2);
			assert.strictEqual(recorded[1], emptyLabelDir);
			assert.strictEqual(recorded[1]!.label, "");
		});
	});
});
