// Child process of install/npm-install.e2e.test.ts. Packs the built workspace packages into <out>/art and installs
// @nycode/coding-agent from those tarballs into <out>/consumer, offline, with the versions of the published install lock
// (packages/coding-agent/install-lock), then runs the repository's own package smoke tests on the result.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { produceArtifactSet } from "../../../../../scripts/package-artifacts/package-artifacts.mjs";
import { smokeTestCodingAgent } from "../../../../../scripts/package-install/coding-agent-smoke.mjs";
import {
	smokeTestNpmConsumer,
	wireConsumer,
} from "../../../../../scripts/package-install/local-package-install.mjs";
import { execNpmSync } from "../../../../../scripts/package-artifacts/npm-command.mjs";

const repoRoot = fileURLToPath(new URL("../../../../../", import.meta.url));
const out = process.argv[2];
if (!out) throw new Error("usage: package-install.mjs <out dir>");
const name = "@nycode/coding-agent";
const consumer = join(out, "consumer");

const artifactSet = produceArtifactSet({
	build: false,
	outDir: join(out, "art"),
	repoRoot,
	source: { commit: "e2e", dirty: false },
});

mkdirSync(consumer, { recursive: true });
writeFileSync(
	join(consumer, "package.json"),
	`${JSON.stringify({ private: true, type: "module", overrides: { protobufjs: "7.6.6" } }, null, "\t")}\n`,
);
wireConsumer({ artifactSet, consumerDirectory: consumer, packageNames: [name] });

// Offline npm resolves a fresh tree to the newest cached packument, whose tarball may not be cached. The install lock
// pins exactly what the product installs; only the @nycode packages are pointed at the local tarballs.
const lock = JSON.parse(readFileSync(join(repoRoot, "packages/coding-agent/install-lock/package-lock.json"), "utf8"));
for (const pkg of artifactSet.packages) {
	const entry = lock.packages[`node_modules/${pkg.name}`];
	if (!entry) throw new Error(`${pkg.name} is missing from the install lock`);
	entry.resolved = `file:${relative(consumer, pkg.tarballPath)}`;
	entry.integrity = pkg.integrity;
}
lock.name = "e2e-consumer";
const root = lock.packages[""];
root.dependencies = { [name]: `file:${relative(consumer, artifactSet.getPackage(name).tarballPath)}` };
delete root.name;
delete root.version;
writeFileSync(join(consumer, "package-lock.json"), `${JSON.stringify(lock, null, "\t")}\n`);

execNpmSync(["install", "--offline", "--ignore-scripts", "--omit=dev", "--no-audit", "--no-fund"], {
	cwd: consumer,
	stdio: "inherit",
	timeout: 300_000,
});
smokeTestNpmConsumer({ directory: consumer, artifactSet, packageName: name });
smokeTestCodingAgent(consumer);
console.log(JSON.stringify({ kind: "installed", consumer, version: artifactSet.getPackage(name).version }));
