# 20 — `@remnic/plugin-pi` (`20-remnic-plugin-pi`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `@remnic/plugin-pi@9.69.56`
- **Repositório / commit:** `joshuaswarren/remnic@7acf957d1b`
- **Categoria / score de triagem:** `memoria` (score `56.26`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `3508f009db22c8619560b150dea3843541fe3e4331acf8aa28fe8911138fb6c9`
- **Reconciliação de arquivos:** `11/11` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `3` arquivos de código (`2.634` LOC), `1` doc (`package/README.md`, 180 LOC), `7` pulados.
- **Prova de leitura:** Lidos 100% dos arquivos do pacote (`package/package.json`, `package/README.md`, `package/dist/index.js` [1.443 LOC], `package/dist/publisher.js` [917 LOC], `package/dist/chunk-C6JW4C3O.js` [274 LOC]).

## 2. Função, Arquitetura e Superfície Pi

Plugin cliente que conecta sessões do Pi a um daemon HTTP externo **Remnic** rodando em `http://127.0.0.1:4318`: publica eventos de turno/mensagem para o daemon, injeta memória recuperada em `before_agent_start`, registra dinamicamente ferramentas MCP `remnic_*` descobertas no daemon e substitui o handler de compactação (`session_before_compact`) por um dump bruto truncado de conversa.

- **Manifesto `pi`:** `{"extensions": ["./dist/index.js"]}`.
- **Ferramentas registradas:** `1` loop `registerTool` que registra dinamicamente as ferramentas `remnic_*` expostas pelo endpoint MCP do daemon.
- **Comandos slash (6):** família `/remnic-*` (status, busca, controle de sincronização e publicação).
- **Hooks registrados (6):** `session_start`, `before_agent_start`, `message_end`, `turn_end`, `session_before_compact`, `session_shutdown`.
- **Dependências runtime npm (1):** `@remnic/core`.

## 3. Trechos Técnicos Relevantes

- **Dependência de daemon HTTP externo (`package/dist/index.js`):** todo o armazenamento e busca dependem de um serviço externo escutando em `http://127.0.0.1:4318`; sem o daemon Remnic em execução, o plugin degrada ou falha.
- **Substituição regressiva da compactação (`package/dist/index.js:1135-1156`):** no hook `session_before_compact`, descarta o resumo estruturado por LLM do Pi e entrega em seu lugar um dump truncado bruto de 24.000 caracteres do transcript, perdendo síntese semântica e objetivos abertos.
- **Spawn de `bun` fora do entrypoint declarado (`package/dist/publisher.js:62,144,547,679`):** executa `spawnSync("bun", ...)` em `dist/publisher.js` para publicação/worker auxiliar — não detectado pelo `grego.py` porque `package.json` declara apenas `./dist/index.js` em `pi.extensions`.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `0H / 2M / 0L` (`pi-extension-code` em `package/dist/index.js:1`, `pi-package-manifest`).
- **Achados da auditoria manual:**
  - **MÉDIO — `spawnSync("bun", ...)` fora da superfície escaneada:** `package/dist/publisher.js:62,144,547,679` escapou do `grego.py` por estar em módulo secundário não listado em `pi.extensions`.
  - **MÉDIO — Daemon HTTP localhost não autenticado (`127.0.0.1:4318`):** expõe superfície IPC adicional e envia todo o transcript de sessão para processo externo.
- **Classificação de segurança:** `OK COM RESTRIÇÕES` (dependência de daemon externo + `spawnSync` em publisher; desnecessário para o nycode).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `41` tokens (`o200k_base`) estaticamente no código, mas o custo real em runtime cresce dinamicamente conforme o daemon injeta memória em `before_agent_start` e registra ferramentas `remnic_*` via MCP — além de até 24K chars (~6.000 tokens) injetados na compactação bruta (`dist/index.js:1135-1156`).
- **Latência:** round-trips HTTP ao daemon em `before_agent_start`, `message_end` e `turn_end`.
- **Manutenção:** depende de `@remnic/core` e de um daemon externo em evolução rápida (`9.69.56`).

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade:** sem bloqueio jurídico, mas arquiteturalmente inferior e redundante frente à memória nativa do nycode.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `@remnic/plugin-pi` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Memória persistente e busca | Requer daemon HTTP externo (`127.0.0.1:4318`) + `@remnic/core` | Embutida e local em `packages/coding-agent/src/extensions/memory/index.ts:1-768` + SQLite FTS5 dual (`porter`+`trigram`) com `0o600` em `PR #464 (packages/coding-agent/src/extensions/memory/fts-index.ts:1-627)` e scanner anti-injeção em `PR #464 (packages/coding-agent/src/extensions/memory/content-scanner.ts:1-294)` |
| Compactação de sessão | Substitui compactação LLM por dump bruto truncado de 24K chars (`dist/index.js:1135-1156`) | Compactação estruturada em `packages/coding-agent/src/core/compaction/compaction.ts:1-1104` + folding seletivo em camadas (Tier-1 + archive) em `PR #464 (packages/coding-agent/src/core/compaction/layered-fold.ts:1-363)` |
| Dependências operacionais | Daemon externo + `bun` via `spawnSync` | Zero daemon externo, `node:sqlite` lazy-loaded |

## 8. Veredito, Ação e Classe

- **Veredito:** `REJEITAR` — conector de daemon HTTP externo que ainda degrada a compactação da sessão ao trocar resumo LLM por dump bruto truncado de 24K chars; o nycode (especialmente com PR #464) já entrega memória local SQLite/FTS5, standing notes e compactação em camadas sem daemon externo.
- **Ação:** `REJEITAR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
