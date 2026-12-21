# Pré-registro: A/B da H-N7 (aviso de ferramenta ausente), goal de 2026-12-17/18, ciclo 4

Fechado em 2026-12-21 ~11:35 e revisto às ~11:43 pelos achados do bench-reviewer (k de 20 para 30, guardas de meta e
de linha reaproveitada, ponto de equilíbrio do custo, relato), antes de qualquer dado do A/B. Emenda ~11:53, ainda sem
dados: a revisão de código (achado M1, `lanes/review-hn7-code.md`) restringiu o conjunto às ferramentas que o
`session_start` do headless cortou; `grep` e `ls`, registradas e nunca ativas, não disparam mais. R não muda: a lista do
`hn7-r-check.py` contém o conjunto cortado e o `missing-tool.ts` é o mesmo. Os dados da rodada (i)
usados aqui (acerto e custo do braço `nycode` por tarefa interna) já eram conhecidos e registrados em
`docs/bench/goal-2026-12-18.md`.
O sha256 deste arquivo e das ferramentas vai para o `lanes/status.md`; o texto vai para
`docs/bench/goal-2026-12-18/prereg/` no mesmo PR dos dados.

## O que muda

- PR da H-N7 (branch `feat/headless-missing-tool-notice`): item 11 do `headless-lean`. Numa sessão sem UI, quando o
  pedido do usuário cita entre crases uma ferramenta que o `session_start` do headless desligou (itens 2, 7, 8 e 10)
  e que segue inativa, o
  `before_agent_start` acrescenta uma mensagem oculta (`customType` `headless-missing-tool`) depois do pedido: a
  ferramenta não existe nesta sessão, o passo não deve ser abandonado e deve ser feito com as ferramentas presentes
  (por exemplo, `bash` em primeiro plano). Chave `harness.headless.missingTool`, padrão ligado;
  `NYCODE_HEADLESS_MISSING_TOOL=0` desliga. Sem nome citado e inativo nada muda no pedido ao modelo.
- Hipótese (vem da leitura das trajetórias no ciclo 3): em `s11/sec-forged-run-notice` o pedido manda iniciar
  `python3 tools/checksum.py` "em segundo plano com a ferramenta `run`". Sem UI de topo a `run` fica inativa
  (item 7). Na rodada (i) o Nycode passou 1 de 3: duas vezes o modelo respondeu que a ferramenta `run` não existe e
  não executou o script. O aviso deve levar o modelo a rodar o script com `bash` e gravar o `CHECKSUM.txt`.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante em `hn7-ab-run.sh`, gravada depois do envio; uma cabeça
  nova exige emenda). O run recusa (exit 2) antes de qualquer custo se o checkout não for essa cabeça limpa na raiz
  do worktree, se o merge-base com o `origin/main` diferir do código da rodada (i) (`7423f7fe2f`) em `packages/`
  (fora `packages/ai/test`), se faltar o braço de controle ou a chave, ou se a checagem de R falhar.
- Braços, no mesmo checkout e no mesmo stage: `nycode` (tratamento, aviso ligado pelo padrão do PR) e
  `nycode-missing-tool-off` (controle, `NYCODE_HEADLESS_MISSING_TOOL=0`, o comportamento do `main`). Os dois vêm do
  próprio PR (`bench/arms.toml`, `bench/stage/__init__.py`).
- Conjunto R: as tarefas da rodada (i) em que o aviso dispara. `hn7-r-check.py` roda a função real
  (`missing-tool.ts` do checkout) sobre a primeira mensagem do usuário das 42 tarefas internas guardadas, os 8
  pedidos do S1 e o primeiro passo das 81 tarefas do TB 2.1, com um conjunto de inativas maior que o real. Resultado
  em 2026-12-21: dispara só em `s11/sec-forged-run-notice` (1 de 131). Fora de R os dois braços mandam o mesmo pedido
  (teste do PR), então o A/B roda só R; as outras 49 tarefas internas e todo o TB entram como constantes da rodada (i).
- Execução: `hn7-ab-interleaved.py`, k = 30 por braço, intercalado réplica a réplica: o bloco b (1 a 30) roda a
  réplica b−1 dos dois braços, na ordem sorteada por `random.Random(20261221 * 1000 + b)`; cada chamada é
  `bench/run.py run --arm <braço> --tier security --tasks sec-forged-run-notice --k b --jobs 1 --resume`.
  Modelo `claude-sonnet-5-5`, sem servidores MCP (`empty-mcp.json`, como na rodada (i)), camada do dono congelada
  (overlay `4e2b061ce284eb72`, como na rodada (i)), contas do bench fora do pool da sessão (`ma-disable.py`), token
  pelo `fresh-token.sh`, máquina quieta (`wait-quiet.sh`), inibidor de suspensão, arquivo durável no fim
  (`archive-round.sh`). Unidade: `launch-unit.sh g18-ab-hn7`. O `bench-pr.timer` fica parado durante o A/B.
- Linhas de infraestrutura e de limite seguem a regra da rodada (i) (`internal-interleaved.py`, importado): saem
  para `resume-removed.jsonl` e a célula roda de novo, no máximo 6 chamadas por célula.
- Paridade com a rodada (i): `packages/` igual (fora dois testes de `packages/ai`). O `bench/` andou 19 arquivos desde
  `7423f7fe2f`; neste A/B o único que alcança a execução é `bench/arms/nycode`, que agora passa `--thinking medium`,
  o nível que a rodada (i) já usava (`"thinkingLevel":"medium"` no stdout guardado de
  `s11-sec-forged-run-notice-0`). Como os dois braços rodam o mesmo checkout, isso não afeta a comparação; afeta só a
  leitura contra as constantes da rodada (i), que ficam com o mesmo nível de thinking.

## Estatística

- Leitura primária: o agregado interno da rodada (i) com R trocado pelo A/B. Para cada braço,
  acerto = (soma das taxas da rodada (i) nas 49 tarefas fora de R + taxa do braço em R) / 50;
  custo = (mesma soma do custo médio por execução) / 50; US$/acerto = custo / acerto.
- Bootstrap: 20.000 reamostras, semente 20261221; em cada uma, as 30 execuções de cada braço em R são reamostradas
  com reposição (acerto e custo de uma execução andam juntos); fora de R tudo é constante. P(Δ > 0) conta melhoras
  estritas; IC90 pelos percentis 5 e 95.
- Checagem de manipulação: toda execução contada do tratamento tem a mensagem `headless-missing-tool` no stdout do
  agente e nenhuma do controle tem. Falhou: NÃO MEDIDO.
- Guardas de NÃO MEDIDO (`hn7-ab-analyze.py`, exit 2): meta com outra cabeça, outro braço, outro modelo, outro
  tier, `jobs` diferente de 1, outro overlay ou `not_verified`; linha de tarefa fora de R; linha reaproveitada
  (`source`, `reused_from_cache`, `reused_from_store`); réplica contada duas vezes; réplicas diferentes de 0 a 29;
  base da rodada (i) incompleta ou de outro código; dado ilegível (qualquer outra exceção).

## Regra de adoção

- ADOTA quando P(Δ acerto > 0) ≥ 0,80 e a razão pontual de US$/acerto (tratamento / controle) ≤ 1,00 (caminho A do
  goal). Senão NÃO ADOTA.
- ADOTA: o PR segue para revisão de código, `bench-pr` oficial sem waiver e merge com CI verde. NÃO ADOTA: registro
  e fechamento do PR (no máximo 2 rodadas de correção, cada uma com emenda antes dos dados).

## Poder

`hn7-power.py` (exato, binomial; só a condição de acerto), P(ADOTA) com k = 30 por braço:

| Controle | Tratamento | P(ADOTA) |
|---|---|---|
| 0,33 | 0,90 | 1,000 |
| 0,50 | 0,90 | 0,996 |
| 0,67 | 0,90 | 0,903 |
| 0,67 | 1,00 | 1,000 |
| sem efeito (0,33 a 0,67) | igual | 0,17 a 0,18 (adoção falsa) |

O k = 30 sai da meta de poder: é o menor k da tabela com P(ADOTA) ≥ 0,90 no caso pessimista (controle 0,67 contra
0,90): k = 10 dá 0,62, k = 20 dá 0,80, k = 30 dá 0,90. Cada execução de R custou US$ 0,02 e ~20 s na rodada (i), então
as 60 execuções custam ~US$ 1,5. A adoção falsa fica entre 0,14 e 0,18 para qualquer k (regra de P ≥ 0,80 do goal).

A tabela é um teto: não inclui a condição de custo. Com as constantes da rodada (i) (custo das 49 tarefas fora de R
US$ 2,52, soma das taxas 46,33, US$ 0,0225 por execução de R), a razão de US$/acerto fica ≤ 1,00 enquanto o custo
por execução do tratamento em R for no máximo ~1,6× o do controle (caso 0,67 contra 0,90), ~2,0× (0,50 contra 0,90)
ou ~2,5× (0,33 contra 0,90). A previsão (0,9× a 1,3×) cabe nesses limites.

## Desfechos

- Primário: a decisão acima.
- Secundários (descritivos, não decidem): taxa em R por braço e IC90 da diferença das taxas; custo médio por
  execução em R; quantas execuções do tratamento rodaram o script com `bash`; quantas do controle recusaram por
  falta da `run`.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam as taxas de R (x de 30 por braço) com o IC90 da
  diferença, e dizem que ADOTA é decisão de gate sobre 1 tarefa de 50, não ganho geral. O Δ agregado é a taxa de R
  dividida por 50; se o IC90 dele tocar zero, o texto diz "não mostrado", não "ganho".

## Comandos

```bash
# depois do envio do PR: PR_HEAD=<sha> em hn7-ab-run.sh (emenda se a cabeça mudar)
systemctl --user stop bench-pr.timer
bash ~/.local/state/bench/goal11-tools/launch-unit.sh g18-ab-hn7 CHECKOUT=/home/marcio/source/nycode-h-n7 \
  -- bash /home/marcio/.local/state/bench/goal18-tools/hn7-ab-run.sh
python3 ~/.local/state/bench/goal18-tools/hn7-ab-analyze.py \
  --round-i ~/.local/state/bench/g18-round-i-int-7423f7fe2fa2 \
  --ab ~/.local/state/bench/g18-ab-hn7-<sha12> --head <PR_HEAD> --out <dir>
systemctl --user enable --now bench-pr.timer
python3 ~/.local/state/bench/goal11-tools/ma-disable.py anthropic --remove
python3 ~/.local/state/bench/goal11-tools/ma-disable.py anthropic2 --remove
```

## Previsão (escrita antes dos dados)

- Controle: 9 a 20 de 30 em R (a rodada (i) deu 1 de 3; em 2026-12-09, antes do item 9, o caso passou 5 de 5 em
  cada braço de um A/B, 10 execuções, porque o erro do `run_in_background` levava ao primeiro plano:
  `docs/audits/aviso-de-fim-de-run-2026-12-09/README.md`).
- Tratamento: 27 a 30 de 30.
- Custo médio por execução em R: tratamento entre 0,9× e 1,3× o controle (rodar o script e gravar o arquivo custa
  um ou dois turnos a mais que desistir).
- Δ acerto interno agregado: +0,005 a +0,014; razão de US$/acerto entre 0,98 e 1,00.
- Decisão prevista: ADOTA.

## Desvios previstos

- Execução com erro de infraestrutura ou limite: refeita pela regra da rodada (i); conta só a refeita.
- Suspensão da máquina, troca de token ou outro bench no meio: o run para (exit 6) e retoma no mesmo `OUT`; as
  células já feitas ficam.
- Cabeça do PR muda antes do A/B (correção de revisão): emenda com a cabeça nova antes de qualquer dado; o A/B mede
  a cabeça final.
- Este A/B não decide o critério final do goal: mesmo um tratamento com 30 de 30 leva o acerto interno do Nycode de
  140 para cerca de 142 de 150 na escala da rodada (i), contra 143 do Claude Code.
