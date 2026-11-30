# 12 — `pi-web-search` (`12-pi-web-search`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `pi-web-search@1.7.0`
- **Repositório / commit:** `ttttmr/pi-web-search@9442b123c9`
- **Categoria / score de triagem:** `web` (score `59.61`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `f8abb81deb35ddc37fa6a0343737fe80b105f765f6f2ed1775bb9fd4ddfeb88d`
- **Reconciliação de arquivos:** `17/17` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `15` arquivos de código (`2.212` LOC), `1` doc (`package/README.md`), `1` pulado (`package.json`).
- **Prova de leitura:** Lidos 100% dos 15 arquivos `.ts` em `package/src/` e `package/src/providers/` (`index.ts`, `config.ts`, `search.ts`, `url-context.ts`, `providers/anthropic.ts`, `providers/openai.ts`, `providers/gemini.ts`, `providers/config.ts`, `providers/codex.ts`, `providers/perplexity.ts`, `providers/openrouter.ts`, `providers/exa.ts`, `providers/tavily.ts`, `providers/brave.ts`, `providers/types.ts`), além de `package/package.json` e `package/README.md`.

## 2. Função, Arquitetura e Superfície Pi

Extensão que expõe busca web e leitura de URL reutilizando credenciais OAuth/API do provedor de LLM ativo no Pi para invocar ferramentas nativas de search grounding (Anthropic, OpenAI/Codex, Gemini/CloudCode, Perplexity, OpenRouter, Exa, Tavily, Brave).

- **Manifesto `pi`:** `{"extensions": ["./src/index.ts"]}`.
- **Ferramentas registradas (2):** `web_search` e `url_context`.
- **Comandos slash:** `0`.
- **Hooks registrados (3):** `session_start`, `session_tree`, `model_select`.
- **Dependências runtime npm:** `[]`.

## 3. Trechos Técnicos Relevantes

- **Spoofing de cliente Claude Code (`package/src/providers/anthropic.ts:48-67,83`):** quando detecta token OAuth da Anthropic (prefixo `[REDACTED]`), injeta cabeçalhos `user-agent: claude-cli/2.1.251`, `anthropic-beta: claude-code-20250219,oauth-2025-04-20` e um `CLAUDE_CODE_SYSTEM_PROMPT` forjado para se passar pelo binário oficial do Claude Code.
- **Endpoint interno não documentado do Google Cloud Code (`package/src/providers/config.ts:56-71`):** direciona requisições para `https://daily-cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse`, falsificando `User-Agent: antigravity/hub/2.8.0` e `Client-Metadata` com `ideType: "ANTIGRAVITY"`.
- **Spoofing de cliente Codex (`package/src/providers/openai.ts:136`):** envia `originator: codex_cli_rs` contra `chatgpt.com/backend-api/codex/responses`.
- **Extração de URL acoplada a provedor:** `url_context` delega leitura da página a grounding de LLM em vez de fetch HTTP direto com proteção SSRF local.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `0H / 2M / 0L` (`pi-package-manifest`, `pi-extension-code`).
- **Achados críticos da auditoria manual:**
  - **CRÍTICO — Falsificação de identidade de cliente e uso de endpoints internos não documentados:** viola explicitamente diretrizes de segurança e Termos de Serviço de Anthropic, Google e OpenAI (`anthropic.ts:48-67,83`, `config.ts:56-71`, `openai.ts:136`).
  - **MÉDIO — Ausência de fail-closed offline e pinning DNS/SSRF:** realiza `fetch` direto sem guardas `NYCODE_OFFLINE` nem proteção contra DNS rebinding para leitura de URLs.
- **Classificação de segurança:** `BLOQUEAR` (evasão/spoofing de cliente em três provedores).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `132` tokens (`o200k_base`) para os schemas de `web_search` e `url_context`, porém cada invocação consome tokens extras de um segundo turno de LLM no provedor (grounding/search), multiplicando custo real.
- **Latência:** alta (invocação completa de modelo remoto apenas para executar busca ou resumir URL).
- **Manutenção:** extremamente frágil — depende de cabeçalhos internos, versões spoofadas (`claude-cli/2.1.251`, `antigravity/hub/2.8.0`) e endpoints `v1internal` que quebram sem aviso.

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Risco jurídico/contratual:** alto risco de violação de ToS e bloqueio de contas de provedores por falsificação deliberada de User-Agent, beta headers e metadados de IDE oficial.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-web-search` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Busca web multi-provedor | Grounding via spoofing de `claude-cli`, `antigravity`, `codex_cli_rs` | `packages/coding-agent/src/extensions/web/index.ts:1-539` (DuckDuckGo sem chave) + `PR #464 (packages/coding-agent/src/extensions/web/search-providers.ts:1-513)` (`brave`, `tavily`, `exa`, `searxng`, `duckduckgo`) |
| Leitura / extração de URL | `url_context` via endpoint interno de LLM | `web_fetch` com conversão HTML-to-Markdown e cap de 30K chars (`packages/coding-agent/src/extensions/web/index.ts:24-35`) + `PR #464 (packages/coding-agent/src/extensions/web/extract.ts:1-456)` e `PR #464 (packages/coding-agent/src/extensions/web/pdf.ts)` |
| Cache e modo offline | Sem cache persistente; sem gate offline | `PR #464 (packages/coding-agent/src/extensions/web/cache-store.ts:1-382)` + fail-closed `NYCODE_OFFLINE=1` + transporte DNS-pinned (`_shared/web/web-transport.ts`) |
| Conformidade ToS | Viola ToS de 3 provedores | 100% APIs públicas documentadas e HTTP padrão |

## 8. Veredito, Ação e Classe

- **Veredito:** `REJEITAR` — já coberto de forma superior e limpa no nycode (`origin/main` + PR #464), enquanto o pacote depende de spoofing de identidade de cliente e endpoints internos não documentados.
- **Ação:** `REJEITAR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
