import { serverFS } from "typescript/fs";

/** File system of a TypeScript API that reads the real files and writes nothing; a checker adds its own `fileExists` and `readFile`. */
export const readOnlyOsFs = {
	directoryExists: serverFS.useOS,
	getAccessibleEntries: serverFS.useOS,
	realpath: serverFS.useOS,
	stat: serverFS.useOS,
	writeFile: serverFS.error,
	removeFile: serverFS.error,
};
