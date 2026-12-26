# Ciclo 21 (2026-12-21): a margem do prefixo de tokens do (c) contra o Pi, exploratório, sem hipótese nova

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-21/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só dos dados guardados; nenhuma execução paga, nenhum gasto. Scripts em `analise/ciclo-21/` (rodados com cwd
`~/source/nycode-bench-g18`, o checkout cujos `bench/stats.py` e `bench/sota/stats_paired.py` batem com os pins do
`crit-c-prefix.py`; as funções dele são importadas, o `main()` e o log dele não são chamados), todos regerados por
`run-all.sh` (`b2352cf0382e9675`):

| Script | sha256 (16) | Saída | sha256 (16) |
|---|---|---|---|
| `prefix-margin.py` | `27792cecf72f8045` | `prefix-margin.out` | `d61e63b8cbe9036f` |
| `first-request-diff.py` | `acbdb963480b721e` | `hn3r-screens.out` | `1abaa9f334529ba0` |
| `prefix-arms.py` | `fc9184630d892c29` | `hn6-arms.out` | `460d309f2bb0fcd3` |
| `cited-names.py` | `47aaad6934da9eda` | `cited-names.out`, `cited-cut.out` | `0ae115a08ee1a464`, `0ba3c2ebfa1a4565` |
| `prefix-budget.py` | `e90f699baea8daf1` | `main-direct.out` | `1b8d8556bb7b5788` |
| `test_prefix_budget.py` | `a04fe1529175efd8` | `test_prefix_budget.out` | `d2a8dcdde6507ab7` |
| `mutants.py` | `e2be699d8060b895` | `mutants.out` | `81e39cb6f277e76a` |
| `merge-bind.sh` | `f56abd2b9245ea89` | (lê o GitHub na hora do merge) | |
| `test_merge_bind.py` | `90b7f26f829d039a` | `test_merge_bind.out` | `09d29ad5f6a7fd75` |

`hn6-arms.out` lê o A/B da H-N6 ainda em curso (só tokens): o hash muda até ele acabar.

## Pergunta

O (c) pede prefixo de tokens (o primeiro pedido à API, `first_request_tokens`) não pior que o do CC e o do Pi, pela
regra do `crit-c-prefix.py`: P(Nycode menor) >= 0,80 no bootstrap por tarefa da média das diferenças das medianas,
empate conta 0. Três hipóteses da fila (H-N6, H-N8, H-N3r) põem texto em todo pedido do `-p`. Quanto texto cabe antes
de o (c) reprovar? Sem previsão escrita antes: a pergunta nasceu da conta do prefixo da H-N6 (+47) contra o
`round-i-results/prefix.txt`.

## O que os dados mostram

- Rodada (i), TB 2.1, 81 de 81 tarefas (`prefix-margin.out`): o primeiro pedido do Nycode é exatamente 176 tokens
  menor que o do Pi em todas as tarefas (mínimo e máximo da diferença: -176; medianas 2437 contra 2613). O texto da
  tarefa é o mesmo nos dois braços; a diferença é só o prompt de sistema e as ferramentas, fixos por braço.
- Precipício exato: com um acréscimo constante de até 175 tokens, P = 1,0; com 176 ou mais, a diferença fica >= 0 em
  todas as tarefas e P = 0. O orçamento registrado (item 3 da regra) é 165, não 175 nem 176.
- Contra o CC a diferença vai de -15.016 a -14.742: P = 1,0 até +300 e muito além. Sem risco.
- O `main` desde a rodada (i) não somou nada, por duas medidas independentes: o controle do A/B da H-N6 (`main` com
  a chave dela desligada) tem o mesmo primeiro pedido que o braço `nycode` da rodada (i) em 7 de 7 tarefas
  (`hn6-arms.out`), e as rodadas `bench-pr` do #659 (`82cdcea945b5` e `a9c422f4c494`, 4 tarefas do TB 2.1 cada) dão
  0 em 4 de 4 (`main-direct.out`). O lado do Nycode é estável na data: o mesmo primeiro pedido dois e três dias
  depois da rodada (i).
- A H-N7 (#659) não soma no TB: nenhum dos 25 nomes que as 81 tarefas citam entre crases (`cited-names.out`) é
  literal `name: "x"` em `packages/*/src` do checkout da rodada (i) (`cited-cut.out`, interseção vazia; 146
  literais, um superconjunto das ferramentas declaradas assim; `tool_search` e as do MCP, declaradas de outro modo,
  não são citadas).

| Hipótese | Texto novo em todo pedido | Primeiro pedido | Fonte |
|---|---|---|---|
| H-N6 (#660) | `ABS_PATHS_SENTENCE` (141 + 1 espaço), fim da descrição do `bash` | +47 exato, 7 de 7 | `hn6-arms.out` |
| H-N8 (#662) | `HEADLESS_VERIFY` (222) em `<headless>`, mantido na paridade | ~+70 a ~+85 | estimativa |
| H-N3r | `REGRESSION_TEST_RULE` (286), no contrato headless | +77 a +79 | `hn3r-screens.out` |
| H-N1' | nenhum: o lembrete só dispara depois de 6 chamadas | 0, pelo código | diff do worktree |

- H-N6: só contagem de tokens do A/B em curso; acerto parcial não foi lido.
- H-N3r: triagem S9 `ec6a6754569b` (suíte interna, não TB; v3, a mesma frase do worktree `nycode-h-n3`). A v2
  (`d01ba51dafe2`) deu +78 a +80; a v1 (`54e547d8fe6b`), mais curta, +55 a +58.
- H-N8: as duas medidas dão 3,0 (H-N6) e 3,7 (H-N3r) caracteres por token, ou seja ~60 a ~74 tokens para a frase;
  a paridade do `main` tira a seção `<headless>` inteira e a H-N8 a mantém, então somam as marcas `\n\n<headless>\n`
  e `\n</headless>` (~10): ~70 a ~85. O A/B da H-N8 mede o valor exato.
- H-N1': o diff do worktree `nycode-h-n1b` não toca `before_agent_start`, prompt de sistema nem descrição de
  ferramenta (só uma `custom_message` no meio da execução, depois de 6 mensagens). O A/B dela confirma.
- Somas: H-N6 + H-N8 ~117 a ~132, H-N6 + H-N3r ~124 a ~126, H-N8 + H-N3r ~147 a ~164. Cabem pelas estimativas;
  H-N8 + H-N3r pode ficar no limite (uma H-N8 de 87 com a H-N3r de 79 passa de 165). As três juntas ~194 a ~211
  estouram, e o (c) contra o Pi vai de "passa" (P 1,0) a "não passa" (P 0).

## Decisão: regra de merge pelo prefixo, registrada antes de qualquer resultado de A/B

Escrita às 19:29 de 2026-12-21, com o A/B da H-N6 em 108 de 168 (acerto não lido) e os da H-N8, H-N1' e H-N3r não
começados; adendo às 19:34 (item 5); correção 1 às 20:12, pelos achados do bench-reviewer `bg-1cef853b` (soma de
partes sem sinal checado, lista de partes sem garantia de completa, piso de P sem efeito), ainda antes de qualquer
resultado (A/B da H-N6 em 124 de 168, acerto não lido); correção 2 às 20:50, pela re-revisão do mesmo revisor (a
checagem direta não conferia braço, camada nem cabeça; o texto exagerava o alcance dela), de novo antes de qualquer
resultado (124 de 168, acerto não lido). Adendo de procedimento às 21:03, pela re-checagem final (`bg-55c34963`,
`lanes/review-cycle21-3.md`), ainda antes de qualquer resultado (125 de 168, acerto não lido): as condições que o item 1
já pedia (cabeça integrada ao `main`, a mesma do PR) ganham um comando próprio, `merge-bind.sh`, e o item 6 diz o que
fazer se o texto condicional disparar numa tarefa medida. O orçamento (165) e a ordem não mudaram em nenhuma das três
edições. Vale para toda hipótese adotada até a rodada (ii):

1. Checagem que vale para o merge, direta: a rodada `bench-pr` (camada `pr`, 4 tarefas do TB 2.1) da cabeça do PR
   integrada ao `main`, contra o braço `nycode` da rodada (i): `prefix-budget.py direct <sha da cabeça medida>`.
   - Amarração: o caminho da rodada sai do sha, e o `meta.json` dela tem de dizer braço `nycode`, camada `pr`,
     `git_sha` igual ao sha dado, nenhum erro, `not_verified` falso, o modelo e o esforço da rodada (i) e a camada do
     dono congelada (`4e2b061ce284eb72`), e os dois arquivos da rodada não podem ser ligações simbólicas. Os dois
     `runs.jsonl` da rodada (i) têm hash fixado. Qualquer diferença: recusa (saída 1). Arquivo de rodada editado à mão
     fica fora do alcance da ferramenta.
   - Cabeça medida e cabeça do PR: `merge-bind.sh <PR> <sha da cabeça medida>`, logo antes de cada merge, também com
     saída 0. Ele lê o GitHub e recusa se o PR não estiver aberto no `main`, se a cabeça dele não contiver o `main` da
     hora ou a cabeça medida, ou se entre a medida e a final mudar algum caminho fora de `docs/`, `README.md` e
     `.leak-allow` (o commit de dados do `bench-pr` só toca `docs/bench/` e o `README.md`; nenhum braço executa esses
     caminhos). Assim a rodada de um PR não serve para outro, e uma cabeça medida antes de outro merge da fila é
     recusada.
   - Alcance: é uma só medida de todo o texto incondicional que entrou desde a rodada (i) mais o da candidata, sem
     lista de partes para completar e sem soma. Ela vê só as 4 tarefas da camada `pr` (~5% do TB); o espalhamento
     por tarefa <= 4 tokens (texto constante) e o mínimo de 3 tarefas em comum são conferidos só nelas. Texto que só
     algumas tarefas disparam fica fora: ver o item 6.
   - Média negativa passa: quer dizer que saiu texto desde a rodada (i). Isso só é seguro porque braço e cabeça
     estão amarrados.
   - Linha reaproveitada pelo cache do `bench-pr` não traz erro, só pode faltar: a chave dela é o hash do artefato que o
     braço executa, então o texto é o mesmo, mas ela não tem transcrito na pasta da rodada, a tarefa sai da conta e com
     menos de 3 a checagem recusa (as duas rodadas do #659 foram todas ao vivo).
2. Pré-checagem antes do ship do PR atualizado, que não vale para o merge: `prefix-budget.py parts`. Partes `ab:`
   medidas (tratamento contra o próprio controle do A/B: só a hipótese) e `tokens:` só para hipótese sem medida no
   TB. `cut:` é a parte medida de um corte de texto com A/B próprio. Recusa `tokens:` negativa ou não finita, `ab:`
   ou `cut:` com o mesmo braço dos dois lados, `ab:` negativa, `cut:` positiva (braços trocados) e parte com menos de
   3 tarefas. Cada hipótese já mergeada desde a rodada (i) entra pela parte medida no A/B dela. O controle do A/B da
   H-N8 (`4d47e7723a`) não contém a H-N6: com a H-N6 mergeada, ela entra como parte separada. A parte "controle
   contra a rodada (i)" só entra para o controle da própria candidata. Erro na lista aqui só atrasa: a checagem
   direta do item 1 pega.
3. Passa se o acréscimo médio for <= 165 tokens (176 menos 11 de folga: 5 vezes o +-2 entre triagens da mesma
   frase, o que cobre também a soma de três partes na pré-checagem) e o P(Nycode menor) projetado for >= 0,95. A
   projeção soma o acréscimo médio, constante, a cada diferença da rodada (i); acréscimo que varie entre as tarefas
   medidas é recusado. O piso de P é checagem de consistência redundante: com as diferenças todas em -176, qualquer
   acréscimo <= 165 dá P = 1; o orçamento de 165 é a regra que decide. Ferramenta `prefix-budget.py`
   (`e90f699baea8daf1`), autoteste `test_prefix_budget.py` (47 casos em rodadas sintéticas: limites; cada campo da
   amarração trocado e ausente; ligação simbólica; sinais, `nan`, `inf`, braço repetido, braços trocados, menos de 3
   tarefas, espalhamento, hash da rodada (i)) e `mutants.py` (23 mutantes, todos caem); saída 0 = passa.
4. Ordem: a da fila (H-N6, H-N8, H-N1', H-N3r). A que não couber não é mergeada como está: o registro diz "ADOTA no
   A/B, merge suspenso pelo prefixo do (c)" e o caso vai ao item 5 do `owner-asks-round-ii.md`. Isso é decisão do
   dono, não um estado previsto no goal.
5. Antes dos dados do A/B dela, uma hipótese da fila pode ser redesenhada para caber, com previsão e pré-registro
   novos, e o redesenho consome uma das 2 rodadas de correção dela (vale para H-N6, H-N8 e H-N1'). Encurtar a H-N8
   só para abrir espaço à H-N3r exige previsão própria e conta contra a H-N8. A H-N3r não tem rodada: a v2 e a v3
   foram as duas correções da H-N3 (`goal-2026-12-18.md`, "Correção 1" e "Correção 2"; a emenda de 2026-12-21 não
   zera a contagem), e a H-N3r é a v3 sem mudança, julgada pela regra de adoção emendada. Entregar a mesma regra só
   nos pedidos de conserto (mensagem oculta, como a nota da H-N7) seria a terceira correção; chamá-la de hipótese
   nova contornaria o limite. A H-N3r entra como está ou não entra. (Adendo das 19:34, anotado no status das 19:35,
   antes de qualquer resultado: a primeira redação, das 19:29, apontava esse redesenho como saída; corrigida ao
   reler a linha 55 do goal.)
6. Hipótese cujo texto só entra em algumas tarefas (como o aviso de ferramenta ausente da H-N7) traz a própria
   checagem de disparo nas 81 tarefas do TB, como o `cited-cut.out` faz para a H-N7: as tarefas que disparam, os
   tokens de cada uma e a média sobre as 81, que se soma à medida direta contra os mesmos 165. A regra do (c) é a
   média das 81 tarefas, então texto condicional pesa na proporção das tarefas que o disparam. Na fila de hoje
   nenhuma hipótese tem texto condicional no primeiro pedido: H-N6, H-N8 e H-N3r são incondicionais no `-p` de topo
   e o lembrete da H-N1' vem depois de 6 chamadas. Se o texto condicional disparar numa das 4 tarefas medidas, a
   medida direta não separa a parte dele (com 1 a 3 disparos ela recusa pelo espalhamento): a tabela das 81 tarefas da
   própria hipótese dá essa parte. Uma média negativa só é creditada quando o corte é de texto incondicional.

Consequência para a fila, decidida agora: os A/B da H-N6 e da H-N8 seguem como estão. Se as duas forem adotadas e
mergeadas, a H-N3r não cabe (~+194 a ~+211) e não pode ser redesenhada: o A/B dela só roda para informar o item 5 do
dono (ganho de acerto contra tokens), e o merge dela fica suspenso qualquer que seja o resultado. Se só a H-N6 for
adotada, a H-N3r cabe (~+126); se só a H-N8, cabe pela estimativa, no limite (~+147 a ~+164), e a checagem direta
decide. O A/B da H-N3r é o último da fila; quando ele começar, os resultados da H-N6 e da H-N8 já estarão
registrados. A H-N3r foi registrada "TB sem efeito" (`goal-2026-12-18.md`, linha 464) e gasta orçamento de prefixo
do TB: o item 5 do dono diz isso.

## Riscos que ficam

- Lado do Pi: o 176 é da rodada (i) (2026-12-19). A diferença constante nas 81 tarefas diz que o prompt do Pi não
  varia por tarefa dentro da rodada; se ele trouxer data ou cwd, o tamanho pode mudar entre datas. A referência
  guardada do Pi não tem transcritos (`arms/pi-vanilla` só tem `runs.jsonl` e `meta.json`), então isso não dá para
  conferir agora; a rodada (ii) mede o Pi de novo, e a folga de 11 tokens não foi pensada para essa deriva.
- Modelo: outro modelo muda o tokenizador; a rodada (ii) fixa o mesmo modelo da (i).
