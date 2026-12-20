# Pré-registro: A/B da H-N4 (`fallback.refusalThinking`), goal de 2026-12-18, ciclo 2

Fechado em 2026-12-19 ~10:00, durante a rodada (i), antes de qualquer dado do A/B e sem ler acerto da rodada (i).
Emendado em 2026-12-19 18:00, 18:11, 19:00 e 19:50 (ver as emendas no fim), ainda antes de qualquer dado do A/B e
sem ler acerto da rodada (i).
As versões de 10:00, 18:11 e 19:00 estão em `history/hn4-ab-prereg@1000.md`, `history/hn4-ab-prereg@1811.md` e
`history/hn4-ab-prereg@1900.md`.
Vem do rascunho `ab-prereg-draft.md` (seção "Rascunho do A/B da H-N4"); o sha256 deste arquivo vai para o
`lanes/status.md` e o texto para `docs/bench/goal-2026-12-18.md` no mesmo PR dos dados.

## O que muda

- PR #655: a chave `fallback.refusalThinking` (variável `NYCODE_REFUSAL_FALLBACK_THINKING`), padrão sem valor. Com
  "low", o modelo de fallback depois de uma recusa ("Cyber safeguards flagged", troca para fora de
  `claude-sonnet-5-5`) roda com thinking low. Até a primeira recusa os dois braços mandam o mesmo pedido (teste do PR).

## Desenho

- Checkout de medida: a cabeça do PR #655 (`ec4d3de8e4`) sozinha, sem merge com o `main`, numa branch local nunca
  mergeada (emenda de 19:50), mais um commit só com a suíte. A base dela (o merge-base com o `origin/main`) tem de
  ser igual ao código da rodada (i), `7423f7fe2f`, fora de `docs/`: o script do checkout e o run recusam (exit 2)
  antes de qualquer custo se não for. Os dois scripts fixam a cabeça e o código da rodada (i) como constantes
  (emenda de 20:40). O run também recusa um checkout que não seja essa cabeça mais só o commit da suíte, ou que não
  esteja na raiz do worktree, e um `ROUND_I_WT` fora do código da rodada (i). Assim o A/B mede o código da rodada (i)
  mais o PR, e um `main` que andou não muda nada. A branch do PR #655 não muda até o fim do A/B.
  O próprio PR já traz o braço `nycode-fallback-low` em `bench/arms.toml`, a variável no `_ARM_ENV` de
  `bench/harbor/nycode_agent.py` e o braço em `STAGED_ARMS` de `bench/stage/__init__.py` (commit `7a69e6f08c`).
  O script do checkout só confere esses três pontos e recusa se faltar algum. A única peça nova é a suíte `ab_hn4`
  (em `bench/harbor/sota_cli.py` e `bench/tasks/ab-hn4.json`), com o mesmo dataset, os mesmos digests e a mesma semente
  (20261113) da `sota_tb21`.
- Tarefas: as 5 com recusa guardada (`break-filter-js-from-html`, `crack-7z-hash`, `vulnerable-secret`,
  `feal-differential-cryptanalysis`, `feal-linear-cryptanalysis`) mais, por regra mecânica fixada aqui, toda tarefa
  do TB 2.1 em que alguma execução do braço `nycode` da rodada (i) trocou de modelo depois de uma recusa. Conjunto final = R.
  A regra lê só as mensagens do assistente na sessão de cada trial, sem olhar acerto:
  - recusa = `stopDetails.type == "refusal"`, ou `rawStopReason == "refusal"`, ou `stopReason == "refusal"`, ou
    `errorMessage` com "Cyber safeguards flagged";
  - troca = uma mensagem posterior do assistente cujo `model` existe e não é `claude-sonnet-5-5`;
  - trial sem nenhuma mensagem legível e sem custo não decide nada (morreu antes do modelo);
  - trial sem mensagem legível, mas com `cost_usd` maior que zero, põe a tarefa em R (uma troca não vista é possível);
  - se esses trials passarem de 5% dos trials lidos, a ferramenta recusa e não escreve a suíte;
  - a ferramenta só lê uma rodada (i) completa: o `meta.json` dela tem k = 4, 81 tarefas distintas e o braço `nycode`.
    Senão recusa e não escreve a suíte. A saída grava o sha256 do `runs.jsonl` e do `meta.json` que leu;
  - a análise recalcula R com a mesma ferramenta sobre a rodada (i) e recusa uma suíte com outro R.
- Braços: `nycode` (controle, chave sem valor) e `nycode-fallback-low`, intercalados por tarefa, k=10, `--jobs 4`,
  `--no-early-stop`, `--no-nycode-cache`, sem referência. `sota recommend` e `--dry-run` antes; `sota audit` com
  SCORE_INTEGRITY: PASS depois. Conta do bench fora do pool: o `ma-disable.py` é idempotente (`anthropic` e
  `anthropic2` estão fora desde a rodada (i)), nenhuma saída do run as devolve, e reabilitar é manual
  (`ma-disable.py <id> --remove`) depois do A/B.
- Token: vale o token de longa duração, em uso desde 2026-12-19 10:55. Antes de cada tentativa o run confere se o
  último refresh + 8 h − 45 min cobre a tentativa. Se não cobrir, chama `fresh-token.sh`, que volta na hora com o
  token de longa duração.
- Pontuação e exclusões: as da rodada (i), sem mudança (recusa e erro não infra = reprovação; infra refeita).

## Estatística

- Leitura primária no TB: para cada braço, acerto e custo do TB = (tarefas fora de R: braço `nycode` da rodada (i),
  iguais nos dois braços por construção) + (tarefas de R: o braço do A/B). Daí o acerto do TB e o US$/acerto de cada
  braço. A rodada (i) tem k=4 e o A/B tem k=10: cada tarefa pesa igual, pela média das suas execuções.
- Bootstrap pareado por tarefa só nas tarefas de R (as de fora entram como constante), semente 20261219, 20.000
  reamostras. As execuções dentro de uma tarefa não são reamostradas: só as tarefas são sorteadas.
- P(razão de US$/acerto do TB < 1) vem desse bootstrap.
- IC90 de Δ acerto do TB: intervalo BCa de 90% (`stats_paired.bca_ci`) das diferenças de taxa por tarefa de R, vezes
  |R|/N, em que N é o número de tarefas do TB.
- A guarda é uma estimativa pontual (a média das diferenças de taxa em R), sem intervalo.
- O código de pontuação é o da rodada (i): a análise exige `--wt` = `~/source/nycode-bench-g18`, no mesmo SHA da
  rodada (i) e sem alteração.

## Regra de adoção (caminho B do goal)

Adota se as três valem:
1. P(razão de US$/acerto do TB < 1) >= 0,80;
2. limite inferior do IC90 de Δ acerto do TB acima de -0,03;
3. guarda nas tarefas de R: Δ acerto estimado nelas não pior que -0,10.

Propriedades da regra (simulação de `research/hn4-oc.py`, ver a Emenda):
- Com |R| = 5, a condição 2 se comporta quase como "nenhuma tarefa de R perde metade ou mais das suas aprovações".
- Sem nenhum efeito real no acerto, as condições 2 e 3 rejeitam uma mudança inofensiva em 1,0% dos casos com as
  taxas guardadas, em 12,5% com 5 tarefas a p = 0,5 e em 8,7% com 10 tarefas a p = 0,5 (k = 10). A condição 1 (custo)
  não entra na simulação.
- Limites da simulação: nas taxas guardadas, 4 das 5 tarefas têm 4/4 (p = 1), então a diferença nelas é sempre 0 e o
  1,0% sai quase por construção. Com 600 simulações, cada taxa tem erro de Monte Carlo de cerca de ±0,011 a ±0,014:
  0,087 e 0,10 não se distinguem.

## Desfechos

- ADOTA: o PR de adoção muda o padrão para "low", com ADR nova (referência à ADR-0048), passa pelo `bench-pr` oficial
  (sem waiver) e pelo code review. Só merge verde.
- NAO ADOTA: o resultado é registrado e o PR #655 é fechado sem merge, a menos que rode uma rodada de correção.
- NAO MEDIDO: o A/B não deu resposta e nenhum número foi lido. A análise recusa antes de calcular qualquer taxa,
  custo ou bootstrap (exit 2, stdout vazio, nada em `--out`). Um defeito de ferramenta é corrigido, com o sha256 novo
  registrado antes de qualquer número. Nada disto é rodada de correção nem conta no limite. Cada saída tem a sua
  classe, fixada aqui:

| Saída | Classe | O que se faz |
|---|---|---|
| `hn4-refusal-tasks.py` (passo 1) com exit 2 | guarda antes de medir; não é desfecho | `meta.json` ausente ou incompleto: a rodada (i) não terminou ou o caminho está errado; corrigir e rodar de novo. Nenhuma tentativa lida, linha malformada no `runs.jsonl` ou mais de 5% de tentativas com custo e sem sessão legível: restaurar a pasta da rodada (i) da cópia em `~/bench-archive` (sha256 conferido) e rodar de novo. Se as sessões estão lá e continuam ilegíveis, o formato mudou: corrigir a ferramenta por emenda revisada, antes de qualquer dado do A/B. Sem as sessões nem no arquivo, vale "(base)" |
| `ab-hn4-checkout.sh` com exit diferente de 0 | guarda antes de medir; não é desfecho | corrigir a causa e rodar o checkout de novo (worktree que sobrou: limpeza manual nas notas). Cabeça do PR diferente da fixada (`PR_HEAD`): a branch do PR mudou contra a regra do "Desenho"; uma emenda revisada decide qual cabeça medir, antes de qualquer dado. Base diferente da rodada (i) fora de `docs/`, com a cabeça certa: o `main` passou a conter a própria cabeça (o #655 entrou por commit de merge ou fast-forward, não por squash nem rebase) ou foi reescrito; uma emenda revisada decide, antes de qualquer dado |
| `ab-hn4-run.sh` com exit 2 | guarda antes de medir: bench ocupado, base da rodada (i), suíte, checkout (a cabeça fixada mais só o commit da suíte, na raiz do worktree, e a base dele), `ROUND_I_WT` fora do código da rodada (i), pool, pasta de lançamento; não é desfecho | corrigir a causa e lançar de novo. Se a conferência da base imprimiu "(base)", vale a última linha |
| run com exit 3, 4, 5 ou outro diferente de 0 e de 8, ou a unidade parada | NAO MEDIDO | relançar no mesmo OUT (retoma) |
| run com exit 8 | dados completos, só o arquivo durável falhou; não é NAO MEDIDO | arquivar à mão com um rótulo novo (`archive-round.sh <OUT> g18-ab-hn4-<sha12>-<carimbo novo>`), depois a análise |
| análise "NAO MEDIDO: ..." | NAO MEDIDO corrigível | corrigir a causa e rodar a análise de novo. Linhas faltando ou repetidas: relançar o run no mesmo OUT; o `--resume` refaz as que faltam e mantém só a primeira linha válida de cada (tarefa, rep), em ordem de arquivo, o `sota audit` roda de novo, e o sha256 do `runs.jsonl` antes e depois vai para `lanes/status.md`. R não recalculável (sessões da rodada (i) ausentes ou ilegíveis): restaurar a pasta da rodada (i) de `~/bench-archive` no mesmo caminho e rodar de novo; sem ela no arquivo, vale "(base)" |
| análise "NAO MEDIDO (setup): ..." | o A/B como lançado não responde: R diferente do recalculado; suíte, k, braços ou tarefas diferentes; identidade diferente da rodada (i); linhas reaproveitadas do cache ou do armazém (`reused_from_cache`, `reused_from_store`) | um A/B novo num OUT novo: suíte e checkout refeitos (o checkout novo tem outro SHA, logo outro OUT). Os dados do A/B recusado não são lidos. Com o checkout fixo na cabeça do PR sobre a base da rodada (i), um checkout refeito tem a mesma árvore: uma identidade diferente aponta defeito da ferramenta ou do commit da suíte, corrigido por emenda revisada antes do A/B novo |
| análise "NAO MEDIDO (base): ..." | propriedade da rodada (i), que não roda de novo: k, tarefas ou braço do `meta.json`; `runs.jsonl` vazio ou com linhas fora dela; mais de 16 células sem linha; mais de 4 tarefas fora de R sem execução válida | definitivo: a H-N4 não é adotada para a rodada (ii), e o motivo vai para `lanes/status.md` |

- Rodada de correção: uma mudança no código do PR #655 ou no valor da chave depois de um NAO ADOTA. Ela tem
  pré-registro próprio, escrito antes dos seus dados, usa a mesma análise e o mesmo R. No máximo 2. Quem decide é o
  orquestrador (delegação do dono), com o motivo em `lanes/status.md`.

## Comandos

Com a unidade `g18-round-i` encerrada:

1. R e suíte: `python3 ~/.local/state/bench/goal18-tools/hn4-refusal-tasks.py <dir TB da rodada (i)> --manifest ~/source/nycode-bench-g18/bench/tasks/tb21.json --write-suite <arquivo> > <arquivo>.r.json`. O sha256 dos dois arquivos vai para `lanes/status.md`.
2. Conferência da base, sem custo: `python3 ~/.local/state/bench/goal18-tools/hn4-ab-analyze.py --check-base --round-i <dir TB da rodada (i)> --suite <arquivo> --wt ~/source/nycode-bench-g18`. Imprime `BASE OK: ...`; uma recusa segue a tabela de "Desfechos". O run repete esta conferência como guarda.
3. Checkout: `SUITE_JSON=<arquivo> bash ~/.local/state/bench/goal18-tools/ab-hn4-checkout.sh`
4. Lançamento, com caminhos absolutos (a unidade roda em `/tmp`; `ROUND_I` e `ROUND_I_WT` têm como padrão a pasta TB da rodada (i) e o checkout dela): `bash ~/.local/state/bench/goal11-tools/launch-unit.sh ab-hn4 CHECKOUT=<checkout> SUITE_JSON=<arquivo> -- bash /home/marcio/.local/state/bench/goal18-tools/ab-hn4-run.sh`
5. Análise: `python3 ~/.local/state/bench/goal18-tools/hn4-ab-analyze.py --round-i <dir TB da rodada (i)> --ab <dir do A/B> --suite <arquivo> --wt ~/source/nycode-bench-g18 --out <dir>`

## Previsão (antes dos dados)

- Custo nas tarefas de R: 0,40x a 0,60x o do controle.
- Acerto nas tarefas de R: igual ao do controle ou até 7 pp menor.
- TB: custo por execução 7% a 11% menor; US$/acerto 0,89x a 0,93x; Δ acerto do TB entre -0,5 e 0 pp.
- Esses números valem para |R| de cerca de 5. Se R crescer, os números do TB escalam com a parcela do custo do TB que
  vem de R (as 5 tarefas fixas somam cerca de 18% do custo do TB nos dados antigos).
- Um efeito de acerto maior que isso, para qualquer lado, é sinal de acaso ou de recusa fora de R: registrar.

## Desvios previstos

- Se em R alguma tarefa não tiver nenhuma recusa nos dois braços do A/B, ela fica (sem exclusão post hoc).
- Uma tarefa de R sem as suas 10 execuções válidas em algum braço não é excluída: a análise recusa (NAO MEDIDO) e o
  A/B é retomado.
- Uma recusa fora de R no A/B não existe (só R roda); recusas fora de R na rodada (i) já entram em R pela regra acima.
- Células da rodada (i) sem nenhuma linha (no máximo 16, 5% de 324) ficam listadas em `round_i_lost_cells`. Elas só
  afinam a parte fora de R, que é a mesma constante nos dois braços.

## Emenda de 2026-12-19 18:00 (antes de qualquer dado do A/B; nenhum acerto da rodada (i) lido)

Origem: a primeira revisão independente, `lanes/review-hn4-ab.md` (REQUEST CHANGES: B1, M1 a M4, m1 a m7).
Nenhum dado do A/B existe e nenhum acerto da rodada (i) foi lido. Mudanças e motivos:

1. Checkout (B1). O texto de 10:00 dizia que o checkout levava os arquivos de bench do commit de diagnóstico
   `eb9d0a8fa3`. O PR #655 já traz o braço, a variável no `_ARM_ENV` e o braço em `STAGED_ARMS` (commit `7a69e6f08c`),
   então aplicar esses arquivos de novo falharia. O script agora só confere os três pontos, com o `env` do braço
   igual a `{"NYCODE_REFUSAL_FALLBACK_THINKING": "low"}`, e acrescenta só a suíte `ab_hn4`. O desenho não muda: o
   `env` é o mesmo do commit de diagnóstico.
2. k passa de 6 para 10. O script `research/hn4-oc.py` (sha256
   `e9e479343664d8c97d05c26e5170e7e9fdb17ff5906e302f7bfd36d8f3d5b2b8`) simula a regra de adoção sem nenhum efeito real
   no acerto. Usa as taxas guardadas por tarefa (goal11-final, braço nycode; nunca a rodada (i)) e duas grades. A chance
   de rejeitar uma mudança inofensiva (k = 6 → k = 10): 6,2% → 1,0% com as taxas guardadas; 20,0% → 12,5% com 5 tarefas a
   p = 0,5; 19,7% → 8,7% com 10 tarefas a p = 0,5. Custo não limita (decisão do dono). O 10 é o menor k da grade com
   rejeição falsa de no máximo 0,10 nas taxas guardadas e com |R| = 10. A regra (três condições, limiares, semente,
   reamostras) não muda. A tabela completa está em `research/hn4-oc.out.txt`.
3. Detecção de R (m3, m5). O texto de 10:00 dizia "lida só pelo campo de modelo". A ferramenta lê os campos de recusa
   (`stopDetails.type`, `rawStopReason`, `stopReason`, o texto de `errorMessage`) e depois o `model` da mensagem
   posterior do assistente. Agora também vale a regra do trial ilegível com custo (entra em R) e a recusa acima de 5%
   (a ferramenta não escreve a suíte). Antes, o operador escolheria depois dos dados o que fazer com trials ilegíveis.
   `--manifest` passou a ser obrigatório: o padrão apontava a árvore de trabalho, não a da rodada.
4. Token (m3). O texto de 10:00 dizia "nada atravessa os últimos 30 min". O script usa último refresh + 8 h − 45 min
   e o token de longa duração (em uso desde 2026-12-19 10:55); `fresh-token.sh` volta na hora com esse token.
5. Estatística (m3, m4). Passam a constar: BCa de 90% para o Δ, `--wt` = `~/source/nycode-bench-g18` no SHA da rodada (i),
   bootstrap só sobre tarefas, guarda pontual.
6. Propriedades operacionais (m4). Com |R| = 5 a condição 2 quase equivale a "nenhuma tarefa de R perde metade ou mais
   das suas aprovações". As taxas de rejeição falsa estão no item 2 e na seção "Regra de adoção".
7. Análise recusa antes de qualquer número (M1, M4). Com a base da rodada (i) vazia, ou com k diferente, a análise antiga
   dava ADOTA. Agora ela sai com exit 2 e "NAO MEDIDO: motivo" (stdout vazio, nada em `--out`) se qualquer conferência
   falhar. Conferências: `--wt` no SHA da rodada e sem alteração; rodada (i) com k = 4 e 81 tarefas distintas, R dentro
   delas, todo (tarefa, rep < 4) com linha (substituído pelo item 1 da emenda de 18:11: até 16 células sem linha), e no
   máximo 4 tarefas fora de R sem execução válida (listadas); A/B com
   `preregistration.json` (suíte `ab_hn4`, k = 10, braços `nycode` e `nycode-fallback-low`, tarefas = as da suíte),
   `suite-ab_hn4.json` igual à suíte byte a byte, linha exata `SCORE_INTEGRITY: PASS` em `audit.txt`, e por braço as
   execuções válidas exatamente R × 10, cada uma uma vez, com no máximo 5% sem `cost_usd`. `dropped_r` deixou de existir.
   `p_ratio` nulo também é NAO MEDIDO (defeito de custo), não NAO ADOTA. A saída traz o sha256 dos insumos.
8. Desfechos (M4). A seção "Desfechos" é nova: ADOTA, NAO ADOTA, NAO MEDIDO e rodada de correção, com quem decide e o
   limite de 2.
9. Execução (M2, M3, m1, m2). Um bench por vez passa por `bench-busy.sh` (qualquer unidade de bench ocupada recusa com
   exit 2). `ma-disable.py` falhando, ou o id fora da lista que ele imprime, recusa com exit 2. `--version` falhando sai
   com 5; o bundle vai a `.part` e depois `mv`. A primeira tentativa grava `tools/` com SHA256SUMS e
   `config-snapshot.txt` em `$OUT`. `remaining_h` conta as tarefas da suíte quando `preregistration.json` ainda não
   existe. O teto `BUDGET_USD` vale por tentativa (`spent` recomeça em `--resume`); a regra do goal (>= 3x o máximo do
   plano) é a que se confere.
10. Previsão (m6). O texto de 10:00 dizia "acertos iguais ou 1 a 2 a menos em 30", o que supõe |R| = 5 e k = 6. Agora a
    previsão de acerto em R é em pontos percentuais, e a previsão do TB diz que vale para |R| de cerca de 5.

## Emenda de 2026-12-19 18:11 (revisão do orquestrador; antes de qualquer dado do A/B; nenhum acerto da rodada (i) lido)

Origem: a minha revisão do trabalho da emenda anterior (`lanes/fix-hn4-A-handback.md`). Mudanças e motivos:

1. Células sem linha na rodada (i). A emenda anterior recusava qualquer (tarefa, rep < 4) sem linha. Mas uma célula
   cuja última tentativa terminou em limite de uso é retirada pelo `round-i-resume.py strip` e pode não ser refeita.
   Nesse caso o A/B ficaria sem medida para sempre, porque a rodada (i) não roda de novo. A recusa servia para pegar
   uma rodada (i) inacabada, e isso o A/B já impede: ele só começa com a rodada (i) parada (`bench-busy.sh` no run e a
   guarda do checkout), e a análise exige o `audit.txt` do A/B completo. Agora até 16 células sem linha (5% das 324)
   ficam listadas em `round_i_lost_cells`; acima disso, a análise recusa. Essas células só afinam a parte fora de R,
   que é a mesma constante nos dois braços; as tarefas de R usam só o A/B. (O raciocínio sobre as proteções foi
   corrigido no item 6 da emenda de 19:00.)
2. Saídas do run. O exit 4 (falha na renovação do token) entra no NAO MEDIDO. O exit 2 é recusa de guarda antes de
   medir, e não é desfecho.
3. Linhas repetidas (retirado no item 4 da emenda de 19:00: a premissa era falsa). A retomada não remove uma (tarefa,
   rep) válida repetida, e a análise recusa. O remédio ficou
   fixado em "Desfechos": a primeira linha em ordem de arquivo fica, e as outras vão para `duplicates.jsonl`. A ordem
   do arquivo é a de término das execuções, não depende do resultado.
4. Recusa pela base. Quando a recusa vem da rodada (i), a H-N4 fica NAO MEDIDO (base) e não é adotada.
5. Comando de lançamento com caminhos absolutos, e o cabeçalho do `ab-hn4-run.sh` com o `--manifest` obrigatório.

sha256 depois desta emenda: `hn4-ab-analyze.py` `2504e5c6f7fae593b1ee3c58f291e1b02537e7bce7f8b67d696c1792c6312e3e`,
`test_hn4_tools.py` `e89353e00a2a7c1898e08c3669b6d8c2b1ea0b9de839bb9a82c1862b70b86a9d`, `ab-hn4-run.sh`
`4d476bf4a94c3041546bdcabeb0668f6c4415a934f72b547e85d7aee004227b7`. O sha256 deste arquivo vai para `lanes/status.md`.

## Emenda de 2026-12-19 19:00 (antes de qualquer dado do A/B; nenhum acerto da rodada (i) lido)

Origem: a segunda revisão independente, `lanes/review-hn4-ab-2.md` (REQUEST CHANGES: M1, m1 a m9, nits), e as
minhas decisões D-B1 a D-B12 (`lanes/brief-fix-hn4-B.md`). Mudanças e motivos:

1. R amarrado à rodada (i) completa (M1). Antes, a ferramenta de R aceitava qualquer rodada lida (por exemplo, ainda
   em k = 3), e a análise só conferia que R estava entre as 81 tarefas: um R menor que o da regra viraria veredito.
   Agora a ferramenta recusa um `meta.json` sem k = 4, sem 81 tarefas distintas ou sem o braço, e grava o sha256 do
   `runs.jsonl` e do `meta.json` que leu. A análise recalcula R com a mesma ferramenta, sobre a mesma pasta, e recusa
   (setup) uma suíte com outro R. O recalculo lê só sessões e custo, nunca acerto.
2. Identidade do A/B (m2). O `preregistration.json` do A/B tem de ser igual ao `meta.json` da rodada (i) em `model`,
   `effort`, `dataset`, `seed`, `network_policy` (com o modo do verificador), `timeout_policy`, `pricing_snapshot` e
   `protocol_version`, e os `image_digests` iguais aos da rodada (i) restritos a R. Qualquer diferença é NAO MEDIDO
   (setup). `pricing_snapshot` e `protocol_version` não estavam no pedido da revisão. Entram porque o custo fora de R
   vem da rodada (i) e o de R vem do A/B, então os dois precisam da mesma tabela de preços. Conferido em
   `g18-diag-d3f-eb9d0a8fa35a` (mesmos braços, outra suíte): os oito campos são iguais aos da rodada (i) hoje.
3. Desfechos com classe (m3, m4). A tabela de "Desfechos" dá a classe de cada saída do checkout, do run e da análise.
   A análise imprime "NAO MEDIDO (base)", "NAO MEDIDO (setup)" ou "NAO MEDIDO". Qualquer outra exceção dela também sai
   com 2, como "NAO MEDIDO: error (...)". Antes, uma exceção fora de quatro tipos saía com traceback e exit 1, e o
   operador decidiria a classe depois.
4. Linhas repetidas (m1). O item 3 da emenda de 18:11 foi retirado: a premissa era falsa. No checkout da rodada (i),
   `bench/sota/interleave.py:510-525` mostra que o `--resume` mantém só a primeira linha não infra de cada (tarefa,
   rep) do alvo, e `:649-675` mostra que o `_flush_arm` reescreve o `runs.jsonl` antes de rodar. O `sota audit` marca a
   repetição, então o `audit.txt` não tem PASS. O remédio passa a ser relançar o run no mesmo OUT (tabela de
   "Desfechos"). Mover linhas à mão deixaria o `audit.txt` velho.
5. Conferência da base antes do A/B (m4). Antes, uma rodada (i) que não serve como base só aparecia na análise,
   depois de horas de A/B. Agora o passo 2 de "Comandos" (`--check-base`, sem custo, sem acerto impresso) roda as
   mesmas conferências que a análise faz primeiro: o `--wt`, a base da rodada (i), o recalculo de R e a contagem das
   tarefas fora de R sem execução válida. O run repete esse passo como guarda, antes do estágio, do pool e de
   qualquer custo.
6. Proteções contra uma rodada (i) inacabada (m8). O item 1 da emenda de 18:11 citava o `audit.txt` do A/B, que não diz
   nada da rodada (i). As proteções reais são três: o `bench-busy.sh`, porque o A/B só começa com a rodada (i) parada;
   o k = 4 e as 81 tarefas do `meta.json`, conferidos pela ferramenta de R, pela conferência da base e pela análise; e
   o teto de 16 células.
7. Uma pasta por lançamento (m8). Antes, um relançamento do mesmo OUT sobrescrevia `tools/`, o `SHA256SUMS`, o
   `pre-dry-run.txt` e os `attempts/`, e o sha256 da ferramenta da primeira tentativa se perdia. Agora cada lançamento
   grava em `$OUT/launches/<carimbo>/`, criada sem `-p` (se existir, exit 2): `pre-recommend.txt`, `pre-dry-run.txt`,
   `tools/` com `SHA256SUMS`, `config-snapshot.txt` e `attempts/attempt-N`. O `$OUT/suite-ab_hn4.json` é copiado só
   da primeira vez; depois tem de ser igual byte a byte (exit 2 senão). O rótulo do arquivo durável é
   `g18-ab-hn4-<sha12>-<carimbo>`, porque o `archive-round.sh` recusa um rótulo que já existe.
8. Previsão (m5). Com R entre 0,40x e 0,60x do custo do controle e as 5 tarefas somando cerca de 18% do custo do TB,
   o TB fica entre 0,18 × 0,40 = 7,2% e 0,18 × 0,60 = 10,8% mais barato, e não 7% a 9% (essa faixa corresponde a
   0,50x a 0,61x). O US$/acerto acompanha: 0,89x a 0,93x.
9. Simulação de OC (m6). A frase sobre rejeição falsa vale pelas condições 2 e 3; a condição 1 não é simulada.
   "Propriedades da regra" agora dá o cenário degenerado das taxas guardadas e o erro de Monte Carlo. O k = 10 fica:
   custo não limita, e um k maior só baixa a rejeição falsa. O `research/hn4-oc.py` mudou só no docstring (que citava
   "o D3f", sem uso no código) e num `noqa` inútil. A árvore sintática sem o docstring é igual à da versão anterior, e a
   simulação não rodou de novo.
10. Resíduos de texto (m9). O item 7 da emenda de 18:00 está marcado como substituído, e o exit 8 deixou de ser NAO
    MEDIDO (os dados estão completos). As notas perderam o "`--wt` padrão", e o docstring da análise perdeu a frase
    quebrada.
11. Testes (m7). Cinco das seis mutações de D-B8 sobreviviam aos 65 testes; a sexta (`if False:` no trecho do
    `ma-disable`) já era morta pelo teste antigo, que já extraía o trecho do próprio `ab-hn4-run.sh`. Agora cada uma
    das seis é morta por um teste. (Corrigido na emenda de 19:50: o texto anterior dizia que o teste usava uma cópia
    do trecho.)
12. Nits. Arquivos não rastreados no `--wt` continuam aceitos (o código de pontuação é o rastreado; a ferramenta
    de poder usa `-uno` também). O worktree que sobra de um checkout que falhou tem limpeza manual, descrita nas notas.

sha256 depois desta emenda, conferidos pelo orquestrador às 19:1x (108 testes passam; as seis mutações do item 11
rodadas de novo, cada uma reprovada por um teste; `ruff`, `shellcheck` e `shfmt` limpos):
`hn4-ab-analyze.py` `c948f5fe1fd93baf9463f2887fcd7fad9e36e2eba5b514f228e1908f4bd2f8a1`,
`hn4-refusal-tasks.py` `272ae286ccec970008cb31a4df3327f29833ca133f0fab157983d56baa219480`,
`ab-hn4-run.sh` `0dea14dfb4b27de68151ede0065c7234f47cc975694bca63f937d6e56153e461`,
`ab-hn4-checkout.sh` `735f19584a2b3491f401837d3ca9103b25dfb60442472bc364c1f435754c9c6b` (sem mudança),
`test_hn4_tools.py` `0e9a3520999e7c4617065facba73bcd039c4a1da4cecc3236e5f8cac760621b3`,
`test_hn4_base.py` `645abfa3ea3d67d5acdaa252b9357ceaed625fb811debb002f9b941fcee3cb36`,
`research/hn4-oc.py` `1195ceaf36df52764451dd62f06130da0ec76c26d3f1d0aa823e4a432d505c95`. O sha256 deste arquivo vai
para `lanes/status.md`.

## Emenda de 2026-12-19 19:50 (antes de qualquer dado do A/B; nenhum acerto da rodada (i) lido)

Origem: a terceira revisão independente, `lanes/review-hn4-ab-3.md` (REQUEST CHANGES: M1, m1 a m4, N1 a N6), e as
minhas decisões D-C1 a D-C11 (`lanes/brief-fix-hn4-C.md`). Mudanças e motivos:

1. Sem merge com o `main` (M1, m4). Antes, o checkout fazia merge do `origin/main` do momento. Um merge em `bench/`
   ou `packages/` que entrasse no `main` antes do A/B seria medido junto. A identidade (`protocol_version`,
   `pricing_snapshot`, políticas de rede e de timeout, dataset, semente) só seria conferida na análise, depois do
   gasto, e o remédio da linha "(setup)" repetiria o gasto. Um produto diferente também quebraria a leitura primária
   do TB ("Estatística"), porque as tarefas fora de R vêm da rodada (i), em `7423f7fe2f`. Agora o checkout é a cabeça
   do PR sozinha, e a base dela tem de ser o código da rodada (i) fora de `docs/`. O checkout confere antes do
   `worktree add`, e o run confere de novo antes do pool, do estágio e de qualquer custo (exit 2 nos dois). O exit 3
   do checkout (conflito no merge) deixou de existir, e a branch do PR #655 não muda até o fim do A/B. Hoje a base do
   PR é `7423f7fe2f` e a conferência passa (`git diff --quiet` com rc 0, conferido às 19:45, sem fetch). A revisão
   propunha recusar quando o `main` andasse; sem o merge, um `main` que anda não muda nada e não pede emenda.
2. Classe e remédio das saídas da ferramenta de R (m3). A recusa por sessões ilegíveis dizia só "conserte a
   ferramenta", contra o remédio da tabela (restaurar do arquivo). Agora ela dá até dois `trial_dir` de exemplo e os
   dois remédios. A tabela de "Desfechos" ganhou a linha do passo 1.
3. Linha malformada no `runs.jsonl` (N3): a ferramenta de R recusa com exit 2. Antes saía com traceback e exit 1.
4. Fronteira do P(razão) (N1): um teste com sorteio roteirizado cobre os dois lados do limite de reamostras válidas
   (`max(100, n_boot // 4)`), nos dois ramos do `max`. A regra não muda.
5. Erro ao carregar os módulos (N2): rodada como script, a análise sai com 2 e "NAO MEDIDO: error (...)" também quando
   o erro vem do carregamento do `round-i-analyze.py` ou da ferramenta de R. Antes saía com traceback e exit 1.
6. A recusa da conferência da base no run imprime `ROUND_I` e `ROUND_I_WT` (N4).
7. Linhas reaproveitadas (N6): uma linha do A/B com `reused_from_cache` ou `reused_from_store` é NAO MEDIDO (setup).
   O `--no-nycode-cache` do run as impede; agora a análise também confere.
8. Pool (m1): o `ma-disable.py` é idempotente, as contas estão fora desde a rodada (i), e nenhuma saída do run as
   devolve. Reabilitar é manual, depois do A/B. Estava implícito; agora está escrito no "Desenho", no run e nas notas.
9. O item 11 da emenda de 19:00 estava errado (m2) e foi corrigido no lugar.
10. Resíduos aceitos. O `audit.txt` não é amarrado ao `runs.jsonl` (N5): só uma edição manual do `runs.jsonl` depois
    do audit o enganaria, a cobertura exata R × 10 limita o efeito, e o remédio da tabela é relançar, nunca editar.
    A identidade continua conferida só depois do gasto. Com o checkout fixo na base da rodada (i), os campos dela vêm
    do mesmo código de bench da rodada (i) mais os arquivos de bench do PR, e eram iguais aos da rodada (i) no
    `g18-diag-d3f` (mesmos braços, outra suíte).

Verificação do orquestrador às 20:07, depois do retorno do worker (`lanes/fix-hn4-C-handback.md`): 137 testes passam
(65 em `test_hn4_tools.py`, 72 em `test_hn4_base.py`); 19 mutações minhas (as duas guardas da base, as mensagens, o
reuso, a carga dos módulos e a ferramenta de R), cada uma reprovada por um teste; `ruff`, `bash -n`, `shellcheck` e
`shfmt` limpos. Dois testes são meus. O teste de ordem do run passou a olhar a primeira ocorrência de cada passo: a
guarda movida para depois do `ma-disable` passava. Um teste novo cobre um erro na carga dos módulos que não é de
import (como script, exit 2) e a propagação quando o módulo é importado. Também refluí comentários e docstrings
acima de 120 colunas, sem mudar código. sha256 depois desta emenda:
`hn4-ab-analyze.py` `16c2d461219ffdde97502a33c0e0267d419e3199e98e98d69c1918ff431872ca`,
`hn4-refusal-tasks.py` `806a60593d9acb59572117f0e9999849e4c7703c64a06bbe88f96169d9e1d821`,
`ab-hn4-run.sh` `987ea0b8cf88df38b59cdeb96605739f4e8a03b172e143adbeed6836e9abb79f`,
`ab-hn4-checkout.sh` `ae29be0aa005f94de63b6545b08649f2ef540056e394f5060b09e25306526339`,
`test_hn4_tools.py` `0e9a3520999e7c4617065facba73bcd039c4a1da4cecc3236e5f8cac760621b3` (sem mudança),
`test_hn4_base.py` `755facec9470937537c5f8ee216e437b8421fd67b0f6e0853b761bf0aa1879e5`,
`research/hn4-oc.py` `1195ceaf36df52764451dd62f06130da0ec76c26d3f1d0aa823e4a432d505c95` (sem mudança). O sha256
deste arquivo vai para `lanes/status.md`.

## Emenda de 2026-12-19 20:40 (antes de qualquer dado do A/B; nenhum acerto da rodada (i) lido)

Origem: a revisão combinada `lanes/review-hn4-4-pre6.md` (APPROVE nas duas partes; minors F1, F2 e F5; nits F3, F4,
N1 e N2). Mudanças e motivos:

1. O run confere o delta do checkout (F1). Antes ele conferia só a base: um `CHECKOUT` feito à mão sobre a base certa,
   com qualquer commit a mais, passava. Agora o pai do `HEAD` tem de ser a cabeça fixada do PR, e o commit do `HEAD`
   tem de mudar só `bench/harbor/sota_cli.py` e `bench/tasks/ab-hn4.json`, os dois arquivos do commit do checkout.
   Senão, exit 2 antes do pool, do estágio e de qualquer custo.
2. Cabeça do PR e código da rodada (i) fixos (F2). O run tirava o código da rodada (i) do `HEAD` de `ROUND_I_WT`, que
   pode vir do ambiente. Agora `RI_SHA` (`7423f7fe2f`) e `PR_HEAD` (`ec4d3de8e4`) são constantes nos dois scripts, e o
   run recusa um `ROUND_I_WT` em outro commit. O `--check-base` já confere que `ROUND_I_WT` está limpo no `git_sha`
   de `ROUND_I`, então a pasta da rodada (i) também fica presa a esse código. O checkout deixou de aceitar `PR_HEAD`
   pelo ambiente: uma cabeça nova pede revisão e emenda, e os dois scripts mudam juntos.
3. Raiz do worktree (F3). O run recusa um `CHECKOUT` que não seja a raiz do seu worktree. Assim os caminhos relativos
   e o `.` do pathspec apontam para a raiz. Um link simbólico para a raiz passa.
4. A linha do checkout em "Desfechos" (F4). Com a cabeça fixa, uma cabeça diferente é recusada primeiro. Com a cabeça
   certa, a recusa da base só vem de um `main` que passou a conter a própria cabeça (o #655 entrou por commit de
   merge ou fast-forward) ou de um `main` reescrito. A revisão dizia que um merge do #655 faz a guarda recusar. Isso
   só vale nesses dois modos: squash e rebase criam commits novos, o merge-base continua `7423f7fe2f`, a guarda passa,
   e o código medido continua o mesmo. O "Desenho" já proíbe mexer no PR antes do fim do A/B.
5. Textos. O item 1 da emenda de 19:50 dizia "o composto" sem definir; agora diz "a leitura primária do TB"
   ("Estatística"). O "Desenho" e as linhas do checkout e do run em "Desfechos" descrevem as conferências novas. A
   verificação de 19:50 dizia 20 mutações; eram 19 mais o controle (`/tmp/goal18/hn4c-mut-final.log`), e o número
   foi corrigido no lugar.
6. Não feito. F5 (conferir antes do gasto `image_digests`, `verifier_mode`, modelo e esforço contra o `meta.json` da
   rodada (i)) era opcional na revisão. Modelo e esforço são constantes do run, iguais aos da rodada (i). Os digests
   da suíte vêm do `tb21.json` do checkout da rodada (i), que o `--check-base` confere limpo. O arquivo de hosts do
   verificador hoje dá o mesmo modo da rodada (i) (conferido pela revisão), e nenhuma ferramenta o escreve. A análise
   confere tudo depois do gasto (resíduo aceito no item 10 de 19:50). N1 (o horário "19:3x" no rascunho do ciclo 3)
   fica, porque todas as emendas daquele arquivo usam esse padrão.
7. Os testes das guardas saíram do `test_hn4_base.py` para um arquivo novo, `test_hn4_guard.py`, por causa do limite
   de 800 linhas. Os casos novos estão lá.

Verificação do orquestrador às 20:43. Os testes novos vieram antes do código e falharam no código antigo: 11 de 147,
entre eles o de `ROUND_I_WT` em outro commit, que passava com rc 0 (`/tmp/goal18/lane-hn4d/red.log`). Depois da
mudança, 147 passam (65 em `test_hn4_tools.py`, 60 em `test_hn4_base.py`, 22 em `test_hn4_guard.py`). Rodaram 31
mutações minhas: 18 das 19 de 19:50 (a que fixava o `RI_SHA` no texto deixou de existir) e 13 novas (as constantes,
`ROUND_I_WT`, a raiz, o `pwd -P`, o pai do `HEAD`, a lista de arquivos e a ordem da guarda do delta). Cada uma é
reprovada por um teste, e o controle passa (`/tmp/goal18/hn4d-mut.log`). As mutações rodaram antes de dois ajustes só
de quebra de linha (uma mensagem do checkout e a docstring de `test_hn4_base.py`). `ruff`, `bash -n`, `shellcheck` e
`shfmt` limpos; nenhuma linha nova acima de 120 colunas fora da tabela "Desfechos" (duas linhas dela passam disso, e
uma linha de tabela em markdown não quebra; corrigido no lugar às 21:00, item 4 da emenda de 21:00); os pins da
rodada (ii) sem diferença e a lista fechada do rascunho dela completa. sha256 depois desta emenda:
`ab-hn4-run.sh` `aec144618e44c8b286617b2e697eba5bfb0607e02a328799ba4952bae5c4bf01`,
`ab-hn4-checkout.sh` `1921632894726df1bda20837ea74f058cc3ce5cff138d833669947b976a2222c`,
`test_hn4_base.py` `65e2dac1203ef37093514ce628f0679a968c0519975a260a77216d869a462061`,
`test_hn4_guard.py` `5ce6230f4e1e16471c1caf514bc859e6ca8eb7ef2686d3d53f7513d7b96eb86a` (novo),
`hn4-ab-analyze.py` `16c2d461219ffdde97502a33c0e0267d419e3199e98e98d69c1918ff431872ca` (sem mudança),
`hn4-refusal-tasks.py` `806a60593d9acb59572117f0e9999849e4c7703c64a06bbe88f96169d9e1d821` (sem mudança),
`test_hn4_tools.py` `0e9a3520999e7c4617065facba73bcd039c4a1da4cecc3236e5f8cac760621b3` (sem mudança),
`research/hn4-oc.py` `1195ceaf36df52764451dd62f06130da0ec76c26d3f1d0aa823e4a432d505c95` (sem mudança). O sha256
deste arquivo vai para `lanes/status.md`.

## Emenda de 2026-12-19 21:00 (antes de qualquer dado do A/B; nenhum acerto da rodada (i) lido)

Origem: a revisão focada `lanes/review-hn4-5.md` da emenda de 20:40 (APPROVE; minors 1 a 3 e um nit). Ela conferiu F1
a F4 e N2 como corrigidos e as razões de F5 e N1 como sólidas. Simulou o checkout real num clone temporário, sem falsa
recusa, e reproduziu em repositórios temporários o item 4 de 20:40: commit de merge e fast-forward recusam; squash e
rebase passam. As mudanças são de 20:59 a 21:00 de 2026-12-19. Este texto foi escrito às 04:13 de 2026-12-20, depois do
fim da rodada (i) (03:59), sem ler acerto algum dela e antes de qualquer dado do A/B. Os dois scripts não mudaram.
Mudanças e motivos:

1. Conteúdo do trecho de `sota_cli.py` (minor 1): resíduo aceito, sem código novo. A guarda do delta confere os nomes
   dos dois arquivos do commit da suíte, não o conteúdo. Só um commit feito à mão mudaria outra coisa ali: o script do
   checkout insere uma entrada só, com assert de âncora, e a análise confere a identidade depois do gasto (item 10 de
   19:50). A revisão aceitou as duas saídas (o resíduo ou exigir o numstat `4 0`); mudar o script reabriria a revisão.
2. Arquivos não rastreados (anterior à emenda de 20:40, apontado pela revisão): a checagem de sujeira do run usa
   `git diff --quiet HEAD`, que não vê arquivo não rastreado nem ignorado, e o estágio é construído a partir da árvore
   de trabalho. Resíduo aceito: o worktree vem novo do script do checkout, e o run é lançado logo depois.
3. Dois testes novos em `test_hn4_guard.py` (minors 2 e 3). O primeiro liga o único `git add` do checkout à lista
   literal da guarda do delta no run: com `git add -A` ou com o `git add` de um arquivo só, os 147 testes passavam. O
   segundo roda a checagem de sujeira e a guarda do delta num worktree temporário: limpo, passa; com um arquivo
   rastreado alterado, sai com 2 e "measurement checkout is dirty". A conferência da cabeça e o `git fetch` do
   checkout continuam conferidos só pelo texto (linhas únicas, anteriores à emenda de 20:40; a revisão recomendou só o
   teste da sujeira).
4. O nit: a verificação de 20:40 dizia "nenhuma linha nova acima de 120 colunas", mas duas linhas da tabela
   "Desfechos" passam disso (a conferência pulava as linhas de tabela). Corrigido no lugar.

Verificação do orquestrador de 04:12 a 04:15 de 2026-12-20. 149 testes passam (65 em `test_hn4_tools.py`, 60 em
`test_hn4_base.py`, 24 em `test_hn4_guard.py`). Rodaram as 31 mutações de 20:40 e 4 novas (`git add -A` e o `git add`
de um arquivo só no checkout; a checagem de sujeira do run desligada e com exit 1). Cada uma é reprovada por um teste,
e o controle passa (`/tmp/goal18/hn4e-mut.log`). As três primeiras das novas sobreviviam aos 147 testes de antes, no
log da revisão (`/tmp/goal18/review-5/mut.log`). `ruff`, `bash -n`, `shellcheck` e `shfmt` limpos; nenhuma linha nova
acima de 120 colunas, linhas de tabela incluídas; os pins da rodada (ii) sem diferença e a lista fechada do rascunho
dela completa (`/tmp/goal18/verify-hn4e.sh`). sha256 depois desta emenda:
`test_hn4_guard.py` `4dcb9eb4f2b0bb88f6509c91656aa73c4093be5ef7f6964071d09c1a4cedd664`. Sem mudança desde 20:40:
`ab-hn4-run.sh` `aec144618e44c8b286617b2e697eba5bfb0607e02a328799ba4952bae5c4bf01`,
`ab-hn4-checkout.sh` `1921632894726df1bda20837ea74f058cc3ce5cff138d833669947b976a2222c`,
`test_hn4_base.py` `65e2dac1203ef37093514ce628f0679a968c0519975a260a77216d869a462061`,
`hn4-ab-analyze.py` `16c2d461219ffdde97502a33c0e0267d419e3199e98e98d69c1918ff431872ca`,
`hn4-refusal-tasks.py` `806a60593d9acb59572117f0e9999849e4c7703c64a06bbe88f96169d9e1d821`,
`test_hn4_tools.py` `0e9a3520999e7c4617065facba73bcd039c4a1da4cecc3236e5f8cac760621b3`,
`research/hn4-oc.py` `1195ceaf36df52764451dd62f06130da0ec76c26d3f1d0aa823e4a432d505c95`. O sha256 deste arquivo vai
para `lanes/status.md`.
