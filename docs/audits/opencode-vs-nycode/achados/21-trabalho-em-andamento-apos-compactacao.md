# 21. Lista de subagentes e trabalho em background no checkpoint de compactação

Classe: **B**. Prioridade: **P2**. Achado da leitura de 2026-11-30 (`leitura.md`, camada 3).

## Estado no main `025eaf3be` (2026-11-30)

**Aberto.** Nenhuma extensão do nycode reage à compactação para listar runs ainda ativos: os handlers de
`session_compact` são de UI, memória, todo, regras e hooks (`rg -n session_compact packages/coding-agent/src/extensions`);
o do subagente só limpa uso (`packages/coding-agent/src/extensions/subagent/fleet-ui/index.ts:94`).

## O que o OpenCode faz

Atrás do flag `compaction_jobs` (`packages/schema/src/config/flag.ts:29-30`; experimental: ligado só em build
local/dev, desligado em release, `packages/core/src/flag/resolve.ts:21-22`):

- `packages/core/src/session/compaction.ts:958-966`: quando a compactação é aplicada (não quando o resumo foi escrito,
  porque um resumo em background pode ser anterior), lê os subagentes diretos e os jobs em background ainda ativos.
- `packages/core/src/session/compaction-subagents.ts:12-16,29-75`: até 20 filhos, os que rodam primeiro e até 10
  ociosos recentes, título cortado em 120 caracteres; um filho ocioso com trabalho próprio ainda rodando conta como
  rodando.
- `packages/core/src/session/compaction-background.ts:10-55`: até 20 jobs da própria sessão, comando de shell cortado em
  200 caracteres.
- `packages/core/src/session/runner/to-llm-message.ts:294-331`: o checkpoint enviado ao modelo é uma mensagem `user`
  com `<summary>`, o contexto recente e os blocos `<subagents>` e `<background-work>`, mais uma nota dizendo que,
  se o resumo e a lista divergem, a lista é mais nova.
- Fora do flag, o relatório de um subagente que termina com trabalho próprio ainda rodando ganha a linha "Background
  work still running:" com a lista (`packages/core/src/session/subagent-completion.ts:45-63`).

## Como o nycode faz

O resumo da compactação tem a seção "In Progress" escrita pelo modelo
(`packages/coding-agent/src/core/compaction/compaction.ts:562`). Runs de subagente em background seguem no registro da
frota e entregam o resultado quando terminam, mas depois de compactar o modelo só sabe deles se o resumo os citou, sem
ID garantido.

## Diferença

No OC a lista vem do estado real (IDs e status), não da memória do modelo; no nycode um run em andamento pode sumir do
contexto e o modelo pode refazer o trabalho ou não esperar pelo resultado.

## Benefício

Evita trabalho duplicado e esperas perdidas após compactação em sessões longas com subagentes em background, o caso em
que o dono usa mais `subagent` (lanes paralelas).

## Custo

Tokens: só depois de uma compactação e só com runs ativos; ~15-25 tok por run (estimativa pelo formato de linha) + uma
nota de ~40 tok. Latência: 0. Manutenção: baixa (~60-100 linhas numa extensão que já tem o registro da frota).

## Riscos

Lista velha se o run terminar logo depois; o OC resolve dizendo que a lista vale no momento do checkpoint e que cada run
manda o próprio resultado ao terminar.

## Licença

MIT; reimplementação.

## Proposta

`extensions/subagent`: no `session_compact`, se houver runs ativos no registro da frota desta sessão, anexar uma
mensagem `custom` com `<subagents>` (id, agente, status, título curto) e a mesma nota do OC; nada quando a lista está
vazia. Atrás de flag `NYCODE_*` desligado até o eval.

## Testes

Suite com provider faux: compactação com um run em background ativo gera a mensagem com o ID; sem runs ativos, nenhuma
mensagem; o run terminando depois entrega o resultado normalmente.

## Plano de eval

Tarefas longas com 2-4 subagentes em background e compactação forçada: trabalho duplicado (mesma tarefa delegada de
novo), resultados ignorados e tokens totais, com e sem o flag.

## Aceite

Menos delegações repetidas e nenhum resultado de run ignorado; custo extra só nas sessões com runs ativos.

## Rollback

Desligar o flag.
