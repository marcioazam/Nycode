# Auditoria: economia de contexto (relatório de terceiros x Nycode) — STATUS

Registro de trabalho (checkpoint). O resultado final fica em `README.md` desta pasta.

- Pedido do dono (2026-12-01, `/goal`): auditoria 100% completa do relatório `relatorio-origem.md` contra o código do
  nycode: onde implementar, como e o que fazer; pesquisa web para cada conselho, método, metodologia ou aplicação;
  ao final, um arquivo de auditoria completo.
- Escopo: somente auditoria e plano. Nenhuma mudança de código do produto nesta tarefa; nada instalado.
- Worktree: `/home/marcio/source/nycode-context-economy`, branch `feat/context-economy`, base `17d117a78` (main remoto).
- Aceite: (1) todo item do relatório (princípios P, ferramentas T01-T38, harnesses H, stacks S, riscos Q, protocolo M)
  tem linha na matriz com fonte verificada, estado no Nycode (`arquivo:linha`) e veredito; (2) cada ação tem onde,
  como, teste, risco e rollback; (3) lacunas e itens não verificados listados.

## Lanes

| lane | tipo | escopo | saída bruta |
|:-|:-|:-|:-|
| W1 | web | mecanismos de plataforma (OpenAI, Anthropic, Cloudflare, cache, MCP) | `/tmp/ctx-audit/W1.md` |
| W2 | web | redutores de schema MCP e compactadores de saída | `/tmp/ctx-audit/W2.md` |
| W3 | web | compressão com perda, TOON, cache semântico, degradação por contexto longo (papers) | `/tmp/ctx-audit/W3.md` |
| W4 | web | recuperação de código, docs, browser e extração web | `/tmp/ctx-audit/W4.md` |
| W5 | web | memória, gateway, modelos locais, observabilidade, verbosidade | `/tmp/ctx-audit/W5.md` |
| W6 | web | harnesses pares (Codex, Claude Code, Cursor, Gemini CLI, OpenCode): config e limites de contexto | `/tmp/ctx-audit/W6.md` |
| C1 | código | prefixo fixo: system prompt, índices, schemas, tool_search | `/tmp/ctx-audit/C1.md` |
| C2 | código | saídas de ferramenta: cortes, limites, arquivo bruto | `/tmp/ctx-audit/C2.md` |
| C3 | código | compactação, cache de prefixo, memória | `/tmp/ctx-audit/C3.md` |
| C4 | código | loops, orçamentos, subagentes, telemetria, bench, roteamento, verbosidade | `/tmp/ctx-audit/C4.md` |

## Medição local já feita (14 dias até 2026-12-01, `~/.nycode/agent/sessions`, script temporário)

540 sessões, 63.861 turnos. Custo a preço de tabela US$ 4.110: leitura de cache 48%, escrita de cache 28%, saída 21%,
entrada 3%. Acerto de cache 97,4%. Prompt por turno: mediana 163.371 tokens, p90 254.245. 88% do custo em turnos com
prompt acima de 100 mil tokens. Primeira requisição: mediana 22.763 tokens. Caracteres de resultado de ferramenta:
`bash` 61,0%, `read` 24,3%, `subagent` 4,8%, MCP 4,5%, `codemode` 2,5%. Em resultados acima de 8 mil caracteres:
`bash` 24% dos seus caracteres, `read` 66%. Padrão de compactação: `maxContextTokens: 250000`
(`packages/coding-agent/src/core/settings-defaults.ts:19-24`).

Limites: preço de tabela (a conta é assinatura OAuth); caracteres, não tokens; sem separar modelo nem principal x
subagente (a refazer na medição aprofundada).

## Checkpoint 2026-12-01 02:40 (thread principal)

- Subagentes indisponíveis: W3 e W6 falharam ("Devin rejected the client version", 2 respawns cada). As lanes W1-W6 e
  C1-C4 passam a rodar no thread principal. Briefs em `/tmp/ctx-audit/briefs/`.
- Achado central do código (main `17d117a78`): a maior parte das camadas do relatório JÁ está implementada, mas
  desligada "até eval" (Classe B das auditorias `zcode`, `ohmypi`, `dsh`, `claudecode`, `codex` em `docs/audits/`):
  `NYCODE_MICROCOMPACT`, plano escalonado de microcompactação (settings), `experimental.pruneToolResults`,
  `NYCODE_READ_SUPERSEDE`, `NYCODE_SHAKE`, `NYCODE_READ_DEDUP`, `NYCODE_BASH_MINIMIZE`, `NYCODE_AUTOCOMPACT_BREAKER`,
  `NYCODE_COMPACT_CACHE_REUSE`, `NYCODE_COMPACT_PTL_RETRY`, `NYCODE_CONTEXT_BUDGET`, `NYCODE_HOOK_OUTPUT_SPILL`,
  `NYCODE_MCP_TOOL_SEARCH`, `NYCODE_STRUCTURED_READ`, `NYCODE_CACHE_PREWARM`, `experimental.freezeMemorySnapshot`,
  `experimental.loopGuard`, `experimental.anchoredContextDelta`, `experimental.subagentForkContext`.
- Configuração real do dono (`~/.nycode/agent`): nenhuma dessas flags ligada; `compaction.maxContextTokens: 250000`;
  15 servidores MCP, todos `exposure: deferred`.
- Binário em uso: `nycode 2.0.3` (seção `<skills>` com 18-27 mil caracteres); o main já tem orçamento de 8000
  caracteres no catálogo (`core/skills.ts:326-329`, `:589-620`). A conferir: entrada degradada a "só nome" perde
  `<location>` quando a leitura é pela ferramenta `read`.
- Logo: o trabalho que falta é sobretudo avaliar e ligar (e unificar mecanismos sobrepostos), não implementar do zero.

## Checkpoint 2026-12-01 03:20

- Perplexity indisponível (sessão expirada); provedores usados: Keenable + Exa, mais `gh api` nas fontes primárias.
- Evidência bruta (para reconstruir após compactação): `/tmp/ctx-audit/evidence-gh.md`, `/tmp/ctx-audit/evidence-web.md`,
  `/tmp/ctx-audit/meta.txt`, READMEs em `/tmp/ctx-audit/readme/`.
- Feito: W1 (plataforma), W6 (pares), W3 (papers) em boa parte; metadados de 32 repositórios.
- Falta: SQZ, mcproxy, tool-filter-mcp, LiteLLM (aviso de cache semântico), LLMLingua 20x, MCP spec (annotations),
  TOON (acerto independente), Gloaguen/skills; terminar mapa do código (C1-C4), medição aprofundada, arquivo final.

## Checkpoint 2026-12-01 04:00

- Pesquisa web fechada (lacunas listadas em `/tmp/ctx-audit/evidence-web.md`). Medição aprofundada feita:
  `/tmp/ctx-audit/measure2.out`, `/tmp/ctx-audit/measure3.out` (scripts `measure2.py`, `measure3.py` ao lado).
- Números novos: Opus 5.5 = 67% do custo, Fable 5.2 = 21%; 35 sessões com mais de 500 turnos = 62% do custo;
  386 compactações (mediana 251 mil tokens antes); 1.063 quebras de cache = ~147 M tokens reescritos (metade de toda
  escrita de cache + entrada sem cache); resultados de ferramenta ~20% dos token-turnos, prefixo fixo ~20%;
  81% dos turnos com exatamente 1 chamada de ferramenta; releituras idênticas 4% (pouco).
- Achado novo no main: orçamento de 8000 caracteres do catálogo de skills (PR #465, `core/skills.ts:589-625`) degrada
  ~35 das 50 skills do dono para "só nome" SEM `<location>`, com a ferramenta `read` como carregador.
- Achado estrutural: o bench (s1-s9, tarefas de US$ 0,07-0,19) não exercita sessões longas (>100 mil tokens), onde está
  88% do custo; por isso as flags de contexto ficam "desligadas até eval" sem eval possível.
- Próximo: escrever `README.md` final (matriz P/T/H/S/Q/M, achados, plano de ação, fontes).

## Estado final (2026-12-01 04:40)

- Entregue: `README.md` (auditoria completa: resultado, medição, matriz de cobertura de 84 itens, 7 achados, 11 ações,
  rejeições, erros do relatório, não verificado, fontes), `fontes.md`, `medicao.md`, `relatorio-origem.md`.
- Conferências automáticas: 84/84 IDs do relatório com linha na matriz; 38/38 ferramentas; 28 referências
  `arquivo:linha` existentes; tabelas com colunas coerentes.
- Não feito: nenhuma mudança de código; nenhum commit (arquivos novos, sem rastreio, na worktree
  `feat/context-economy`); nenhuma rodada de bench.
- Decisões que esperam o dono: aprovar A1 (correção do catálogo de skills) antes de atualizar o binário; aprovar o
  custo da suíte de sessão longa (A3); aprovar a remoção dos caminhos redundantes de poda (A5).

## Segunda rodada (2026-12-01 05:40): lacunas fechadas

- Web: fechados TOON (avaliação independente), plugins e hooks do Codex/ChatGPT, `claude mcp add`, preços do Context7,
  limite do Jina Reader, "Writing effective tools", chamadas paralelas, leitura de arquivo do Claude Code, Tokenade.
  Avaliações independentes novas de RTK, Headroom, Context Mode e Caveman (JetBrains, Quesma, Vibecoding, Dasein).
- Código: `mapa-codigo.md` cobre as lanes C1 a C4 (88 mecanismos com `arquivo:linha`, padrão e flag); 115 referências
  conferidas contra o conteúdo da linha.
- Execução: F-01 reproduzido (32 de 48 skills sem caminho) e F-03 reproduzido (janela de 1M não dispara).
- Medição: custo total US$ 4.970 (mensagens 4.110, subagentes 403, resumos 322, aquecimento 135); quebras por duração
  da pausa; 3.188 refrescos do aquecedor; uso de subagente em segundo plano não é gravado pelo binário 2.0.3.
- Resta: seis ferramentas sem avaliação independente publicada; poda do Claude Code sem documentação oficial; efeito
  das flags do `main` só mensurável com a suíte longa (A3); três decisões do dono.

## Terceira rodada (2026-12-01 06:20)

- `alegacoes.md`: as 67 alegações do relatório sobre as 38 ferramentas, cada uma com estado e fonte (42 confirmadas,
  13 divergentes, 8 com número só do autor, 5 contrariadas por terceiros, 2 sem terceiros; nenhuma sem estado).
- Três pontos antes "em parte" fechados em fonte primária: Headroom exige Python 3.11 ou superior (divergente),
  Claude Context aceita Ollama (confirmado), Caveman é Apache-2.0 com `LICENSE-MIT` para versões antigas.
- Fontes de terceiros novas: blog da Atlassian e crítica de Pablo IB (MCP Compressor); relato de contribuidor do
  Tokenjuice; páginas de benchmark do autor do SQZ.
- F-03 reproduzido de ponta a ponta com as funções reais (teto 250.000, janela 1.000.000, limiar 500.000).
- Correção de um erro desta auditoria: a nota que dizia que o comentário "0.05x" do `prefix-cache-1h` estava errado foi
  removida; o catálogo confirma leitura de cache a 0,05x no Opus 5.5 (razão de 25 para 1 entre escrever e reler).
- Simulação nova: podar resultados antigos só com cache frio economiza ~US$ 180 em 14 dias; o ganho de A5 foi
  recalibrado em dólares, e a tabela "onde está o dinheiro" entrou na seção 3 do README.
- Perplexity e subagentes: terceira tentativa, mesma falha.
- Conferências: 84/84 IDs, 67 alegações em 38/38 ferramentas, 115 referências `arquivo:linha`, tabelas e links íntegros.

## Quarta rodada (2026-12-01 03:00 no relógio da máquina)

- Gate rodado na worktree (`npm ci --ignore-scripts`, `npm run build`, `npm run check`, `./test.sh`, três arquivos de
  teste das áreas dos achados). `check` e `test.sh` saem vermelhos por modelo aposentado em testes
  (`claude-sonnet-4-5` e outros); a correção é o PR #479, aberto. Virou o pré-requisito A0 do plano.
- Flags de poda do `main` reexecutadas sobre as 387 compactações reais: microcompact remove mediana de 19,6 mil
  tokens (6,9% do contexto), shake 6,2 mil, pruner 2,2 mil. Passo 9 de `medicao.md`.
- Achados no repositório que a auditoria não tinha visto: `scripts/stats.ts`, `scripts/session-context-stats.mjs` e
  `scripts/tool-stats.ts` já fazem parte da medição; a ação A2 passou a estendê-los. O parser da auditoria bate com
  o `scripts/stats.ts` em 0,16%.
- Claude Code, changelog oficial: o aviso de "arquivo inalterado" na releitura existiu e foi removido; resultados
  acima de 50 mil caracteres vão para disco.
- Perplexity e subagentes seguem indisponíveis (três tentativas cada).

## Quinta rodada e fechamento (2026-12-01)

- A0a verificado por execução: `main` + PR #479 (`9bd2bab39`) em worktree descartável: `npm run check` com zero erros
  e `./test.sh` com código 0 (28.597 testes do vitest e 213 de `node:test`, nenhuma falha). Worktree removida.
- A0b identificado: `ci-security` falha por `cross-spawn@7.0.6` (GHSA-ghv9-86vm-4v8m), reproduzido com `osv-scanner`;
  o PR #478 não atualiza `packages/coding-agent/install-lock/package-lock.json`.
- Documentação oficial do Claude Code confirma a limpeza de resultados antigos de ferramenta (página de custos).
- Terceiro provedor de busca (Brave), Hacker News e o catálogo de estudos de terceiros: `alegacoes.md` fechou com
  67 alegações, nenhuma "sem terceiros" e nenhuma sem estado.
- Subagentes em segundo plano: estimativa de US$ 438 (1.501 tarefas ao custo médio medido).
- Erro meu corrigido: `fontes.md` falhava no markdownlint do repositório (22 erros); o gerador foi refeito e os sete
  arquivos passam.
- Estado: auditoria concluída. Nada commitado; decisões do dono listadas no fim do `README.md`, seção 9.

## Implementação (2026-12-01, depois da auditoria)

- O plano foi implementado no branch `feat/context-economy`; o estado por ação está em
  [implementacao.md](implementacao.md) e a decisão em `docs/ADR.md` (ADR-0015).
- Padrões alterados: listagem de skills (F-01, F-07), compactação em pausa (F-03), teto de compactação dentro da
  execução (F-08, achado novo), chance de continuação do aquecedor (A6.1), orçamento do índice de subagentes (A9).
- Rodada A/B na `s10` (2026-12-01, 135 execuções): reuso de cache no resumo (A4) virou padrão (26/27 contra 21/27);
  poda unificada (A5) e modo plano sem troca de ferramentas (A6.2) foram removidos; teto de 150 mil (A7) rejeitado.
  Atrás de flag e sem rodada: minimizador de `bash` (A8) e MCP híbrido (A10).
- Medição nativa: `scripts/context-cost-stats.ts` (A2). Suíte de sessão longa: `bench/suites/long` (A3).
- Correção desta auditoria: os totais de quebras de cache de F-05 somavam provedores de assinatura sem preço por
  token; por provedor, o dinheiro está na Anthropic (US$ 445 em 14 dias) e no `openai-codex` (US$ 79).
- Pilotos pagos da `s10` (cerca de US$ 7): a primeira versão da suíte, com repositórios grandes, foi reprovada no
  aceite de A3 (prompts de 9 a 13 mil tokens, porque o modelo resolve por script) e substituída por casos que
  continuam uma sessão guardada (prompt mediano de 154 mil no controle). Detalhe em `implementacao.md`.
- Achado F-09 (novo, corrigido): o reuso de cache no resumo caía para o resumo textual sem deixar rastro quando
  falhava; aconteceu em uma de duas execuções do piloto de A4. Agora o motivo e os tokens da tentativa ficam no
  registro da compactação.
- Não feito: as rodadas A/B por flag (`k = 3`); a remoção das podas antigas espera essas rodadas e a aprovação do
  dono.
