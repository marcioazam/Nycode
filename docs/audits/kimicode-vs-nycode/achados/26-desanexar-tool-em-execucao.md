# 26. Mover para segundo plano uma tool já em execução

- Classe: **B** · Prioridade: P3 · Tamanho: M-G · Candidatos: KA5
- Área: [01. Loop e sessão](../comparacoes/01-loop-e-sessao.md), [06. Shell](../comparacoes/06-shell.md)

## O que o Kimi Code faz

`detachTool` (`packages/core/src/loop/loop-actor.ts:728`) responde ao modelo na hora com "moved to background, task_id ..."
enquanto o processo segue; na conclusão, `[async tool completed]` entra pela caixa `notify` antes da próxima requisição
(`settleCompletions`, `:1072`). A TUI mostra `Ctrl+B` após 10 s de execução.

## Como o nycode faz

Segundo plano só antes de iniciar (`run_in_background`, `packages/coding-agent/src/core/tools/bash.ts:46`) ou no timeout pelo
wrapper (`packages/coding-agent/src/core/tools/bash-timeout.ts:57`). Um build iniciado em primeiro plano só pode ser
esperado ou morto.

## Benefício

O usuário salva um comando longo sem matá-lo e libera o turno.

## Riscos e tokens

Muda o fluxo do loop (classe B): uma resposta "movido para segundo plano" e depois a notificação de conclusão, cerca de 40
tokens. Integração com o registro do `run` (em memória).

## Spec de execução

1. `bash.ts`: tecla de atalho configurável (registrada em `KEYBINDINGS`, `packages/coding-agent/src/core/keybindings.ts`, sem atalho fixo no código) durante a execução; transfere o
   processo para o `RunRegistry` e resolve a chamada com o id.
2. Conclusão: mensagem de notificação no próximo ponto de continuação.
3. Eval: tarefas com build longo; medir turnos e tempo de parede.

## Aceite

Teste: processo continua vivo após o detach e o resultado chega como notificação; eval sem regressão.

## Rollback

Reverter.
