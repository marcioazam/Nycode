#!/usr/bin/env node
// The CLI of the standalone binary, the second embedded entrypoint: loaded by the launcher (cli.ts) of the process that
// runs it. Everything that shares state with the CLI is imported from here, never from the launcher.
import "./runtime-setup.ts";

export { runCli } from "../cli/run.ts";
