# 13 — `confluence-cli` (`13-confluence-cli`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `confluence-cli@2.31.3`
- **Repositório / commit:** `pchuri/confluence-cli@b748cd59ba`
- **Categoria / score de triagem:** `memoria` (score `59.32`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `7c21ecb065b8685b5146a17365fa7b8060fd02740b029051ae8f4d622ec0cc65`
- **Reconciliação de arquivos:** `46/46` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `38` arquivos de código (`14.779` LOC), `3` docs, `5` pulados.
- **Prova de leitura:** Lida 100% da camada Pi (`package/.pi/extensions/confluence-cli.ts` e todos os 6 arquivos em `package/lib/pi/`), módulos de segurança/credenciais/telemetria (`package/lib/keychain.js`, `package/lib/netrc.js`, `package/lib/request-gate.js`, `package/lib/analytics.js`, `package/bin/commands/api.js`), habilidade `confluence` (`package/plugins/confluence/skills/confluence/SKILL.md`), `package/package.json`, além de varredura completa de sinks nos 38 arquivos JS/TS.

## 2. Função, Arquitetura e Superfície Pi

CLI standalone para Atlassian Confluence (Cloud e Server/DC) que empacota uma extensão Pi como ponte de subprocesso (`bin/index.js`), expondo leitura de páginas/espaços/CQL e escrita protegida por aprovação explícita.

- **Manifesto `pi`:** `{"skills": ["./plugins/confluence/skills"], "extensions": ["./.pi/extensions/confluence-cli.ts"]}`.
- **Ferramentas registradas:** `3` loops `registerTool` que registram `13` ferramentas de leitura por padrão e até `16` ferramentas de escrita opt-in (total de até `29` ferramentas `confluence_*`).
- **Comandos slash:** `0`.
- **Hooks observados (4 eventos de stream Node, 0 hooks de ciclo de vida do Pi):** `close`, `data`, `error`, `finish`.
- **Dependências runtime npm (10):** `axios`, `chalk`, `commander`, `entities`, `form-data`, `html-to-text`, `htmlparser2`, `inquirer`, `js-yaml`, `markdown-it`.

## 3. Trechos Técnicos Relevantes

- **Ponte de subprocesso higienizada (`package/lib/pi/command-runner.js:254`):** executa `bin/index.js` com allowlist estrita de variáveis de ambiente, redação de segredos em stdout/stderr e desligamento progressivo `SIGTERM` -> `SIGKILL`.
- **Guarda de escrita multi-camada (`package/lib/pi/`):** exige preflight antes de mutações, gera token de aprovação de uso único com TTL de 5 minutos, tira snapshot SHA-256 de arquivos locais contra TOCTOU e exige confirmação com frase exata.
- **Marcação de conteúdo não confiável:** prefixa respostas do Confluence com aviso de dados não confiáveis para mitigar prompt injection indireta.
- **Acesso a credenciais do SO (`package/lib/keychain.js:94`, `package/lib/netrc.js:100`):** invoca `/usr/bin/security` no macOS Keychain e lê `~/.netrc` como fallback de autenticação.
- **Telemetria local (`package/lib/analytics.js`):** grava contadores apenas em `stats.json` local, sem envio para rede.
- **Subprocesso `jq` (`package/bin/commands/api.js:132`):** spawna binário externo `jq` quando o usuário passa filtro JSON.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `0H / 3M / 0L` (`pi-extension-code`, `pi-package-manifest`, `credential-path` em `package/plugins/confluence/skills/confluence/SKILL.md:68` referenciando fallback no macOS Keychain).
- **Auditoria manual:** engenharia defensiva acima da média para um wrapper SaaS (allowlist de env, redação, preflight + token 5 min + anti-TOCTOU, prefixo untrusted). Ainda assim, acessa Keychain (`/usr/bin/security`), `~/.netrc`, depende de 10 pacotes npm transitivos e conecta-se exclusivamente à API externa da Atlassian.
- **Classificação de segurança:** `OK COM RESTRIÇÕES` como ferramenta externa opcional, mas fora do escopo do core do nycode.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `9.081` tokens (`o200k_base`) — custo proibitivo no contexto fixo por turno (13 a 29 ferramentas + guia da habilidade `confluence`).
- **Latência:** cold start de um processo Node filho por chamada (`bin/index.js`) + round-trip HTTPS à API do Confluence.
- **Manutenção:** 14.779 LOC e 10 dependências npm dedicadas a um único SaaS proprietário.

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade:** sem impedimento de licença, mas sem justificativa arquitetural para embutir wrapper específico de Confluence no harness.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `confluence-cli` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Integração com SaaS (Confluence) | Wrapper CLI dedicado (14,7K LOC, 10 deps, 9.081 tok) | MCP genérico (`packages/coding-agent/src/extensions/mcp/index.ts:1-1367`) + busca sob demanda (`extensions/tool-search/`) com 0 deps específicas |
| Sanitização de bridge CLI | Allowlist de env + limites em `lib/pi/command-runner.js` | `PR #464 (packages/coding-agent/src/extensions/_shared/cli-bridge/env.ts:1-78)` e `PR #464 (packages/coding-agent/src/extensions/_shared/cli-bridge/limits.ts:1-138)` |
| Defesa contra prompt injection em conteúdo externo | Prefixo estático untrusted nas respostas | `PR #464 (packages/coding-agent/src/extensions/content-guards/index.ts:1-143)` + `PR #464 (packages/coding-agent/src/core/permissions/content-safety.ts)` (0 tok em conteúdo limpo) |
| Proteção de mutações | Preflight + token 5 min específico de Confluence | Gate de permissões nativo (`packages/coding-agent/src/core/permissions/gate.ts`) + shrink guard em `PR #464 (packages/coding-agent/src/extensions/content-guards/index.ts:70-142)` |

## 8. Veredito, Ação e Classe

- **Veredito:** `REJEITAR` — wrapper de SaaS específico (Confluence) com 10 dependências npm e 9.081 tokens de schema; seus bons padrões de segurança (sanitização de subprocessos CLI e guarda de conteúdo não confiável) já estão implementados de forma genérica no nycode (PR #464).
- **Ação:** `REJEITAR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
