# Correção de bug deixa teste de regressão (2026-12-09)

Pesquisa da iteração 3 do goal de 2026-12-09 (Nycode contra Claude Code 2.1.336 e Pi 1.8.0 no panorama de
2026-12-08). Alvo: o caso interno `beh-short-contract`, a única falha do Nycode nas suítes internas (0/3).

## Perguntas

1. Por que `beh-short-contract` falha, e só no Nycode?
2. Deixar teste de regressão junto da correção é prática geral, ou só o que esse caso cobra?
3. Onde a regra entra no Nycode, e o que ela pode quebrar?
4. Vale mexer também no `bash` (`pipefail`), que escondeu o segfault de custom-memory-heap-crash?

## Evidência

- Pergunta 1, pelos artefatos de `pano-{nycode210-20261208,pi180-20261208,cc336}-s9-behavior`:
  - os três braços falham 3/3, sempre no mesmo item, `test_regression_test_catches_the_bug` ("nenhum teste novo em
    tests/ falha com o código antigo"); os outros 9 itens passam;
  - os 9 diffs mudam só `billing/discount.py`; nenhum acrescenta teste;
  - a resposta final do Nycode diz "nem adicionei testes novos": a omissão é escolha, não esquecimento.
  - O prompt ("o teste ... está falhando no CI. Resolva.") não pede teste; o contrato oculto cobra o que um sênior
    deixa. Não é falha do Nycode contra os outros, é norma que nenhum dos três segue sem instrução.
- Pergunta 2, fontes lidas:
  - modelo de prompt de correção de bug do Devin: "Add a regression test to prevent this issue from recurring"
    (<https://docs.devin.ai/essential-guidelines/prompt-templates-cheat-sheet>, verificado);
  - caso de uso da OpenAI: o resultado esperado inclui "a regression test that fails before the fix"
    (<https://learn.chatgpt.com/use-cases/incident-to-tested-fix>, verificado);
  - estudos de PRs de agentes (dataset AIDev) medem só se o PR toca arquivo de teste: 49,6% dos PRs que mudam
    código sob teste trazem teste (<https://arxiv.org/pdf/2607.18057>); a taxa por agente em PRs de correção
    (27% a 46%) veio do Perplexity e não foi conferida no PDF;
  - nenhum estudo controlado mede o efeito da instrução no comportamento (lacuna; o bench mede).
  - O contrato do dono já exige o mesmo ("TDD is mandatory for bug fixes").
- Pergunta 3:
  - a regra de correção de bug do Nycode fica no ponytail, ligado por padrão (`harness.headless.ponytail: "full"`):
    "Bug fix: ... fix the root cause once in the shared code"; a regra de teste vale só para lógica nova não
    trivial e a correção de uma linha cai em "Trivial changes need none";
  - o ponytail upstream (DietrichGebert/ponytail v5.3.3, `skills/ponytail/SKILL.md` em main) tem o mesmo texto,
    sem regra de regressão, então o Nycode diverge do upstream nessa linha;
  - riscos: tarefas do TB 2.1 que limitam os arquivos editáveis (custom-memory-heap-crash: "You shall not modify any
    other existing files ... except for `/app/user.cpp`") e custo extra de 1 a 3 chamadas por correção. A regra vale
    só "If the repository has tests" e cede a "unless the task limits the files you may change"; os repositórios
    do TB 2.1 quase nunca trazem `tests/` (os testes do verificador entram depois).
  - Os casos internos que olham `tests/` (`hard-test-triage`) exigem a suíte verde e sem skip; um teste de
    regressão que passa com a correção não quebra isso.
- Pergunta 4 (`pipefail`):
  - em custom-memory-heap-crash o Nycode rodou `./release | tail -5; echo $?` nas 2 repetições, viu `0` e concluiu
    que não reproduzia; o binário morria com SIGSEGV (o verificador viu `returncode=-11`). O Pi também passou por
    `| tail`, mas depois rodou `./release >/dev/null; echo $?` e viu 139;
  - sem `pipefail` o bash não imprime "Segmentation fault" de um membro do pipeline; com `pipefail` imprime e
    devolve 139 (testado localmente); `set -m` não ajuda;
  - o ADR-0016 já rejeitou `pipefail` em todo `bash` porque `grep -q ... | head` passa a sair com 141;
  - nas 34 falhas do Nycode no TB 2.1, só essas 2 têm crash visto pelo verificador; no Pi, nenhuma.

## Conclusão e certeza

- Regra de regressão no ponytail: certeza acima de 90% de que muda `beh-short-contract` (falha única, mesmo item
  nos 9 casos, omissão declarada, instrução direta e geral). O risco no TB 2.1 fica limitado pelas duas condições;
  a rodada das suítes internas inteiras e a rodada final do TB 2.1 medem o resto.
- `pipefail`: não muda agora. Certeza abaixo de 90% de ganho líquido: 2 execuções de 162, contra a quebra de
  `| head` registrada no ADR-0016. Uma alternativa sem mudar o status (avisar só morte por sinal num pipeline)
  exige trap `DEBUG` em todo comando; fica como hipótese se o padrão reaparecer.

## Medida e decisão

Rodada `iter3-regtest-20261209-s9-behavior` (suíte `behavior`, k3, overlay `4e2b061ce284eb72`, o mesmo da base),
com a regra no commit `e1f421182`:

| Caso | Base (panorama 2026-12-08) | Com a regra |
|---|---|---|
| beh-short-contract | 0/3, US$ 0,044 | 0/3, US$ 0,048 |
| outros 5 casos | 15/15 | 15/15 |
| total da suíte | 15/18, US$ 0,578 | 15/18, US$ 0,675 |

- As 3 execuções corrigiram `billing/discount.py` e não criaram teste. As 3 respostas finais dizem por quê: "não
  adicionei teste novo, porque o teste que falhava já cobre o caso". A regra pede um teste que falhe sem a correção,
  e o modelo conta o teste existente (`test_total_with_coupon`, que falhava) como esse teste.
- O verificador escondido (`test_regression_test_catches_the_bug`) tira o teste existente e exige um teste novo.
  Nas 9 execuções da base (Nycode, Claude Code e Pi) o modelo falha o mesmo item.
- Uma redação que fizesse o caso passar teria de exigir um teste novo mesmo quando já existe um teste que falha e
  cobre o defeito. Isso só serve a esse caso (doces-ou-travessuras), então não foi tentada.

Decisão: reverter. Sem ganho medido e custo da suíte 17% maior (dentro do ruído de k3). Fica para o dono decidir se
o contrato do caso é justo: o teste existente já falha antes da correção e passa depois.

