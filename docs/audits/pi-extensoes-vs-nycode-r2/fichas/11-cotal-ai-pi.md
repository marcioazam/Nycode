# 11 — `@cotal-ai/pi` (`11-cotal-ai-pi`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `@cotal-ai/pi@0.187.0`
- **Repositório / commit:** `Cotal-AI/Cotal@97cccf124e`
- **Categoria / score de triagem:** `subagentes-orquestracao` (score `59.68`)
- **Licença declarada:** `Apache-2.0` (`package/package.json`, `package/LICENSE`)
- **SHA-256 do tarball:** `2248227b4f028471c6302ddf30a752c1fc2dfcc16e503ca97c385cdd9802a274`
- **Reconciliação de arquivos:** `55/55` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `6` arquivos de código (`517` LOC formatadas em bundles minificados), `1` doc (`package/README.md`, 102 LOC), `48` arquivos pulados (`.d.ts`, `.d.ts.map`, `LICENSE`, `package.json` e `2` binários gzipados `dist/docs-index.bin` e `dist/docs-bundle.bin`).
- **Prova de leitura:** Inspecionados `package/package.json`, `package/README.md`, `package/LICENSE`, todos os `.d.ts`, `package/dist/spawn-discovery.js`, `package/dist/spawn-entry.js`, `package/dist/trust-entry.js`, `package/dist/trust.js`, cabeçalhos descomprimidos de `dist/docs-index.bin` (738 KB comprimido / 3,1 MB bruto) e `dist/docs-bundle.bin` (1,52 MB comprimido / 4,6 MB bruto), além de auditoria de símbolos, hooks, ferramentas e sinks em `package/dist/index.js` (1,21 MB) e `package/dist/standalone.js` (2,47 MB).

## 2. Função, Arquitetura e Superfície Pi

Conector do Pi para a plataforma/mesh distribuída **Cotal** (broker NATS/WebSocket + sessão remota + fila de tarefas/mensagens entre agentes em rede).

- **Manifesto `pi`:** vazio (`"pi": {}` em `package/package.json`); o carregamento depende de invocação explícita do entrypoint `dist/index.js` ou `dist/standalone.js`, além de helpers auxiliares (`dist/spawn-entry.js`, `dist/spawn-discovery.js`, `dist/trust-entry.js`).
- **Ferramentas registradas:** `2` chamadas `registerTool` em loop que registram até `25` ferramentas `cotal_*` (mensageria, tarefas, peers, arquivos, docs, feedback).
- **Comandos slash:** `0`.
- **Hooks observados (29 eventos agregados nos bundles):** `session_start`, `session_shutdown`, `session_before_compact`, `agent_start`, `agent_end`, `turn_end`, `message_start`, `message_update`, `message_end`, `tool_call`, `tool_execution_start`, `tool_execution_update`, `tool_execution_end`, `context`, `after_provider_response`, `project_trust`, além de eventos internos de transporte/socket (`connect`, `connection`, `data`, `incoming`, `timeout`, `transport`, `wake`, `warning`, `close`, `end`, `error`).
- **Dependências runtime npm:** `[]` (todas as bibliotecas — incluindo cliente NATS, `ajv` e `@cotal-ai/core` no modo standalone — vêm empacotadas em bundles minificados via `esbuild`).

## 3. Trechos Técnicos Relevantes

- **Monkey-patch no loader de módulos do Node/jiti (`package/dist/spawn-discovery.js:76-90`):** registra `module.registerHooks` para interceptar resolução de `@earendil-works/pi-coding-agent` em processos filhos spawnados.
- **Execução de processos e geração dinâmica de código em bundle minificado (`package/dist/index.js:65,102,129`):** embute `ajv` com compilação de validadores via `new Function` (`dist/index.js:65`) e invoca `execFileSync`/`execFile`/`spawn` (`dist/index.js:102,129`) para descoberta/spawn de sessões e comandos locais.
- **Telemetria/feedback para SaaS externo (`package/dist/index.js:68`):** ferramenta `cotal_feedback` envia payloads diretamente para `https://cotal.ai/v1/feedback` e `https://broker.cotal.ai/v1/feedback`.
- **Artefatos binários opacos (`package/dist/docs-index.bin`, `package/dist/docs-bundle.bin`):** dois arquivos gzipados de documentação da plataforma Cotal distribuídos no tarball (2,26 MB comprimidos / 7,7 MB descomprimidos).

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `0H / 0M / 0L` — **ponto cego do scanner**, pois `package/package.json` omite a chave `"pi"` (`"pi": {}`) e o scanner só inspeciona extensões declaradas no manifesto Pi.
- **Achados da auditoria manual:**
  - **ALTO — Bundles minificados opacos + blobs binários:** `dist/index.js` (1,21 MB) e `dist/standalone.js` (2,47 MB) dificultam revisão de segurança e escondem toda a cadeia de dependências empacotadas; inclui `ajv` (`new Function`) em `dist/index.js:65`.
  - **ALTO — Superfície de rede e broker externo:** conecta-se a broker NATS/WebSocket e envia dados para `cotal.ai` e `broker.cotal.ai` (`dist/index.js:68`), incompatível com o perfil offline-first/local do nycode.
  - **MÉDIO — Interceptação de loader e spawn de processos:** `node:module.registerHooks` em `dist/spawn-discovery.js:76-90` e chamadas `child_process` em `dist/index.js:102,129`.
- **Classificação de segurança:** `BLOQUEAR` para adoção direta ou replicação de arquitetura.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `3.814` tokens (`o200k_base`) por turno pelos schemas das ~25 ferramentas `cotal_*`.
- **Latência:** I/O de rede contra broker externo, handshake de transporte e carga de bundles de 1,2–2,5 MB + índices gzipados.
- **Manutenção:** acoplamento total a protocolo proprietário da plataforma Cotal (`0.187.0`, alta rotatividade de API).

## 6. Licença e Viabilidade Jurídica

- **Licença:** `Apache-2.0` (OSI-aprovada, compatível em tese para referência conceitual).
- **Viabilidade prática:** inviável adotar por acoplamento SaaS, opacidade dos bundles e violação dos requisitos de arquitetura local-first.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `@cotal-ai/pi` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Orquestração multiagente | Broker NATS/WS externo + 25 tools `cotal_*` (`3.814` tok/turno) | `packages/coding-agent/src/extensions/subagent/index.ts:1-675`, `team/`, `fleet/`, `core/worktree.ts:1-87` (local, sem SaaS) |
| Entrega durável e outbox | Mensageria via broker Cotal | `PR #464 (packages/coding-agent/src/extensions/subagent/fleet/outbox/outbox.ts:1-263)` e `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/structured-output.ts:1-398)` |
| Integração externa | Conector proprietário minificado | MCP nativo (`packages/coding-agent/src/extensions/mcp/index.ts:1-1367`) + busca sob demanda (`extensions/tool-search/`) |
| Auditabilidade | 3,68 MB de bundles minificados + 2 `.bin` gzip | Código-fonte TypeScript legível em `packages/coding-agent/src/` |

## 8. Veredito, Ação e Classe

- **Veredito:** `REJEITAR` — conector proprietário de plataforma SaaS/mesh com bundles minificados opacos, 3.814 tokens/turno de overhead e ponto cego no `grego.py`; o nycode já resolve orquestração multiagente localmente de forma superior e auditável.
- **Ação:** `REJEITAR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
