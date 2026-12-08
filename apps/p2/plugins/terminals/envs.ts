// The detached host reads the same validated SSH and sandbox configurations as coding sessions.
// The server supplies the catalog's session.env; browsers cannot choose a machine.
export { loadEnvs } from "../envs/manager/config.ts";
export { connectionRevision } from "../envs/manager/connection-revision.ts";
export { envConnection, sandboxHost, sshOptions } from "../envs/manager/remote-env.ts";
