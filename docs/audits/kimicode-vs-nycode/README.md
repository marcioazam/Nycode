# Auditoria: Kimi Code x nycode

Comparação do Kimi Code (MoonshotAI/kimi-code, MIT, TypeScript) com o nycode, para listar o que agregaria ao harness sem
piorar o custo x benefício. Só documentação: nenhum código, teste, config ou prompt do nycode é alterado por esta
auditoria.

Estado: **Fases 0 a 4 concluídas**. Inventário 100% (núcleo 2.839/2.839 `lido`), matriz de 26 áreas, 111 candidatos com
destino único, 27 achados (16 classe A, 11 classe B; o achado 16 tem itens A e B), 51 rejeitados ou duplicados e plano em
9 ondas. Os achados 01, 10 (item 1), 13 (item 1), 20 (item 1), 21 (modo lista) e 25 (cache) já estão na `main`; a
revalidação dos 27 contra a `main` de 2026-12-02 e o andamento da implementação estão em
[implementacao.md](implementacao.md). O detalhe por fase está em [STATUS.md](STATUS.md) e o prompt de continuação em
[PROMPT-GOAL.md](PROMPT-GOAL.md).

| | Repositório | Ref | SHA |
|---|---|---|---|
| Kimi Code | <https://github.com/MoonshotAI/kimi-code> | tag `@moonshot-ai/kimi-code@2.8.1` (2026-11-26) | `62402f173c5a838a1c1f8fa263b637a22486fa39` |
| Kimi Code Desktop | mesmo monorepo | tag `kimi-code-desktop@1.5.1` (2026-11-26) | mesma árvore |
| kimi-cli (histórico) | <https://github.com/MoonshotAI/kimi-cli> | tag `1.52.0` (2026-09-22), arquivado | `9ab1286b8fe4e6bcd116949a27ce5e0ac3389c82` |
| nycode | este repositório | `origin/main` | `34ac275fc` |

## Índice

Documentos desta auditoria, com o estado de cada um:

| Arquivo | Conteúdo | Estado |
|---|---|---|
| [STATUS.md](STATUS.md) | fase a fase: o que está finalizado, o que falta, evidência | **pronto** |
| [PROMPT-GOAL.md](PROMPT-GOAL.md) | prompt de continuação para fechar as Fases 1-4 | **pronto** |
| [arquitetura.md](arquitetura.md) | mapa de camadas lado a lado e o delta kimi-cli → kimi-code | **pronto** |
| [inventario.md](inventario.md) + `inventario/<grupo>.md` | cada arquivo de código → dono no nycode, status de leitura | **pronto** (2.839/2.839 núcleo + 128 `outro` `lido`, 519 `parcial`, 2.193 `fora de escopo`; `erros=0`) |
| [matriz.md](matriz.md) | matriz por área com arquivo:linha dos dois lados | **pronto** (26 áreas) |
| `comparacoes/NN-<area>.md` | trace ponta a ponta por área | **pronto** (26 arquivos) |
| `achados/NN-<tema>.md` | um por achado, com spec de execução | **pronto** (27 achados) |
| [plano-execucao.md](plano-execucao.md) | ondas, dependências, PRs propostos, gates | **pronto** (9 ondas) |
| [backlog.md](backlog.md) | tabela priorizada (A primeiro, depois B por benefício/custo) | **pronto** |
| [rejeitados.md](rejeitados.md) | cada item classe C com motivo, duplicados e correções da Fase 1 | **pronto** |
| [fontes.md](fontes.md) | buscas, URLs, método de medição, lacunas | **pronto** |

## Fase 0 — fonte (concluída)

1. **Clone raso** de `MoonshotAI/kimi-code` na última tag estável da CLI (`@moonshot-ai/kimi-code@2.8.1`; as canary
   `2.9.0-canary.*` foram ignoradas) em `~/source/kimi-code-ref`. Read-only: nada instalado, nenhum script, teste ou
   build executado.
2. **Vetting** com `presente-de-grego` antes de abrir o clone. Três achados `HIGH`, todos `npm-lifecycle-script`:

   | Achado | Arquivo | O que faz | Decisão |
   |---|---|---|---|
   | `prepare` | `package.json:48` | `.husky/install.mjs`; sai cedo se `CI`/produção ou sem `.git` | aceito: só instala o hook local |
   | `postinstall` | `apps/kimi-code/package.json:76` | `scripts/postinstall.mjs`; só age em instalação global, migra `~/.kimi` e shims de PATH | aceito: não roda em clone |
   | `postinstall` | `apps/desktop/package.json:26` | `scripts/rebuild-native.mjs`; `electron-rebuild` do `node-pty` | aceito: não roda em clone |

   Nenhum `curl | sh`, nenhum comando remoto, nenhum caractere de largura zero no `AGENTS.md`/`CLAUDE.md`/`.agents`/
   `skills`. As skills do repo (`.agents/skills/*`, `skills/use-kimi-code`) só documentam fluxo de desenvolvimento; os
   `curl` de `use-kimi-code` batem no servidor local do próprio Kimi Code com bearer token.
3. **Índice** `codegraph` construído no clone (`codegraph init -y`, 543 MB, `.codegraph/` gitignored): dá para usar
   `codegraph explore "<símbolo>" -p ~/source/kimi-code-ref` em vez de rg.
4. **kimi-cli** (Python, Apache-2.0, arquivado) clonado em `~/source/kimi-cli-ref` só como referência histórica do que a
   reescrita manteve, mudou ou abandonou (checkpoints, modo shell, ACP, wire). Não é alvo de porte.

## Censo do alvo (medido no clone)

| Item | Valor |
|---|---:|
| Arquivos rastreados (`git ls-files`) | 6.505 |
| Arquivos de código (`.ts`/`.tsx`/`.vue`/`.mjs`/`.js`) | 5.636 (a Fase 0 contou 5.638; recontado na Fase 1) |
| Arquivos de teste (`*.test.ts`/`*.spec.ts`) | 1.761 |
| Pacotes | 24 |
| Apps | 4 (`kimi-code`, `desktop`, `vis`, `vscode`) |
| Markdown | 305 |

Distribuição de código por pacote (top): `agent-core-v2` 1.443, `apps/desktop` 731, `apps/kimi-code` 682,
`app-components` 328, `app-client` 270, `kap-server` 266, `core` 258, `app-core` 254, `vscode` 168, `minidb` 134.

## Mapa do alvo (rascunho da Fase 0)

O Kimi Code não é fork do upstream do nycode, mas importa uma peça: `packages/pi-tui` é o fork do `packages/tui` upstream. Este mapa foi
confirmado ou corrigido linha a linha em [arquitetura.md](arquitetura.md); lá estão as entradas com `arquivo:linha`.

| Camada | Kimi Code | Equivalente no nycode |
|---|---|---|
| Motor do agente (v2, DI × Scope) | `packages/agent-core-v2` (1.431 `.ts`, `docs/en/llm.md`, `config-manifest.toml`) | `packages/agent` + `packages/coding-agent/src/core` |
| Runtime do loop, LLM, tools, Store | `packages/core` (258 `.ts`) | `packages/agent`, `packages/ai` |
| Servidor REST/WS (KAP) | `packages/kap-server` (266 `.ts`, `docs/kap.md`) | `packages/coding-agent/src/modes/rpc` + `apps/p3` |
| ACP | `packages/acp-server` | sem equivalente (nycode não tem ACP) |
| Parser bash | `packages/tree-sitter-bash` (TS puro) | `tree-sitter` via `packages/coding-agent` |
| TUI | `packages/pi-tui` (fork do upstream) | `packages/tui` |
| CLI / TUI do produto | `apps/kimi-code` (682) | `packages/coding-agent` |
| Desktop (Electron + Vue) | `apps/desktop` (731) + `packages/app-*` | `apps/p2` (experimental) |
| SDK público | `packages/node-sdk`, `packages/klient` | `packages/coding-agent/src/core/sdk.ts` |
| OAuth / credenciais | `packages/oauth` | `packages/ai/src/auth`, `packages/coding-agent/src/core/auth-storage.ts` |
| Telemetria | `packages/telemetry` | `packages/telemetry` |
| Migração de dados | `packages/migration-legacy` (`~/.kimi` → `~/.kimi-code`) | `packages/coding-agent/src/migrations` |
| Import de sessão externa | `packages/session-import` | `packages/coding-agent/src/core/session-export.ts` |

## Método (para as fases seguintes)

1. Leitura do clone, nunca execução: `codegraph explore`/`node`/`callers` primeiro, `rg -n` e `sed -n` para conferir a
   linha citada.
2. Pesquisa web: Perplexity + um provedor independente (Perplexity falhou em 2026-11-30; usados Parallel e Exa, ver
   `fontes.md`); todo fato usado é conferido no clone.
3. Inventário por regras deterministas de dono, conferido contra `git ls-files` (incluídos + excluídos = total).
4. Matriz por área: leitura das funções correspondentes dos dois lados, `arquivo:linha` em cada célula.
5. Classes: A = custo zero e não muda o comportamento do modelo; B = gasta tokens ou mexe em prompt, schema ou loop, ou
   muda a assertividade (exige eval); C = pior, coberto, irrelevante ou específico dos modelos Kimi. Na dúvida, B.
6. Medição de tokens com `o200k_base`, registrada em `fontes.md`.

## Licença

Kimi Code é MIT (`Copyright (c) 2026 Moonshot AI`): portar código exige atribuição e o aviso de copyright, registrados no
achado correspondente. kimi-cli é Apache-2.0 e está arquivado; serve só como leitura histórica.
