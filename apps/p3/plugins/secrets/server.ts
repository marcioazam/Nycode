// The Secrets server facet: the file key vault and the owner-bound encrypted store.

import { contribute, defineFacet } from "@nycode/p3/v1";
import { ServerRuntime } from "@nycode/p3/v1/server";
import { serveSecrets } from "./store.ts";
import { fileVault } from "./vault/file-vault.ts";
import { SecretVaultBackends, serveSecretVaultBackends } from "./vault/vaults.ts";

export default defineFacet((host) => {
	serveSecretVaultBackends(host);
	contribute(host, "secrets.backends", (self) => {
		const runtime = self.registry(ServerRuntime);
		self.contribute(SecretVaultBackends, [fileVault(() => runtime.value.dataDir)]);
	});
	serveSecrets(host);
});
