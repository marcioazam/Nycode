// The fixtures of the logins' store's tests (`store.test.ts`, `refresh.test.ts`): a faux credential and token, the
// things plugin's test host with the providers plugin and `more` (its store, a reload of the providers, the login and
// migration rows as the store's file holds them), and the faux OAuth providers the refresh tests gate (`cutting`,
// `gated`, and `oauthProvider` for one built by hand).

import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import type { TestContext } from "node:test";
import {
	type Credential,
	BACKGROUND_CONTEXT as context,
	defineFacet,
	LoginProviders,
	type OAuthAuth,
	type P3Principal,
	type PluginFacet,
	type Provider,
	type Reference,
} from "@nycode/p3/v1";
import { fauxProvider } from "@nycode/p3/v1/server";
import { keyOf } from "../../../../test/plugins/faux-login/contract.ts";
import { Secrets, withSecret } from "../../../secrets/contract.server.ts";
import { CatalogStore, LoginStore } from "../../contract.server.ts";
import { PROVIDERS, providersWorld } from "../hosts.ts";

type OAuthCredential = Extract<Credential, { type: "oauth" }>;

type Served = {
	readonly errors: Awaited<ReturnType<typeof providersWorld>>["errors"];
	readonly path: string;
	store(): Promise<Reference<typeof LoginStore>>;
	catalogs(): Promise<Reference<typeof CatalogStore>>;
	reload(): Promise<void>;
	migrationPending(): boolean;
	stored(thing: string): Record<string, SQLOutputValue>;
	credential(thing: string): Promise<OAuthCredential>;
	makePlaintext(thing: string, credential: Credential): Promise<void>;
};

/** A faux credential. */
export const CREDENTIAL = { type: "api_key", key: keyOf([]) };
/** An expired token. */
export const OLD: Extract<Credential, { type: "oauth" }> = { type: "oauth", access: "old", refresh: "old", expires: 0 };

/** A token valid for an hour. */
export const valid = (access: string): Extract<Credential, { type: "oauth" }> => ({
	...OLD,
	access,
	expires: Date.now() + 3_600_000,
});

/**
 * The things plugin's test host with the providers plugin and `more`; its store, a reload of the providers, and the
 * login and migration rows as the store's file holds them.
 */
export async function served(t: TestContext, more: readonly PluginFacet<P3Principal>[] = []): Promise<Served> {
	const w = await providersWorld(context, more);
	t.after(() => w.close(context));
	return {
		errors: w.errors,
		path: w.path,
		store: () => w.host.get(LoginStore, {}, context),
		catalogs: () => w.host.get(CatalogStore, {}, context),
		reload: () => w.reload(PROVIDERS, context),
		migrationPending: () => {
			const database = new DatabaseSync(w.path, { readOnly: true });
			try {
				const select = 'SELECT name FROM "providers.store:providers.migrations" WHERE name = ?';
				return database.prepare(select).get("credentials.v3") !== undefined;
			} finally {
				database.close();
			}
		},
		stored: (thing: string) => {
			const database = new DatabaseSync(w.path, { readOnly: true });
			try {
				const select = 'SELECT * FROM "providers.store:providers.logins" WHERE thing = ?';
				return database.prepare(select).get(thing)!;
			} finally {
				database.close();
			}
		},
		credential: async (thing: string) => {
			const database = new DatabaseSync(w.path, { readOnly: true });
			let token: string;
			try {
				const select = 'SELECT secret FROM "providers.store:providers.logins" WHERE thing = ?';
				token = String(database.prepare(select).get(thing)!.secret);
			} finally {
				database.close();
			}
			const secrets = await w.host.get(Secrets, {}, context);
			return withSecret(
				secrets,
				{ owner: thing, token },
				(value) => JSON.parse(new TextDecoder().decode(value)) as Extract<Credential, { type: "oauth" }>,
				context,
			);
		},
		makePlaintext: async (thing: string, credential: Credential) => {
			const row = (() => {
				const database = new DatabaseSync(w.path, { readOnly: true });
				try {
					const select = 'SELECT secret FROM "providers.store:providers.logins" WHERE thing = ?';
					return database.prepare(select).get(thing)!;
				} finally {
					database.close();
				}
			})();
			await (await w.host.get(Secrets, {}, context)).remove({ owner: thing, token: String(row.secret) }, context);
			const database = new DatabaseSync(w.path);
			try {
				const update =
					'UPDATE "providers.store:providers.logins" SET credential = ?, "credential$v" = 1, secret = NULL WHERE thing = ?';
				database.prepare(update).run(JSON.stringify(credential), thing);
			} finally {
				database.close();
			}
		},
	};
}

/** A provider (`id`) with the OAuth `oauth` (its sign-in refused: the tests store credentials themselves). */
export function oauthProvider(
	id: string,
	oauth: Omit<OAuthAuth, "name" | "login">,
	filterModels?: Provider["filterModels"],
): PluginFacet<P3Principal> {
	const base = fauxProvider({ provider: id, api: id, models: [{ id: "m" }] }).provider;
	const login = async (): Promise<never> => {
		throw new Error("no sign-in");
	};
	const auth = { oauth: { name: id, login, ...oauth } };
	const provider = { ...base, auth, ...(filterModels === undefined ? {} : { filterModels }) };
	return { name: id, facet: defineFacet((_host, self) => self.contribute(LoginProviders, [provider])) };
}

/**
 * A provider (`cutting`) whose accounts have only the models not named `drop-…`, whose refresh waits for `release`
 * after it began (`entered`) and rotates the token.
 */
export function cutting() {
	const entered = Promise.withResolvers<void>();
	const release = Promise.withResolvers<void>();
	const plugin = oauthProvider(
		"cutting",
		{
			refresh: async (credential) => {
				entered.resolve();
				await release.promise;
				return { ...credential, access: "rotated", refresh: "rotated", expires: Date.now() + 3_600_000 };
			},
			toAuth: async (credential) => ({ apiKey: credential.access }),
		},
		(models) => models.filter(({ id }) => !id.startsWith("drop-")),
	);
	return { entered, release, plugin };
}

/**
 * A provider (`gated`) whose refresh waits for `release` after it began (`entered`) and rotates the token (or, with
 * `refuses`, is refused); a second refresh of the same token is refused, as a provider rotating refresh tokens does.
 */
export function gated(refuses = false) {
	const entered = Promise.withResolvers<void>();
	const release = Promise.withResolvers<void>();
	let refreshes = 0;
	const plugin = oauthProvider("gated", {
		refresh: async (credential) => {
			if (++refreshes > 1) throw new Error("already rotated");
			entered.resolve();
			await release.promise;
			if (refuses) throw new Error("invalid_grant");
			return { ...credential, access: "rotated", refresh: "rotated", expires: Date.now() + 3_600_000 };
		},
		toAuth: async (credential) => ({ apiKey: credential.access }),
	});
	return { entered, release, plugin };
}
