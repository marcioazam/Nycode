# Providers

Most hosted providers support one or both of these authentication methods:

- Sign in through a browser or device flow backed by OAuth.
- Provide an API key.

Use `/login [provider]` to see the methods supported by a provider. Amazon Bedrock and Google Vertex AI can also use ambient cloud credentials.

To use a plan you already pay for, see [Subscriptions](subscriptions.md).

## Authenticate interactively

Run `/login` and select a provider. Nycode guides you through its OAuth or API-key flow and saves the resulting credential in [`auth.json`](configuration.md#agent-directory).

On a remote or headless machine, an OAuth callback may not reach the local process. When prompted, paste the final redirect URL or authorization code back into Nycode.

Run `/logout` and select a provider to remove its stored credential. This does not unset environment variables, remove authentication from `models.json`, or revoke the credential at the provider.

`auth.json` can contain API keys and OAuth tokens. Keep it private and do not commit it.

## Use an API key from the environment

Environment variables are useful in CI and anywhere Nycode should not store the key. Set the variable before starting Nycode:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
nycode
```

This table covers providers with a single primary API-key variable. Providers that need additional configuration or support ambient credentials are covered under [Provider Specific Config](#provider-specific-config).

| Provider | Environment variable |
|---|---|
| Anthropic | `ANTHROPIC_API_KEY` |
| Ant Ling | `ANT_LING_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| DeepSeek | `DEEPSEEK_API_KEY` |
| NVIDIA NIM | `NVIDIA_API_KEY` |
| Google Gemini | `GEMINI_API_KEY` |
| GitHub Copilot | `COPILOT_GITHUB_TOKEN` |
| Mistral | `MISTRAL_API_KEY` |
| Groq | `GROQ_API_KEY` |
| Cerebras | `CEREBRAS_API_KEY` |
| xAI | `XAI_API_KEY` |
| OpenRouter | `OPENROUTER_API_KEY` |
| Vercel AI Gateway | `AI_GATEWAY_API_KEY` |
| ZAI Coding Plan (Global) | `ZAI_API_KEY` |
| ZAI Coding Plan (China) | `ZAI_CODING_CN_API_KEY` |
| OpenCode Zen and Go | `OPENCODE_API_KEY` |
| Radius | `RADIUS_API_KEY` |
| TypeSafe ([decision models](models.md#use-decision-models)) | `TYPESAFE_API_KEY` |
| Hugging Face | `HF_TOKEN` |
| Fireworks | `FIREWORKS_API_KEY` |
| Together AI | `TOGETHER_API_KEY` |
| Baseten | `BASETEN_API_KEY` |
| Kimi For Coding | `KIMI_API_KEY` |
| Meta | `META_API_KEY` |
| MiniMax | `MINIMAX_API_KEY` |
| MiniMax (China) | `MINIMAX_CN_API_KEY` |
| Moonshot AI (Global and China) | `MOONSHOT_API_KEY` |
| Qwen Token Plan Team | `QWEN_TOKEN_PLAN_TEAM_API_KEY` |
| Qwen Token Plan Team (China) | `QWEN_TOKEN_PLAN_TEAM_CN_API_KEY` |
| Qwen Token Plan Individual | `QWEN_TOKEN_PLAN_INDIVIDUAL_API_KEY` |
| Qwen Token Plan Individual (China) | `QWEN_TOKEN_PLAN_INDIVIDUAL_CN_API_KEY` |
| Xiaomi MiMo | `XIAOMI_API_KEY` |
| Xiaomi MiMo Token Plan (China) | `XIAOMI_TOKEN_PLAN_CN_API_KEY` |
| Xiaomi MiMo Token Plan (Amsterdam) | `XIAOMI_TOKEN_PLAN_AMS_API_KEY` |
| Xiaomi MiMo Token Plan (Singapore) | `XIAOMI_TOKEN_PLAN_SGP_API_KEY` |

Anthropic also recognizes `ANTHROPIC_OAUTH_TOKEN` as an API credential and `ANTHROPIC_AUTH_TOKEN` as bearer authentication.

With no key or token set, Anthropic uses workload identity federation when `ANTHROPIC_FEDERATION_RULE_ID`, `ANTHROPIC_ORGANIZATION_ID` and `ANTHROPIC_IDENTITY_TOKEN_FILE` are set: the Anthropic SDK exchanges the identity token for a short-lived access token and refreshes it itself (re-reading the identity token file, so keep that file fresh for long sessions). `ANTHROPIC_SERVICE_ACCOUNT_ID` and `ANTHROPIC_WORKSPACE_ID` are passed through when set.

## Load an API key from a command

To use a secret manager without writing the resolved key to disk, set a provider's `key` in `auth.json` to a command prefixed with `!`:

```json
{
  "anthropic": {
    "type": "api_key",
    "key": "!security find-generic-password -ws 'anthropic'"
  }
}
```

Nycode runs the command when the key is first needed and caches its standard output for the process lifetime. Empty output, a timeout, or a nonzero exit leaves the key unresolved: `/login` shows the provider as `stored key did not resolve`. To retry, for example after signing in to the secret manager, enter the same `!command` again in `/login`, or restart Nycode.

## Multiple accounts and pools

Any Core provider that supports `/login` can hold extra accounts with separate credentials in [`auth.json`](configuration.md#agent-directory):

1. Run `/accounts add <provider> [label]` (for example `/accounts add anthropic personal`). This creates the lowest free `<provider><n>` ID (`anthropic2`, `anthropic3`, …) and registers it.
2. Run `/login anthropic2`. Sign in with the **other** account using a private/incognito browser window, a separate browser profile, or the paste-code method so the browser does not reuse your primary session.
3. Select models under the new provider ID, such as `anthropic2/<model>` (`/model anthropic2/<model>`). Each extra account uses only its own `auth.json` credential and never falls back to environment variables.

Manage accounts with `/accounts` (an `<account>` argument accepts either the account ID or a unique label):

```text
/accounts [list]
/accounts add <provider> [label]
/accounts rename <account> <label|->
/accounts enable <account> | /accounts disable <account>
/accounts remove <account>
/accounts pool on <provider> --aceito-tos | /accounts pool off <provider>
```

- `list` (default): show accounts, labels, login status, disabled state, active cooldowns, and enabled pools.
- `add`: create `<provider><n>` with an optional label (`a-z`, `0-9`, `.`, `_`, `-`, up to 32 characters).
- `rename`: set a label on a primary or extra account, or pass `-` to clear it.
- `disable` / `enable`: exclude an account from pools and subagents, or re-enable it. A disabled account remains usable directly via `<account>/<model>`.
- `remove`: remove an extra account. Run `/logout <account>` first if a credential is still saved; the primary `<provider>` account cannot be removed (use `disable` instead).

`devin` and `antigravity-acp` extra accounts are registered by their own extensions; `/accounts` only edits `multi-accounts.json` for them and does not register pools for them.

### Configuration file

Account definitions live in `<agentDir>/multi-accounts.json`. Top-level keys keep the v1 map (`"<provider>": ["<provider>2", ...]`) so external extensions can read them directly, plus an optional `"$meta"` object with `labels`, `disabled`, and `pools`:

```json
{
  "anthropic": ["anthropic2", "anthropic3"],
  "$meta": {
    "labels": {
      "anthropic": "work",
      "anthropic2": "personal"
    },
    "disabled": ["anthropic3"],
    "pools": ["anthropic"]
  }
}
```

### Account pools

> **Warning:** Pooling subscription accounts to get around usage limits may violate the provider's terms of service (Anthropic, Google) and get accounts banned. Pools are opt-in and require `--aceito-tos` for this reason.

Enable or disable a pool for a Core login provider:

```text
/accounts pool on <provider> --aceito-tos
/accounts pool off <provider>
```

Enabling a pool registers `<provider>-pool`, exposing models as `<provider>-pool/<model>` (for example `anthropic-pool/<model>`):

- **Order and eligibility:** tries `[<provider>, <provider>2, …]` in `multi-accounts.json` order. Only accounts with a saved login in `auth.json` (or an explicit runtime `--api-key`) are used; environment-only API keys are never used, and accounts in `$meta.disabled` are excluded.
- **Session pinning:** once an account answers a turn, the session stays pinned to that account and tries it first on subsequent turns; replayed thinking signatures are sent as native only to the account that produced them.
- **Failover:** switches to the next eligible account only before the first content event on `429`, `401`, `403`, rate-limit, quota, or credential errors (holding back intermediate error responses from the session's `onResponse` unless every attempt fails). Errors after content starts, `529` overload, and context overflow are returned without switching.
- **Cooldowns and state:** rate-limited or rejected accounts enter a cooldown taken from rate-limit headers (`anthropic-ratelimit-unified-*`, `retry-after`) or error text, defaulting to 15 minutes and capped at 6 hours (if all accounts are cooling down, the one freeing soonest is tried once). Cooldowns and session pins are stored in `<agentDir>/multi-accounts-state.json`.

## Provider Specific Config

The providers below have additional setup, need additional settings, or can use credentials supplied by their platform.

A stored API-key credential can include an `env` object. Its values take priority over the process environment for that provider:

```json
{
  "cloudflare-workers-ai": {
    "type": "api_key",
    "key": "...",
    "env": {
      "CLOUDFLARE_ACCOUNT_ID": "account-id"
    }
  }
}
```

### Radius

Radius is a service crafted for Nycode by the builders of Nycode, Earendil Works. It provides a customizable AI gateway with organization-level controls and analytics built in, and artifacts for sharing what you create with Nycode.

To get started, set `NYCODE_RADIUS_GATEWAY` to your gateway origin and run `/login radius` in Nycode. This adds Radius as a provider, and its models appear in `/model` like any other provider's.

Radius also has an MCP server, so Nycode can manage Radius for you.

Radius is currently in early alpha and evolving quickly. See [radius.earendil.com](https://radius.earendil.com) for more.

Radius authentication uses its gateway catalog and caches refreshed model metadata for later offline startup. A custom Radius gateway configured in `models.json` uses its own catalog; there is no embedded public Radius catalog or default gateway (set `NYCODE_RADIUS_GATEWAY`).

### OpenRouter

Authenticate with `/login openrouter` or `OPENROUTER_API_KEY`.

With a key, Nycode lists only the OpenRouter chat models that key may use, with the key's context size, max output, and prices. These come from OpenRouter's `/models/user` endpoint and reflect guardrails and provider restrictions set in OpenRouter. Image and decision models are not filtered.

Nycode refreshes the list in the background at startup in interactive mode, when `/model` opens, after `/login`, and on `nycode update --models`. The last list is saved and used offline and in `nycode -p` and RPC mode. After switching keys outside `/login`, the previous key's list stays until the next refresh.

Regional endpoints filter models to their region. To use one, set the base URL in [`models.json`](models.md#configure-a-compatible-endpoint):

```json
{
  "providers": {
    "openrouter": { "baseUrl": "https://us.openrouter.ai/api/v1" }
  }
}
```

If the base URL rejects the key at `/models/user` or does not have that endpoint, for example a proxy configured as the OpenRouter base URL, Nycode lists every OpenRouter model.

### Azure OpenAI

The provider ID is `azure` (formerly `azure-openai-responses`). Use it as the key in `auth.json`, `models.json`, and `settings.json`, and in model references such as `--model azure/gpt-5.4`.

The `azure` provider serves OpenAI models through the Responses API and Microsoft Foundry models through Chat Completions, such as `azure/deepseek-v4-pro`.

Set an API key plus either a base URL or resource name:

```bash
export AZURE_OPENAI_API_KEY=...
export AZURE_OPENAI_BASE_URL=https://your-resource.ai.azure.com
# Or:
export AZURE_OPENAI_RESOURCE_NAME=your-resource
```

Resource root URLs under `ai.azure.com`, `cognitiveservices.azure.com`, and `openai.azure.com` are normalized to the OpenAI API path.

Nycode sends the model ID as the deployment name. If a deployment has a different name, map it with `AZURE_OPENAI_DEPLOYMENT_NAME_MAP`:

```bash
export AZURE_OPENAI_DEPLOYMENT_NAME_MAP=gpt-5.4=my-gpt-deployment,deepseek-v4-pro=my-deepseek
```

`AZURE_OPENAI_API_VERSION` overrides the API version for OpenAI models (default `v1`).

To use a Foundry model that Nycode does not include, add it under `azure` in [`models.json`](models.md#configure-a-compatible-endpoint) with `api: "openai-completions"`. Custom models require a `baseUrl`; `AZURE_OPENAI_BASE_URL` and `AZURE_OPENAI_RESOURCE_NAME` take priority over it when set:

```json
{
  "providers": {
    "azure": {
      "baseUrl": "https://your-resource.services.ai.azure.com",
      "models": [
        { "id": "your-deployment", "api": "openai-completions" }
      ]
    }
  }
}
```

### Amazon Bedrock

Bedrock can use a bearer token or an ambient AWS credential source:

```bash
# Named profile
export AWS_PROFILE=your-profile

# IAM keys
export AWS_ACCESS_KEY_ID=AKIA...
export AWS_SECRET_ACCESS_KEY=...
# Required for temporary credentials
export AWS_SESSION_TOKEN=...

# Bedrock bearer token
export AWS_BEARER_TOKEN_BEDROCK=...

# Region, when not supplied by the profile or AWS SDK configuration
export AWS_REGION=us-west-2
# AWS_DEFAULT_REGION is also supported
```

Nycode also supports ECS task credentials and IRSA through the standard `AWS_CONTAINER_CREDENTIALS_*` and `AWS_WEB_IDENTITY_TOKEN_FILE` variables.

### Cloudflare AI Gateway

The gateway requires a token, account ID, and gateway ID:

```bash
export CLOUDFLARE_API_KEY=...
export CLOUDFLARE_ACCOUNT_ID=...
export CLOUDFLARE_GATEWAY_ID=...
```

The account and gateway IDs can come from the process environment or the credential's `env` object in `auth.json`.

`CLOUDFLARE_API_KEY` authenticates Nycode to the gateway. Upstream access can use Cloudflare unified billing, credentials stored in the gateway, or an `Authorization` header configured for the provider in `models.json`.

### Cloudflare Workers AI

Workers AI requires a token and account ID:

```bash
export CLOUDFLARE_API_KEY=...
export CLOUDFLARE_ACCOUNT_ID=...
```

The account ID can also be stored in the credential's `env` object.

### Google Vertex AI

Use a Google Cloud API key:

```bash
export GOOGLE_CLOUD_API_KEY=...
```

To use Application Default Credentials, configure a project and location:

```bash
export GOOGLE_CLOUD_PROJECT=your-project
# GCLOUD_PROJECT is also supported
export GOOGLE_CLOUD_LOCATION=us-central1
```

Then authenticate:

```bash
gcloud auth application-default login
```

To use a service-account key file instead, set `GOOGLE_APPLICATION_CREDENTIALS` along with the project and location.
