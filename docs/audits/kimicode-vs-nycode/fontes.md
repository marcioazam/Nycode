# Fontes, método e lacunas

## Fontes primárias locais

| Fonte | Ref | Uso |
|---|---|---|
| Clone do Kimi Code | `~/source/kimi-code-ref`, tag `@moonshot-ai/kimi-code@2.8.1`, SHA `62402f173c5a838a1c1f8fa263b637a22486fa39` | todo `arquivo:linha` do lado Kimi |
| Changelog das últimas 20 releases da CLI | `apps/kimi-code/CHANGELOG.md:1-690` no clone (2.8.1 → 2.1.1) | comportamentos recentes citados como "CHANGELOG x.y.z" |
| Docs do produto no clone | `docs/en/{configuration,customization,guides,reference}` | conferência de nomes de recursos |
| Clone histórico do kimi-cli | `~/source/kimi-cli-ref`, tag `1.52.0`, SHA `9ab1286b8fe4e6bcd116949a27ce5e0ac3389c82` | delta kimi-cli → kimi-code em `arquitetura.md` |
| nycode | esta worktree, branch da PR #461 com `origin/main` integrada em 2026-11-30 (inclui #460 e o merge do zcode) | todo `arquivo:linha` do lado nycode |
| Auditorias irmãs | `origin/main:docs/audits/codex-vs-nycode/`, `origin/main:docs/audits/zcode-vs-nycode/` | cruzamento de duplicados; `opencode-vs-nycode` e `ohmypi-vs-nycode` não existem na `origin/main` |

## Pesquisa web (2026-11-30)

Perplexity, primeiro provedor da regra, falhou com `No available search model for tier 'unknown' ... cookies may be
expired`. Pela regra, a busca seguiu com dois provedores independentes: Parallel (`web_search`) e Exa (`web_search_exa` e
`web_fetch_exa` para ler as páginas).

| Fato | URL | Provedor | Status |
|---|---|---|---|
| K3: janela de 1.048.576 tokens; cache de contexto automático para prefixos repetidos, TTL padrão 5 min | <https://platform.kimi.ai/docs/pricing/chat> | Exa | verificado no texto da página |
| K2: janela de 262.144; indisponível para novos usuários desde 2026-10-31; retirada até o fim de dezembro de 2026 | <https://platform.kimi.ai/docs/pricing/chat> | Exa, Parallel | verificado |
| Cache: hit custa 1/10 do miss no `kimi-k3` (US$ 0,30 contra 3,00/MTok); escrita 5m US$ 3, 1h US$ 6; `prompt_cache_options.ttl`; prefixo estável primeiro, sem timestamps; cache isolado por organização | <https://platform.kimi.ai/docs/guide/context-caching> | Exa (página lida) | verificado |
| Modelos de pensamento: manter `reasoning_content` no laço de tools; `kimi-k2.7-code` sempre preserva (`thinking.keep = "all"`); `kimi-k2.6` não preserva por padrão; K3 exige em multi-turn; não passar `temperature`; `max_tokens >= 16000` | <https://platform.moonshot.ai/docs/guide/use-thinking-models> | Parallel | verificado no excerto longo da página |
| `kimi-k3.1-pro` e `kimi-k3`: `reasoning_effort` `low`/`high`/`max`, padrão `max` | <https://platform.moonshot.cn/docs/guide/use-thinking-models> | Parallel | verificado |
| Kimi-K2-Instruct: temperatura recomendada 0,6; API compatível com Anthropic mapeia `real_temperature = request_temperature * 0.6` | <https://github.com/MoonshotAI/Kimi-K2> | Parallel | verificado |
| Kimi K3: 2,8T parâmetros, 1M de contexto; Terminal-Bench 2.1 88,3 e DeepSWE 67,5 com o harness Kimi Code; Kimi Code Bench 2.0 72,9 com o harness Kimi Code e 73,7 com o harness Claude Code | <https://github.com/MoonshotAI/Kimi-K3> | Parallel, Exa (página lida) | verificado |
| Terminal-Bench: Kimi K3.1 Pro (max) com Claude Code 59,7% ± 4,2 (2026-10-24); Kimi K3 (max) com Claude Code 23,0% ± 3,7 | <https://www.tbench.ai/> | Parallel | verificado no excerto do leaderboard |
| Kimi Code CLI v2.8.0 (2026-11-25): libera Bash só leitura verificado estaticamente em "Always Ask"; K3.1 Pro só com pensamento (desligar dá 400); não trocar de modelo em sessão antiga (cache e qualidade); usar o protocolo nativo | <https://www.kimi.com/code/docs/kimi-code/whats-new.html> | Parallel | verificado no excerto |
| Kimi Code CLI v0.1.0 (2026-05): reescrita de Python/uv para TypeScript/Node | <https://www.kimi.com/code/docs/kimi-code/whats-new.html> | Parallel | verificado |
| Repositório `MoonshotAI/kimi-code`: MIT, criado em 2026-05-22 | <https://github.com/MoonshotAI/kimi-code> | Parallel | verificado |

Leitura dos números de benchmark: a própria Moonshot mostra que o K3 rende quase igual nos harnesses Kimi Code e Claude
Code (72,9 contra 73,7 no Kimi Code Bench 2.0), ou seja, o harness do Kimi não é a fonte da vantagem do modelo. Isso
reforça a decisão desta auditoria de importar só peças de robustez e custo, não o estilo de prompt.

## Medição de tokens

`o200k_base` via `tiktoken` num venv descartável em `/tmp/kfase2/venv`.

| Medida | nycode | Kimi Code |
|---|---:|---:|
| Prompt de sistema base | 415 (sem a lista de tools; gerado por `buildSystemPrompt`) | 1.563 (template `system.md` + `coding.md` + `delivering-work.md` + `project-information.md`, antes de skills e `AGENTS.md`) |
| `read` + `bash` + `edit` + `write` | 618 (nome, descrição e schema JSON completos; a auditoria codex mediu 619) | 921 (só descrições `.md`; o schema Zod não entra, então é piso) |
| `grep` / `find`·`glob` | 242 / 145 | 106 / 162 (só descrição) |
| Tarefas em segundo plano | `run` (extensão) | `TaskList` 76, `TaskOutput` 73, `TaskStop` 112, `WaitFor` 374 |
| Todo / goal | `todo` (extensão) | `TodoList` 462; tools de goal 428; lembrete de goal ativo 619 |
| Plano | lint na extensão | `ExitPlanMode` 287; lembrete completo 617 |
| Tower | não há | 13 tools de 64 a 572; lembrete completo 1.273 |
| Todos os `.md` de tools e features | n/a | 31.242 |

Textos que os achados B acrescentam ao modelo: aviso de interrupção 52 (contra 2 de `Operation aborted`), aviso efêmero de
argumento inválido 28, `Wall time` 9, `nextStepHint` 33, negação com instrução 33, rodapé `## Context Recovery` do Kimi 485
(versão curta proposta ~60).

Lado nycode medido com um script descartável que importa `buildSystemPrompt` e `create*Tool` da worktree e serializa
`{name, description, parameters}`; o `node_modules` foi emprestado por symlink temporário do checkout principal e removido
em seguida.

## Verificação

- `arquivo:linha`: script descartável confere que cada caminho citado existe no clone do Kimi ou na worktree e que a linha
  está dentro do arquivo; caminhos curtos são resolvidos contra o diretório do último caminho completo citado. Resultado
  final: 0 erros em `comparacoes/*.md` (26), `matriz.md` e `achados/*.md` (27). Isso prova existência e limite, não o
  conteúdo da linha; o conteúdo das linhas que sustentam cada achado foi conferido com `rg -n`/`sed -n` durante a escrita.
- Mapa de candidatos: script confere que os 111 ids das comparações aparecem exatamente uma vez entre achados e
  `rejeitados.md` (0 faltando, 0 duplicados).
- `markdownlint-cli2` com `scripts/ci/markdownlint.jsonc` em todos os arquivos desta auditoria.

## Lacunas

1. As notas da Fase 1 foram lidas antes do #460; seis estavam desatualizadas e foram corrigidas (lista em
   `rejeitados.md`). Os números de linha do nycode dentro de `inventario/*.md` refletem a `origin/main` anterior ao #460 (os
   caminhos continuam existindo, `check.py` com `erros=0`); nas comparações, na matriz, nos achados e na `arquitetura.md`
   as âncoras foram atualizadas: 45 citações em arquivos alterados desde a Fase 1 revisadas uma a uma, 3 corrigidas, mais
   26 âncoras da `arquitetura.md`.
2. O efeito de `prompt_cache_key` no roteamento do servidor Kimi não está documentado; o achado 06 exige medição.
3. Nenhum eval foi rodado; todos os ganhos de classe B são estimativas até o eval do plano.
4. O schema Zod das tools do Kimi não foi serializado (não se executa código do alvo); os números do Kimi são piso.
5. Perplexity indisponível na sessão; a pesquisa usou Parallel e Exa.
