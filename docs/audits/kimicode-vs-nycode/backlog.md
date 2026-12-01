# Backlog priorizado

Classe A primeiro (custo zero de tokens, não muda o comportamento do modelo; verificável por teste e gate), depois classe B
por benefício sobre custo (cada B só é adotado depois de eval baseline × candidato em `packages/evals` ou `bench/`). Tokens
medidos com `o200k_base` (método em [fontes.md](fontes.md)). Os candidatos classe C e os duplicados estão em
[rejeitados.md](rejeitados.md).

## Classe A

| Ordem | Achado | Título | Prioridade | Tamanho | Tokens no modelo | Pacotes alvo | Gate de aceite |
|---:|---|---|---|---|---|---|---|
| 1 | [03](achados/03-regras-de-permissao-sessao-e-trust.md) | Regras allow/ask/deny, "permitir nesta sessão" e divulgação no trust | P1 | M | 0 | `coding-agent/src/core/permissions`, `core/trust-manager.ts` | tabela de precedência; always-deny vence `allow` |
| 2 | [01](achados/01-codificacao-edit-read.md) | Edit recusa não UTF-8; read decodifica UTF-16 | P1 | P | 0 | `coding-agent/src/core/tools` | hash do arquivo Latin-1 inalterado |
| 3 | [12](achados/12-teto-observado-e-compactar-na-troca-de-modelo.md) | Teto de contexto observado; compactar na troca de modelo | P1 | P-M | 0 (economiza prefixo sem cache) | `core/agent-session.ts`, `core/compaction`, `modes/interactive` | overflow não se repete; custo medido na troca |
| 4 | [10](achados/10-robustez-da-tui.md) | TUI não cai em linha larga; colagem sem bracketed paste | P1 (item 1) | P | 0 | `packages/tui` | TUI viva com componente defeituoso |
| 5 | [11](achados/11-medicao-cache-timing-e-estimativa.md) | Causa da quebra de cache, timing por passo, estimativa CJK | P2 | P | 0 | `core/cache-stats.ts`, `packages/ai` | payload ao provedor inalterado |
| 6 | [13](achados/13-robustez-de-busca-e-resultados.md) | Timeout parcial e `EAGAIN` na busca; teto central; retry estrutural | P2 | P-M | 0 no caso normal | `core/tools`, `packages/ai` | três testes de falha |
| 7 | [04](achados/04-isolamento-de-subagentes-e-mutex-de-modos.md) | Worktree com WIP do pai, veto de fuga, mutex de modos | P2 | P-M | 0 | `extensions/subagent` | `git status` do pai idêntico |
| 8 | [07](achados/07-provedores-413-modelo-aposentado-e-socks.md) | 413 por bytes, modelo aposentado, SOCKS | P2 | P-M | 0 | `packages/ai/src/utils`, `core/model-registry.ts` | revisão de dependência para SOCKS |
| 9 | [06](achados/06-cache-de-prompt-nos-modelos-kimi.md) | Chave de cache e TTL 1 h nos provedores Kimi | P2 | P | 0 | `packages/ai/catalog/families/kimi.ts`, `extensions/prefix-cache-1h` | `cacheRead` medido após pausa |
| 10 | [02](achados/02-durabilidade-e-versao-do-journal.md) | fsync por lote; versão mínima do leitor | P2 | P | 0 | `core/session-manager.ts` | latência < 5 ms a mais por turno |
| 11 | [08](achados/08-contrato-do-rpc.md) | RPC: idempotência, `wait`, golden | P2 | P | 0 | `modes/rpc` | reenvio não chama o provedor |
| 12 | [05](achados/05-checkpoint-de-fim-de-turno.md) | Checkpoint de fim de turno | P2 | P | 0 | `extensions/git-checkpoint` | edição manual preservada |
| 13 | [16](achados/16-mcp-ping-dado-estruturado-e-autenticacao.md) (item 1) | MCP: `ping` antes de declarar queda | P2 | P | 0 | `extensions/mcp/runtime` | servidor que cai uma vez |
| 14 | [09](achados/09-testes-de-invariantes.md) | Fixtures de protocolo; guarda de prefixo na suíte | P3 | M | 0 | `packages/ai/test`, `coding-agent/test/suite` | mudança proposital no prefixo falha |
| 15 | [14](achados/14-ergonomia-skill-agentes-goal-e-modelo-por-ambiente.md) | Skill em qualquer posição, override de agente, saída do goal, modelo por ambiente | P3 | P | 0 | `core/agent-session.ts`, `extensions/subagent`, `extensions/goal` | testes por item |
| 16 | [15](achados/15-integridade-na-instalacao-de-pacotes.md) | Integridade e rollback na instalação de pacotes | P3 | M | 0 | `core/package-manager.ts` | pacote adulterado recusado |

## Classe B (exigem eval)

| Ordem | Achado | Título | Prioridade | Tamanho | Delta de tokens | Benefício esperado | Eval |
|---:|---|---|---|---|---|---|---|
| 1 | [25](achados/25-btw-por-fork-com-cache.md) | `/btw` por fork com cache e tools só leitura | P1 | M | −~90% de entrada por `/btw` com cache | resposta lateral mais barata e que lê o código | custo de entrada e qualidade |
| 2 | [17](achados/17-controle-de-laco-no-loop.md) | Parada por repetição, retry efêmero, aviso de interrupção, duração | P1 | P-M | +52 só em interrupção; −erro persistido; +9 por tool lenta | corta laço caro; menos contexto morto | acerto, tokens, turnos |
| 3 | [18](achados/18-degradacao-de-midia-em-413.md) | Degradação de mídia antiga em 413 | P1 | M | −milhares por imagem antiga | sessão com imagens sobrevive | sobrevivência e acerto |
| 4 | [23](achados/23-textos-curtos-ao-modelo-todo-e-negacao.md) | Dica no `todo`; instrução em negação | P2 | P | +33 por ocorrência | adesão ao todo; menos contorno | adesão e tokens |
| 5 | [20](achados/20-agents-md-aninhado-e-recarga.md) | `AGENTS.md` aninhado e recarga | P2 | P-M | + conteúdo do arquivo quando dispara | regras locais de monorepo | acerto em tarefas com regra local |
| 6 | [22](achados/22-bash-so-leitura-git-e-gh.md) | Bash só leitura de `git`/`gh` por AST | P2 | M | 0 | menos aprovações falsas | suíte adversarial |
| 7 | [19](achados/19-compactacao-ponteiro-e-mensagens-do-usuario.md) | Ponteiro de recuperação; orçamento de mensagens do usuário | P2 | P-M | +~60 por resumo (versão curta) | continuidade após várias compactações | acerto e leituras extras |
| 8 | [16](achados/16-mcp-ping-dado-estruturado-e-autenticacao.md) (itens 2 e 3) | MCP: dado estruturado; tool de autenticação | P2 | P-M | + tamanho do estruturado | servidores com dado só estruturado | acerto e custo +5% no máximo |
| 9 | [21](achados/21-tools-de-leitura-cauda-coluna-e-modo-lista.md) | Cauda e coluna no `read`; modo lista no `grep` | P3 | P-M | +40 a +60 fixos | menos chamadas de bash auxiliares | tokens, chamadas, acerto |
| 10 | [24](achados/24-plano-com-opcoes-de-abordagem.md) | Plano com até três abordagens | P3 | M | +~30 no modo plano | menos ciclos de plano | ciclos e retrabalho |
| 11 | [26](achados/26-desanexar-tool-em-execucao.md) | Desanexar tool em execução | P3 | M-G | +~40 quando usado | não matar build longo | turnos e tempo de parede |
| 12 | [27](achados/27-importar-sessoes-do-claude-code.md) | Importar sessões do Claude Code | P3 | M-G | histórico importado ao retomar | migração de usuários | conversões `complete` |

## Mapa candidato → destino

Todo candidato da Fase 2 (111: `KA1`-`KA31`, `KB1`-`KB21`, `KC1`-`KC26`, `KD1`-`KD33`) tem exatamente um destino: um achado
acima ou uma linha de [rejeitados.md](rejeitados.md). Conferido por script (`fontes.md`, seção "Verificação").
