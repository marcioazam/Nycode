import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyNotebookEdit } from "../../../src/extensions/notebook-edit/index.ts";

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), "nycode-notebook-edit-"));
});

afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

function writeNotebook(name: string, cells: unknown[]): string {
	const file = path.join(dir, name);
	fs.writeFileSync(file, `${JSON.stringify({ cells, metadata: {}, nbformat: 4, nbformat_minor: 5 }, null, 1)}\n`);
	return file;
}

const codeCell = { id: "abc", cell_type: "code", metadata: {}, source: ["x = 1"], outputs: [], execution_count: null };

describe("notebook_edit", () => {
	it("replaces a cell by id", async () => {
		const file = writeNotebook("ok.ipynb", [codeCell]);

		const result = await applyNotebookEdit({ notebook_path: file, cell_id: "abc", new_source: "x = 2" }, dir);

		expect(result.index).toBe(0);
		expect(JSON.parse(fs.readFileSync(file, "utf8")).cells[0].source).toEqual(["x = 2"]);
	});

	describe("a notebook with a null cell", () => {
		it("rejects it with a notebook-structure error when the target is looked up by id", async () => {
			const file = writeNotebook("null-id.ipynb", [null, codeCell]);

			await expect(
				applyNotebookEdit({ notebook_path: file, cell_id: "abc", new_source: "x = 2" }, dir),
			).rejects.toThrow(/Invalid Jupyter notebook structure.*cells\[0\]/);
		});

		it("rejects it with a notebook-structure error when the target is the null cell", async () => {
			const file = writeNotebook("null-number.ipynb", [null]);

			await expect(
				applyNotebookEdit({ notebook_path: file, cell_number: 0, new_source: "x = 2" }, dir),
			).rejects.toThrow(/Invalid Jupyter notebook structure.*cells\[0\]/);
		});

		it("leaves the file untouched", async () => {
			const file = writeNotebook("null-intact.ipynb", [null, codeCell]);
			const before = fs.readFileSync(file, "utf8");

			await applyNotebookEdit({ notebook_path: file, cell_number: 1, new_source: "x = 2" }, dir).catch(
				() => undefined,
			);

			expect(fs.readFileSync(file, "utf8")).toBe(before);
		});
	});

	describe("path safety", () => {
		it("refuses a notebook that is a symlink to a device path before reading it", async () => {
			const link = path.join(dir, "device.ipynb");
			fs.symlinkSync("/dev/null", link);

			await expect(applyNotebookEdit({ notebook_path: link, cell_number: 0, new_source: "x" }, dir)).rejects.toThrow(
				/Refusing to write device or process path/,
			);
		});

		it("refuses a notebook path under /proc", async () => {
			await expect(
				applyNotebookEdit({ notebook_path: "/proc/self/cwd/x.ipynb", cell_number: 0, new_source: "x" }, dir),
			).rejects.toThrow(/Refusing to write device or process path/);
		});
	});
});
