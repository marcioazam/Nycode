# Implementação do plano da auditoria

Branch `feat/context-economy`, sobre o `main` em `0f301c5c5`. Cada linha diz o que foi feito para a ação do
[README.md](README.md), seção 6, e como foi verificado.

| ação | estado | o que foi feito | verificação |
|:-|:-|:-|:-|
| A0 (gate verde) | resolvido no `main` | os PRs #479, #480 e #481 foram integrados enquanto este trabalho rodava; `cross-spawn` está em 7.1.2 nos dois lockfiles | gate completo deste branch, abaixo |
| A1 (F-01, F-07) | implementado | `core/skills.ts`: o orçamento passa a cobrir nomes e descrições, e o `<location>` nunca é cortado; o orçamento é 1% da janela do modelo a quatro caracteres por token (8.000 caracteres sem janela conhecida); `core/system-prompt.ts` e `core/agent-session.ts` passam a janela do modelo | 4 testes novos vermelhos antes e verdes depois; com o catálogo real do dono (48 skills): 48 com caminho, 21 com descrição em janela de 200 mil e as 48 em janela de 1M |
| A2 (F-05) | implementado | `scripts/context-cost-stats.ts`: uso por origem (mensagens, resumos de compactação, aquecimento de cache, subagentes), quebras de cache por causa com o classificador do produto, composição do prompt em token-turnos, releituras e a reexecução dos planejadores de poda | 5 testes em `scripts/context-cost-stats.test.ts`; sobre as sessões reais reproduz a medição da auditoria (US$ 5.033 em 543 sessões) |
| A3 (F-02) | parcial | a parte de tokens virou a reexecução sem custo dentro de A2; a suíte de acerto com sessões longas não foi criada | ver "O que não entrou" |
| A4, A5, A7, A8, A10 | não alterados | os padrões continuam como estão (ADR-0010) | medidos em tokens pela reexecução; acerto depende de A3 |
| A6.1 | medido | as quebras por duração da pausa saem do relatório de A2 (`ttl_expired 5-15min`, `15-30min`, `30-60min`, `>=60min`) | saída do script |
| A6.2 | investigado, sem causa fechada | ver "Quebras de cache em uso ativo" | [medicao.md](medicao.md), passo 11 |
| A6.3 (F-03) | implementado | `core/agent-session.ts`: o limiar da compactação em pausa usa o menor entre a janela do modelo e o teto de compactação | teste novo vermelho antes e verde depois (modelo de 1M com 163 mil tokens dispara) |
| A9 | parcial | no produto, só o orçamento de skills (A1); o resto do prefixo é o harness pessoal, fora do repositório | |
| A11 | conferido, sem mudança | com retenção "short" o nycode não envia `prompt_cache_retention` (`packages/ai/src/api/openai-responses.ts:132, 402`), então vale o padrão do provedor, que é 24h nos modelos atuais | leitura do código |

## Efeito de A1 para quem usa modelo de 1M

O orçamento antigo tinha teto fixo de 8.000 caracteres. Com 1% da janela, um modelo de 1M recebe até 40.000
caracteres de listagem, então o catálogo do dono (18.416 caracteres) volta a aparecer inteiro, como no binário 2.0.3.
Em modelo de 200 mil a listagem fica em ~11.900 caracteres: 8.000 de nomes e descrições, mais os caminhos.

## Quebras de cache em uso ativo (A6.2)

Em 61.127 turnos com menos de 5 minutos desde o anterior e o mesmo modelo, 2,0% perderam o cache. A hipótese de que
a janela de busca de 20 blocos da Anthropic causava a perda foi refutada: nenhuma perda ocorreu com mais de 20 blocos
entre as requisições. O que os dados mostram:

| o que ainda foi lido do cache | perdas | tokens pagos de novo |
|:-|:-|:-|
| parte da conversa (um ponto de cache mais antigo) | 792 | 16,7 milhões |
| nada | 234 | 28,9 milhões |
| só o prefixo fixo | 218 | 9,9 milhões |

As 234 perdas totais custam em média 124 mil tokens cada e não se explicam pelo conteúdo da sessão: nem o prefixo de
1 hora foi lido. A causa não foi fechada; a sessão gravada não guarda a requisição enviada. Os dados são do binário
2.0.3, anterior a mudanças de prompt e de mensagens de sistema do `main`.

## O que não entrou, e por quê

- **Suíte de bench com sessões longas (A3).** As tarefas existentes custam de US$ 0,07 a US$ 1,50 e não chegam ao
  ponto de compactação. Em execução sem pausa, o nycode só compacta perto do fim da janela do modelo (ver F-08), então
  um braço que apenas liga uma flag por variável de ambiente nunca a exercitaria. Criar tarefas longas e validá-las
  exige rodadas pagas, que esperam aprovação do dono.
- **Ligar flags de poda ou baixar o teto de compactação (A4, A5, A7).** Mudam o que o modelo vê; a regra do
  repositório é não mudar o padrão sem eval, e o efeito medido em tokens é pequeno.
- **Remover caminhos redundantes de poda (A5).** Remoção de código intencional pede aprovação do dono.

## Achado novo durante a implementação

**F-08: o teto de 250 mil tokens não vale dentro de uma execução.** `compaction.maxContextTokens` só é aplicado
quando a sessão para (`_compactAtThreshold`, chamado ao assentar). Entre turnos de uma mesma execução vale o limiar
nativo, janela menos `reserveTokens` (`shouldCompact`), e `reserveWithSessionLimit` só o move para mais tarde. Em
modelo de 1M isso dá ~984 mil tokens. É coerente com a medição: prompts de até 999.851 tokens, 35% do custo em turnos
de 200 a 400 mil tokens e 10% acima de 400 mil. Aplicar o teto dentro da execução mudaria o laço do agente e precisa
de eval; fica registrado para decisão do dono.
