# Ficha 22 — pi-provider-litellm (4.9.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-provider-litellm` (`4.9.0`)
- **Slug de auditoria**: `22-pi-provider-litellm`
- **Ranking / Score (R2)**: `#22` / `55.47` (categoria `provedores-auth`)
- **Repositório / Git HEAD**: `balcsida/pi-provider-litellm` / `32c63fc1c8`
- **Integridade do tarball**: `tarball_sha256: 0e7a0fdab6b7bd5d3da16c47863083927202d5f571f4584ee68e122be35bd2a0` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `20` arquivos no tarball / `20` extraídos (`17` arquivos TypeScript em `src/*.ts`, `8.655` LOC; `1` doc `README.md`; `2` metadados `LICENSE`/`package.json`).
- **Dependências npm**: `0` (dependências de runtime vazias; apenas `peerDependencies` opcionais do Pi)
- **Lifecycle scripts**: nenhum de instalação (`package.json:34-46` tem apenas `prepublishOnly` e scripts de dev/lint/test)
- **Base auditada**: `~/source/pi-ext-ref-r2/22-pi-provider-litellm/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos `package.json`, `README.md` (1-250), `src/index.ts` (400-480, 2860-3021 + mapeamento de todos os `execFileSync`/`fetch`/hooks), `src/provider.ts` (1-250), `src/budget.ts` (1-630), `src/gcloud-token.ts` (1-160), `src/proxy-version.ts` (1-68), `src/skills.ts` (1-230), `src/models-store.ts` (1-122), `src/protocols.ts` (1-52), `src/cost.ts` (1-52), `src/backend-identity.ts` (1-148) e `src/thinking-levels.ts` (1-40). Equivalentes lidos no `nycode`: `packages/ai/src/models.ts:1101`, `packages/ai/src/providers/compat-schema.ts:360,636,702`, `packages/ai/src/utils/overflow.ts:15` e `packages/coding-agent/src/core/model-registry.ts:210-222`.

## 2. Função, Arquitetura e Superfície Pi

`pi-provider-litellm` é um provedor completo para proxies **LiteLLM self-hosted**, cobrindo descoberta dinâmica de modelos (`/model/info`, `/v1/models`, `/health`), múltiplos aliases de proxy, login SSO/OIDC PKCE/Google ADC, rastreamento de custo via header `x-litellm-response-cost`, monitoramento de orçamento multi-nível (`/key/info`, `/v2/user/info`, `/team/info`, `/organization/list`), integração opcional com LiteLLM MCP e Skills Gateway.

- **Entrypoint Pi**: `./src/index.ts` (`package.json:28-31`)
- **Provedores**: registra `litellm` e aliases via `pi.registerProvider()` (`src/index.ts:2870`), suportando `anthropic-messages`, `openai-completions`, `openai-responses`, imagens e classificadores.
- **Comandos registrados**: `/litellm-refresh` (`src/index.ts:2876`) e `/litellm-budget` (`src/budget.ts:584`).
- **Tools registradas**: `litellm_skill_list`, `litellm_skill_create`, `litellm_skill_delete` (opt-in quando Skills Gateway habilitado, `src/skills.ts:174-226`, `src/index.ts:2940-2944`).
- **Hooks registrados**: `session_start`, `session_shutdown`, `model_select`, `turn_end`, `before_provider_headers` (`x-litellm-session-id`), `before_provider_request`, `after_provider_response` (custo, budget, aviso de fallback de roteamento), `before_agent_start` (sync MCP/Skills), `message_end` (custo real, erro de budget, normalização de tags `<think>`).

## 3. Trechos Técnicos Relevantes

Execução segura de helper de API key (`src/index.ts:416-430`):

```ts
if (/\.(?:cmd|bat)$/i.test(parts[0]!))
  throw new Error("LiteLLM API key helper shell scripts are not supported; use an executable");
// ...
const output = execFileSync(command, args, {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
  timeout: 10_000,
}).trim();
```

Isolamento de placeholders e leitura estritamente global de configuração (`src/provider.ts:104-145`): `DEFAULT_LITELLM_BASE_URL = "https://litellm.example.com"` é explicitamente bloqueado por `isPlaceholderHost()`, e `settings.json` / `models.json` são lidos apenas do diretório global do usuário (nunca de um repositório clonado), impedindo sequestro de IdP ou proxy.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` HIGH, `3` MEDIUM (`pi-package-manifest`, `pi-extension-code`, `spawns-process` em `src/index.ts`), `1` LOW (`network-hosts`: `idp.example.com, litellm.example.com`).
- **Inspeção manual**:
  - `spawns-process` (`src/index.ts:1,423`): `execFileSync` sem shell, com parser próprio de argumentos que recusa `.cmd`/`.bat`, usado apenas quando o usuário configura explicitamente `!command` ou `LITELLM_PROVIDER_*_API_KEY_HELPER`.
  - `network-hosts`: `idp.example.com` e `litellm.example.com` são hosts placeholder de documentação/validação rejeitados em runtime por `isPlaceholderHost()` (`src/provider.ts:137,164`). Chamadas HTTP reais destinam-se somente ao proxy configurado pelo usuário, ao IdP OIDC explícito ou a `https://oauth2.googleapis.com/token` quando Google ADC (`LITELLM_GCLOUD_TOKEN_AUTH`) está opt-in (`src/gcloud-token.ts:118`).
  - Nenhuma telemetria oculta, nenhum `eval`/`vm`, nenhum bypass de ToS/CAPTCHA. Postura de segurança sólida.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `99` tokens estimados (ou `0` quando Skills Gateway está desativado, padrão).
- **Latência**: usa cache `models-store.json` com TTL de 4h (`src/models-store.ts:61`) para startup em ~5 ms; sem cache, faz probes HTTP no proxy (`/model/info`, `/v1/responses/resp_version_probe`).
- **Manutenção**: **muito alta** no núcleo (`8.655` LOC rastreando peculiaridades de versões específicas do servidor LiteLLM — headers `x-litellm-*`, fallback `/v2/user/info` -> `/user/info`, endpoints `/sso/cli/start`, `/claude-code/marketplace.json`, versão `LITELLM_DISCOVERY_VERSION = 16`).

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE`, `package.json:6`).
- **Viabilidade**: juridicamente livre, inclusive para uso direto por usuários finais como extensão externa.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Capacidade | `pi-provider-litellm` 4.9.0 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Proxies OpenAI/Anthropic customizados | Descoberta dinâmica específica de LiteLLM (`src/discover.ts`, 1.722 LOC) | `models.json` custom providers + compat schema (`packages/ai/src/models.ts:1101`, `packages/ai/src/providers/compat-schema.ts:360,636,702`) + `registerProvider()` (`packages/coding-agent/src/core/model-registry.ts:210-222`) | Coberto genericamente no `nycode`; LiteLLM-específico pertence a extensão externa |
| Resolução `!command` e env em `apiKey` | `resolveConfigValue` (`src/index.ts:564`) | Nativo em `packages/coding-agent/src/core/resolve-config-value.ts` | Já coberto no `nycode` |
| Detecção de overflow do LiteLLM | Roteamento por família de modelo | Nativo em `packages/ai/src/utils/overflow.ts:15` | Já coberto no `nycode` |
| Budget/SSO/Skills Gateway LiteLLM | Específico de endpoints proprietários do servidor LiteLLM (`src/budget.ts`, `src/skills.ts`) | Fora de escopo do núcleo (multi-provedor agnóstico) | Inadequado para embutir no core |

## 8. Veredito, Ação e Classe

- **Veredito**: `REJEITAR` (não absorver no core; manter como extensão externa opcional para quem opera proxy LiteLLM self-hosted).
- **Ação**: Nenhuma alteração no `nycode`. Embora o pacote tenha excelente qualidade de engenharia e segurança limpa, seus `8.655` LOC são acoplados a contratos mutáveis de um único proxy de terceiros (LiteLLM), enquanto o `nycode` já oferece `models.json`, `registerProvider()` e `resolve-config-value.ts` para gateways customizados.
- **Classe**: `C` (`0` achados acionáveis para o core).
