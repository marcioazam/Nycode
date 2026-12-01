# 12. Checkpoints, undo e time travel: Kimi Code x nycode

Escopo: voltar a conversa e os arquivos a um ponto anterior, ramos e forks.

## Kimi Code

1. `/undo` por contagem com seletor (`apps/kimi-code/src/tui/commands/undo.ts`), limitado ao contexto após a última
   compactação; devolve o texto do prompt ao editor.
2. `AgentConversationUndoService` (`packages/agent-core-v2/src/agent/undo/undoService.ts:48`): recusa atravessar
   `context.apply_compaction`, recusa durante loop ou compactação (`SESSION_BUSY`), serializa undos concorrentes e
   reverte participantes (plano, lembretes, recuperação de mídia) em duas fases ao redor do flush do journal.
3. Histórico de arquivos por turno em blob store (`packages/agent-core-v2/src/features/fileHistory/fileHistoryService.ts:50`,
   teto de 4 MiB por arquivo, `:493`), janela de 5 turnos, retenção de 30 sessões, captura de subagentes e checkpoint no
   fim do turno que separa edição do agente de edição manual do usuário.
4. Fork de sessão em turno ativo, cortando o journal e sintetizando `turn.ended: cancelled`
   (`workspace/sessionLifecycle/internal/forkTurnSlice.ts:82`).

## nycode

1. Árvore de sessão: `/tree` (`packages/coding-agent/src/core/slash-commands.ts:22`), `/fork` (`:34`) e
   `AgentSession.navigateTree` (`packages/coding-agent/src/core/agent-session.ts:4477`), que pode resumir o ramo
   abandonado; navega para qualquer nó, inclusive antes de uma compactação.
2. `/rewind` (`packages/coding-agent/src/extensions/git-checkpoint/index.ts:572`) volta código e/ou conversa usando um
   repositório git bare por sessão, sem tocar o `.git` do usuário; até 100 checkpoints
   (`extensions/git-checkpoint/checkpoints.ts:122`) e retenção por dias (`:139`). Snapshot no início do turno.
3. Fork só a partir de mensagem existente, não durante turno ativo.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Armazenamento | blobs por turno, janela de 5 | git bare, 100 checkpoints | nycode: dedupe do git, histórico mais longo |
| Edição manual entre turnos | separada por checkpoint de fim de turno | entra no próximo snapshot de início | Kimi: o undo não apaga edição do usuário feita entre turnos |
| Undo e compactação | barreira | navegação livre | nycode mais flexível; Kimi mais seguro contra estado inconsistente |
| Ramos | lineares com fork | árvore navegável | nycode |
| Fork em turno ativo | sim | não | Kimi; caso raro |

## Impacto

Neutro em tokens. O ponto relevante é a separação entre edição do agente e do usuário.

## Candidatos a achado

1. **KC15. Checkpoint de fim de turno no `git-checkpoint`** (A): gravar também em `turn_end`, para o `/rewind` distinguir
   o que o agente mudou do que o usuário editou à mão entre turnos. Custo: P (`extensions/git-checkpoint/index.ts`). Novo.
2. **KC16. Barreira de compactação no undo** (C): a árvore do nycode resume ramos e reconstrói contexto; a barreira
   reduziria flexibilidade.
3. **KC17. Fork durante turno ativo** (C): baixo uso, custo médio.

## Veredito

O nycode tem o modelo mais forte (árvore + git); falta só o checkpoint de fim de turno.
