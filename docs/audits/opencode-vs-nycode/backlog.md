# Backlog priorizado

Ordem: classe A primeiro (custo zero), depois B por benefício/custo. Esta auditoria não implementou nada; cada item B
só entra após o eval descrito no achado. Estimativas de tokens: ver cada achado e `README.md`, Medições.

Revalidação contra o main `025eaf3be` (2026-11-30): outras auditorias já entregaram partes de 4 dos 23 achados (coluna "Main";
detalhe na seção "Estado no main" de cada achado). 06, 09 e 14 existem atrás de flag desligada, então o próximo passo
deles é o eval que decide ligar, não implementação nova; o 01 ganhou só as sugestões de nome.

Implementação (2026-12-01, branch `epic/opencode-audit-improvements`): os 23 achados estão no código. Os de classe A
entram ligados; os de classe B entram desligados atrás de `experimental.*` até a ablação de cada um. Decisões, flags,
evals e commits: [`implementacao.md`](implementacao.md). As colunas abaixo guardam o estado da auditoria.

| Ordem | Achado | Classe | Prioridade | Benefício | Custo (tokens / manutenção) | Bloqueio | Main `025eaf3be` |
|---|---|---|---|---|---|---|---|
| 1 | [01 Reparo de input de tool](achados/01-reparo-de-input-de-tool.md) | A | P1 | Menos retries por input malformado | 0 tok; ~200 linhas em `packages/schema` | nenhum | parcial: sugestões de nome |
| 2 | [02 Snapshots por passo e /redo](achados/02-snapshots-por-passo-e-redo.md) | A | P1 | Rewind cobre mudanças de `bash`; desfazer por passo | 0 tok; latência por passo a medir | medir latência | aberto |
| 3 | [03 Esc retira a última mensagem](achados/03-esc-retira-ultima-mensagem.md) | A | P2 | UX; remove par abortado do contexto | negativo; mexe em navegação de árvore | nenhum | aberto |
| 4 | [04 Aprovações salvas por site](achados/04-aprovacoes-salvas-por-site.md) | A | P3 | Menos prompts em modo seguro | 0 tok; ~250 linhas | dono usa bypass | aberto |
| 5 | [05 Regras de permissão ordenadas](achados/05-regras-de-permissao-ordenadas.md) | A | P3 | Agentes restritos sem hooks | 0 tok; manutenção alta | decidir se vale o 2º motor | aberto |
| 6 | [19 Prompts MCP como slash commands](achados/19-prompts-mcp-como-comandos.md) | A | P2 | Primitiva MCP acessível pelo usuário | 0 tok fixo; cliente + registro de comandos | teste de contrato | aberto |
| 7 | [06 Compactação com prefixo em cache](achados/06-compactacao-com-prefixo-em-cache.md) | B | P0 | ~135k tok-equivalentes por compactação de 150k; sem espera | resumo descartado custa; manutenção alta | eval de qualidade do resumo com o flag existente; depois o background | parcial: `NYCODE_COMPACT_CACHE_REUSE` (sem background) |
| 8 | [13 Verbosidade baixa OpenAI/Azure](achados/13-verbosidade-baixa-openai.md) | B | P1 | Menos saída em GPT pela API | ~15 linhas | eval curto em GPT | aberto |
| 9 | [11 Dica no erro do edit](achados/11-dica-no-erro-do-edit.md) | B | P1 | Evita `read` pós-erro e edit duplicado | +0..700 tok só no erro; ~60 linhas | eval de edição | aberto |
| 10 | [08 /goal: lembrete pós-compactação e estagnação](achados/08-goal-lembrete-e-estagnacao.md) | B | P1 | Objetivo literal sobrevive; corta rodadas inúteis | +60 tok + objetivo só pós-compactação | eval de goals longos | aberto |
| 11 | [07 /goal: revisor no prefixo em cache](achados/07-goal-revisor-no-prefixo-em-cache.md) | B | P1 | Mais barato em sessões > 100k; juiz vê tool results reais | mais caro em sessões curtas | eval de falso "met" | aberto |
| 12 | [09 Continuação após limite de saída](achados/09-continuacao-apos-limite-de-saida.md) | B | P2 | Menos "continue" manual | +32 tok por continuação | eval de geração longa com o flag existente | coberto: `NYCODE_OUTPUT_TOKEN_CONTINUE` |
| 13 | [10 Passo final de resumo no maxTurns](achados/10-passo-final-sem-tools-preservando-cache.md) | B | P2 | Pai recebe resumo do filho | +1 passo por limite | eval de delegação | aberto |
| 14 | [12 Ocultar tools negadas](achados/12-ocultar-tools-totalmente-negadas.md) | B | P2 | -schema de tools nunca permitidas | depende do 05 | achado 05 | aberto |
| 15 | [15 Code Mode padrão para MCP](achados/15-code-mode-como-padrao-para-mcp.md) | B | P2 | -schemas MCP | catálogo em texto | A/B já decidido pelo dono | aberto |
| 16 | [14 Busca de sessões pelo modelo](achados/14-busca-de-sessoes-pelo-modelo.md) | B | P3 | Retomada sem colar histórico | 0 se diferida via `tool_search` | eval de retomada com o flag existente | coberto: `experimental.sessionSearch` |
| 17 | [16 Prompt por família de modelo](achados/16-prompt-por-familia-de-modelo.md) | B | P3 | Hipotético | +150..+1400 tok fixos | eval por família | aberto |
| 18 | [17 Tool patch (apply_patch)](achados/17-tool-patch-apply-patch.md) | B | P3 | Hipotético em GPT | +262 tok de descrição | eval em GPT | aberto (Codex R-25) |
| 19 | [18 Aviso de fork](achados/18-aviso-de-fork.md) | B | P2 | Evita esperar resultado de background que ficou no original | +226 tok por fork (só com background ativo na variante proposta) | eval de fork com subagente | aberto |
| 20 | [20 Identidade do modelo](achados/20-identidade-do-modelo.md) | B | P3 | Hipotético: escolha de modelo de subagente | +35 tok/req no prefixo | eval de escolha de modelo | aberto |
| 21 | [21 Trabalho em andamento após compactação](achados/21-trabalho-em-andamento-apos-compactacao.md) | B | P2 | Evita refazer ou esquecer runs em background depois de compactar | ~15-25 tok por run ativo, só após compactação | eval de sessões longas com subagentes | aberto |
| 22 | [22 Afinidade de cache pai e filhos](achados/22-afinidade-de-cache-pai-e-filhos.md) | B | P3 | Hipotético: hit de cache nos filhos em OpenAI/ChatGPT | 0 tok | medir `cacheRead` dos filhos antes | aberto |
| 23 | [23 Instruções alteradas enviadas como diff](achados/23-atualizacao-de-instrucoes-como-diff.md) | B | P3 | Menos tokens quando AGENTS.md muda no meio da sessão | negativo; ~40-80 linhas | eval de aderência às instruções | aberto |

Critério de ordem dentro de B: economia por evento x frequência do evento ÷ manutenção. O 06 vem primeiro porque toda
sessão longa compacta e a economia por evento é a maior medida/estimada; 13 e 11 são baratos de implementar e testar.
