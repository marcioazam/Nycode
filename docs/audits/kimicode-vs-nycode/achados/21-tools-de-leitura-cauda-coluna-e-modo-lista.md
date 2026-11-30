# 21. Tools de leitura: cauda e coluna no `read`, modo lista e ordem por data no `grep`/`find`

- Classe: **B** · Prioridade: P3 · Tamanho: P-M · Candidatos: KB4, KB9
- Áreas: [04. Read](../comparacoes/04-read-write.md), [05. Grep e Glob](../comparacoes/05-grep-glob.md)

## O que o Kimi Code faz

1. `Read` com `line_offset` negativo (cauda, com detecção de mudança concorrente), `column_offset` para linhas longas e
   sugestão `Next Read` com os argumentos exatos (`packages/agent-core-v2/src/agent/tools/os/read/readTool.ts:128`, `:253`).
2. `Grep` com padrão `files_with_matches` e modos `content`/`count_matches` (`packages/agent-core-v2/src/agent/tools/os/grep/grepTool.ts:208`,
   `:375`); `Glob` ordenado por mais recente (`packages/agent-core-v2/src/agent/tools/os/glob/globTool.ts:400`).

## Como o nycode faz

`read` com `offset`/`limit` (`packages/coding-agent/src/core/tools/read.ts:15-18`); linha longa leva a sugerir `sed`/`head`.
`grep` só em modo conteúdo (`grep.ts:22-37`); `find` na ordem do `fd`.

## Tokens (o200k_base)

Schema atual: `read` 152, `grep` 242, `find` 145. Estimativa de +40 a +60 tokens fixos por sessão para os campos novos.
Economia esperada: uma chamada `wc`/`tail` a menos por log lido pela cauda; primeira busca em modo lista devolve nomes em
vez de linhas.

## Riscos

Mudam schemas usados em toda sessão: exigem eval com os modelos principais.

## Spec de execução

1. `read`: `offset` negativo lê as últimas N linhas; `columnOffset` opcional; rodapé com a próxima leitura sugerida.
2. `grep`: `outputMode: "content" | "files" | "count"` com padrão `content` (manter o comportamento atual como padrão até o
   eval decidir).
3. `find`: `sort: "mtime"` opcional.
4. Eval: tarefas de log e de busca; medir tokens, chamadas e acerto.

## Aceite

Eval: tokens iguais ou menores, acerto igual ou maior.

## Rollback

Reverter os schemas.
