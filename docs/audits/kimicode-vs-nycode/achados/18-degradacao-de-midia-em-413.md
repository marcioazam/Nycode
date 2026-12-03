# 18. Degradação de mídia antiga em 413 com memória por rota

- Classe: **B** · Prioridade: P1 · Tamanho: M · Candidatos: KA8
- Área: [02. Modelo de mensagens e mídia](../comparacoes/02-modelo-de-mensagens.md)

## O que o Kimi Code faz

Em `request_too_large`, troca as mídias antigas por placeholder mantendo as 2 mais recentes
(`MEDIA_DEGRADE_KEEP_RECENT = 2`, `packages/core/src/llm/builtin/policy/media-degrade.ts:18`); em erro de formato de imagem,
remove todas (`:26`). A reescrita fica lembrada por provedor, modelo e base URL e é reaplicada nos turnos seguintes, inclusive
na compactação, para não repetir o erro e não quebrar o prefixo de novo (`packages/agent-core-v2/src/agent/loop/mediaPolicy.ts:95`).
O placeholder pede para reler o arquivo se for preciso.

## Como o Nycode faz

`transformMessages` só degrada imagens para modelos sem visão (`packages/ai/src/api/transform-messages.ts:62`); 413 vira
overflow e dispara compactação (achado 07), que não remove as imagens.

Exemplo: sessão com 12 capturas de tela coladas estoura o corpo; hoje cada turno seguinte falha de novo.

## Benefício

A sessão continua; milhares de tokens por imagem antiga deixam de ser reenviados.

## Riscos

O modelo perde imagens antigas (pode relê-las). Muda o que o modelo vê: exige eval.

## Spec de execução

1. Depende da classificação de 413 por bytes do achado 07.
2. `agent-session.ts`: no 413 por bytes com mídia, marcar degradação para `provider/model/baseUrl` e refazer; persistir a
   marca na sessão; projeção aplica a degradação antes do `transformMessages`.
3. Placeholder: `[image omitted to fit the request size; re-read <path> if needed]` (com caminho quando houver).
4. Eval: tarefas com várias imagens em modelo com limite de corpo baixo (faux com limite); medir sobrevivência da sessão e
   acerto.

## Aceite

Teste com faux que devolve 413 acima de N bytes: o turno seguinte passa e mantém as 2 imagens mais recentes; eval sem queda.

## Rollback

Flag; reverter.
