# obra/superpowers: avaliação para o Core e o harness pessoal (2026-12-02)

Pedido do dono: avaliar se parte de <https://github.com/obra/superpowers> serve ao harness pessoal ou ao Core.
Regra aplicada: repositório de terceiro, auditar e propor; nada é implementado sem aprovação item a item.

## Intake (presente-de-grego)

- Clone `--depth 50` em `/tmp/superpowers-audit`, commit `22f0b463e7a5e579904dd6211a520321035526f7`
  (2026-11-03, v7.0.2), MIT. Nada executado, nada instalado.
- `grego.py`: 2 achados MEDIUM, ambos lidos: `.pi/extensions/superpowers.ts` (lê `using-superpowers/SKILL.md` local
  e injeta como mensagem `user` no evento `context` de cada requisição; sem rede, sem spawn) e o manifesto `pi` do
  `package.json`. `hooks/session-start` só imprime o mesmo texto como `additionalContext`. O servidor do brainstorming
  (`skills/brainstorming/scripts/server.cjs`, HTTP/WS local) não foi executado.

## Decisão anterior

`docs/harness/decisoes-nucleo-harness-pessoal-2026-11-24.md` (B1, C4–C6) já descartou o superpowers do Core
(skillarena: custo +27%, acerto igual; Krupa: 1/7 melhor, 1,33×). Esta revisão olha a v7 e peças avulsas.

## Evidência externa (lida na fonte)

- Krupa, 2026-09-29, superpowers v6.4.2, Sonnet 5.5, 12 casos × 8 execuções: melhor só em teste de regressão
  (0,59 → 1,00, custo 1,62×) e test-first; debug, verificação e review já 1,00 sem plugin, com 1,24–1,63× de custo;
  brainstorming em pedido vago: 8/8 sem código entregue. Média 1,33× custo, ~1,5× turnos.
  <https://bartlomiejkrupa.dev/articles/does-superpowers-beat-no-plugin/>
- OrcaBot, 2026-07-31, Codex 5.5: SWE-bench Pro 57,06% × 55,56% (seed único, < 2 pp), US$ 0,46 × 0,37 por problema;
  SlopCodeBench Strict 14,5 ± 2,3 × 13,9 ± 0,5 com o pior Core/Partial; deriva do modelo em um mês maior que o ganho
  de qualquer pacote. <https://orcabot.com/benchmarks/agent-skills>
- Consulta: Perplexity "obra superpowers ... independent benchmark ... cost and accuracy" (2026-12-02); Keenable para
  ler as duas fontes primárias.

## Sobreposição com o que já existe

| superpowers | nycode | Situação |
|---|---|---|
| using-superpowers (bootstrap "1% → MUST invoke") | regra condicional de skill no contrato | medida antes: a regra larga perdeu; a estreita venceu |
| systematic-debugging (3 fixes → questionar arquitetura, comparar caminho que funciona) | `diagnose` (Core) | coberto, inclusive as duas regras |
| test-driven-development, verification-before-completion | `tdd`, contrato (Verification) | coberto; contrato é mais estrito (revert do fix) |
| receiving-code-review | `pr-review/references/review-feedback.md` | coberto |
| writing-skills (RED baseline com pressão) | `agent-systems/references/evaluation-design.md` | coberto |
| condition-based-waiting, find-polluter | `test-author`, `diagnose/references/causal-tracing.md` | coberto |
| using-git-worktrees, finishing-a-development-branch | `git-delivery`, `durable-delivery` | coberto |
| writing-plans, executing-plans | `plan-workflow` + `plan-gate` | coberto |
| brainstorming | regra do dono: nunca `question` | conflita |
| subagent-driven-development (revisão por tarefa, 5 rodadas) | `swarm-orchestration` (2 rodadas, gate e revisão final na raiz) | o nycode é mais barato por desenho |

## Candidatos (aguardam aprovação item a item)

1. Lista "Decisões que tomei" no fim de uma execução autônoma, cada uma com o custo se estiver errada
   (superpowers `final-review.md`). Harness pessoal, `durable-delivery`. Custo: ~2 linhas. Recomendado.
2. Onda final de correção com um único corretor recebendo a lista completa de achados, não um por achado
   (superpowers relata onda por achado custando mais que todas as tarefas). Harness pessoal, `swarm-orchestration`.
   Custo: 1 linha. Recomendado.
3. Pacote de revisão em arquivo (`git log --oneline`, `--stat`, `diff -U10` de BASE..HEAD num arquivo; revisor lê uma
   vez, não reexecuta testes já rodados, só sai do diff por risco nomeado). Core (`code-reviewer`, `plan-reviewer`).
   Só com A/B de custo antes (regra de merge com ganho medido). Experimento, não adoção direta.
4. Post-mortem de sessão (diagnosing-superpowers: analistas paralelos, todo achado cita `path:line`). Adiar: 7
   analistas é caro; só se o dono quiser forense de sessões do harness.

Rejeitados: bootstrap por requisição, brainstorming, SDD com revisão por tarefa, e as skills já cobertas acima.

## Execução do plano de juízes (2026-12-02)

Plano: `~/.nycode/agent/plans/2026-12-02-01a23815.md` (T2). Artefatos em `/tmp/superpowers-judges/` (manifesto, briefs,
saídas JSON dos juízes, scripts de cobertura e contagem). Commit julgado: `22f0b463e7a5e579904dd6211a520321035526f7`,
236 arquivos rastreados, 6 fatias: S1 30 arquivos/4505 linhas, S2 50/6403, S3 46/5477, S4 31/8734, S5 22/5850,
S6 57/5945 (2 binários: os PNG de `assets/`).

## Progresso

- [x] 1. Manifesto de cobertura por fatia
- [x] 2. Rubrica e briefs cegos
- [x] 3. Juízes das fatias S1 e S2
- [x] 4. Juízes das fatias S3 e S4
- [x] 5. Juízes das fatias S5 e S6
- [x] 6. Checagem de cobertura e citações
- [x] 7. Consolidar candidatos
- [x] 8. Painel de 3 juízes cegos
- [x] 9. Registrar a decisão em /docs
- [x] 10. Revisão da execução do plano
- [x] 11. Captura no IA-Brain

## Surpresas

- 2026-12-02: a resposta paralela dos 4 primeiros juízes (164 KB) chegou truncada e o transcript do filho também corta o
  texto final (~20 KB). Só S1-A foi recuperado inteiro. S1-B, S2-A e S2-B rodaram de novo com o brief corrigido: o juiz
  grava o JSON em `/tmp/superpowers-judges/out/<fatia>-<juiz>.json` via bash (única escrita autorizada) e responde só
  `written <bytes> valid`. Custo perdido: ~US$ 2,04 (3 execuções). O esforço pedido (`high`) foi limitado a `medium`
  pelo esforço da sessão; modelo roteado: `anthropic/claude-sonnet-5-5` para todos os juízes, então a independência é
  de contexto e de lente, não de família de modelo.

## Veredito dos juízes

Decisão: **nada do superpowers entra no Core nem no harness pessoal.** Dos 150 candidatos consolidados, 149 saíram
REJEITAR no painel de 3 juízes cegos (maioria de 3; empate = REJEITAR); o 150º, C11, juntava 10 ideias e foi
revotado desmembrado (C11a OPCIONAL, C11b–C11j REJEITAR). Votos e razões de cada juiz, candidato a candidato:
[superpowers-2026-12-02-votos.md](superpowers-2026-12-02-votos.md). O único veredito não negativo veio dessa revotação: C11a, os scripts de handoff por arquivo (`task-brief`, `review-package` com guarda de
ancestral), saiu OPCIONAL por 2 a 1, com confiança 50 e a razão "benefício não medido; o `code-reviewer` do nycode já
busca o diff sozinho". OPCIONAL não pede ação: só seria embarcado desligado, e nada consome isso hoje.

Votos divididos (2 a 1, todos REJEITAR): C03 visual companion (um OPCIONAL), C16 bloco Consumes/Produces nas tarefas do
plano (um PESSOAL, confiança 45), C57 writing-skills (um OPCIONAL), C145 cenários de pressão do systematic-debugging (um
OPCIONAL). Os demais 146 foram 3 a 0; C11b–C11j, 3 a 0.

Razões recorrentes do painel: peça já coberta (`diagnose`, `tdd`, `pr-review`, `swarm-orchestration`,
`durable-delivery`, `agent-systems`, `plan-workflow`); conflito com regras do dono (nunca perguntar, verificar uma vez,
2 rodadas de correção, proibição de remoção recursiva forçada); custo sem ganho medido (Krupa 1,33×, OrcaBot +24% por
problema).

Achados de segurança relevantes (24 no total, todos com citação conferida pelo script): o servidor do visual companion
carrega por padrão uma imagem de `primeradiant.com` com a versão na URL (`server.cjs:106`) e roda
`BRAINSTORM_OPEN_CMD` via shell (`server.cjs:538`); `using-git-worktrees` roda `npm install`/`cargo build` sozinho num
checkout novo; `final-review.md:45` manda remover recursivamente e à força um caminho montado pelo agente; os testes de
gatilho rodam `claude` com `--dangerously-skip-permissions` e copiam o `~/.claude/CLAUDE.md` real para `/tmp`;
`sync-to-codex-plugin.sh` faz `rsync --delete`, push e PR num fork fixo. Reforçam o REJEITAR; nada foi instalado.

### Cobertura

- 12 juízes de fatia (2 por fatia, lentes diferentes: `agent-systems-auditor` qualidade e evidência; `code-reviewer`
  encaixe e custo de adoção) leram 236/236 arquivos (36.914 linhas de texto, 2 PNG conferidos por tipo); cada fatia
  100% pelos dois juízes (`manifest.py --coverage` e `verify.py --strict` verdes).
- Citações: 1.201 válidas, 24 inválidas (linha além do fim do arquivo); 284 candidatos brutos, 12 descartados por
  citação inválida (todos REJEITAR na fatia), 272 consolidados em 150 por sobreposição de faixa de linhas.
- Painel: 3 × 150 votos, nenhum ausente; revotação de C11 desmembrado (10 ideias), 3 × 10 votos.
- 21 execuções de subagente, US$ 12,45 no total (inclui US$ 2,04 das 3 respostas perdidas por truncamento).

### Limites

- Independência só de contexto e de lente: todos os juízes rodaram em `anthropic/claude-sonnet-5-5`, esforço limitado a
  `medium` pelo esforço da sessão.
- O juiz 3 do painel (`general-purpose`) declarou ter aberto as linhas citadas de só 10 candidatos e dado REJEITAR
  padrão a 107; os juízes 1 e 2 deram razões citadas. Sem o voto dele, os juízes 1 e 2 concordam em REJEITAR em 147
  dos 150 (as três exceções são OPCIONAL do juiz 2, sozinho).
- A consolidação por faixa de linhas juntou 10 ideias distintas em C11; corrigido com a revotação desmembrada.
- Nenhum A/B foi rodado; o critério (d) do Core segue não medido para todos os candidatos.

### Divergências com a síntese anterior

A síntese do início deste registro recomendava 4 itens; o painel cego decidiu diferente:

| Item anterior | Candidato | Veredito do painel |
|---|---|---|
| 1. Lista "Decisões que tomei" com custo se errada (pessoal) | C19 | REJEITAR 3 a 0: decidir e registrar já é regra do dono (`AGENTS.md`); o acréscimo não tem ganho medido |
| 2. Corretor único na onda final (pessoal) | C11c, C11i | REJEITAR 3 a 0: os juízes leram cobertura suficiente em `swarm-orchestration` (`SKILL.md:75-76`, "Batch micro edits into one swarm-worker lane"); a regra explícita de um corretor para a lista final não está escrita lá, e os três disseram que é "uma linha" se o dono quiser |
| 3. Pacote de revisão em arquivo (Core, com A/B) | C11a | OPCIONAL 2 a 1, confiança 50: benefício não medido; o revisor do nycode já busca o diff |
| 4. Post-mortem de sessão (adiar) | C108 | REJEITAR 3 a 0: feito para triagem de bugs do superpowers; os gates de aprovação conflitam com nunca perguntar |

Conclusão: o veredito final segue o painel. Nenhuma mudança é aplicada; qualquer item só entra com aprovação
explícita do dono, item a item.
