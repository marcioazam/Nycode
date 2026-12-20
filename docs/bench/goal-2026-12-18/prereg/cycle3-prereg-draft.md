# Ciclo 3: leitura pré-registrada "runtime real contra emulador" (rascunho fixado antes de qualquer resultado da rodada (i))

Escrito em 2026-12-19 entre 15:10 e 15:20, com a rodada (i) ativa (linhas TB 123/122/122 de 162 por braço às 15:08) e
sem ler nenhum acerto, recompensa ou saída de verificador dela. Entra no registro do ciclo 3 em
`docs/bench/goal-2026-12-18.md` com os mesmos sha256.

## Pergunta

O emulador (`emu/emu.py`) copia o pedido de cada harness: blocos de sistema, definições de ferramenta, parâmetros e
formatos de resultado. Ele roda as ferramentas por `docker exec` na imagem da tarefa, com `timeout -k 5` e a saída
mesclada. Ele não reproduz o runtime de nenhum dos dois:

- o gate de conclusão, os retries e o fallback de recusa;
- a compactação e a nota de sintaxe do `write`;
- o tratamento de processo em segundo plano no bash;
- o ambiente do Harbor (instalação, variáveis, diretório, timeout do agente).

No E4 o formato do pedido não explicou a lacuna: G agrupado (E1 + E2 + E4) de +2,6 pp, com P 0,706, e a decisão
pré-registrada foi `stop`. A pergunta agora é se a lacuna real entre o Pi e o Nycode nas 11 tarefas do E4 é maior que
a lacuna emulada. Se for, a diferença está no que o emulador não copia, e o ciclo 3 começa por aí.

## Dados

- Real: rodada (i), braços `nycode` e `pi-vanilla`, linhas TB das 11 tarefas do E4. A leitura é a simétrica do
  registro (`mark_terminal` e `symmetric` do `round-i-analyze.py`): infraestrutura fora, timeout do agente conta como
  falha. Taxa por tarefa = aprovações / execuções válidas (`tally` do `power-round-ii.py`, sem suavização).
- Emulado: E1 + E2 + E4 agrupados (emulador v1), configurações `pi` e `nycode`, o mesmo conjunto da decisão do E4.
  Episódios sem recompensa ficam fora (`rates` do `emu/emu-factorial.py`).
- Tarefas: chess-best-move, configure-git-webserver, custom-memory-heap-crash, dna-insert, large-scale-text-editing,
  largest-eigenval, overfull-hbox, polyglot-c-py, query-optimize, raman-fitting, video-processing.

## Medida

Por tarefa: DiD = (Pi real − Nycode real) − (Pi emulado − Nycode emulado). A média nas tarefas passa por um bootstrap
por tarefa (`boot` do `emu-factorial.py`: 20.000 reamostras, semente 20261219), que dá o IC90 e P(DiD > 0).

## Regra (decide só a ordem do ciclo 3; não adota nada)

- `runtime`: P(DiD > 0) >= 0,80 e DiD médio >= +8 pp.
  - A 1ª hipótese do ciclo 3 sai das diferenças de runtime, a tabela dos três mapeamentos de código
    (`goal18-tools/research/lanes/2026-12-19-{bash-exec,loop-request-tools,harbor-adapters}.md`, que vão para
    `docs/research/` no registro).
  - Para cada tarefa com lacuna real > 0, leio as trajetórias reais dos dois braços e marco qual item de runtime a
    trajetória do Nycode atinge.
  - Uma hipótese exige pelo menos 3 tarefas no mesmo item, contadas na TB inteira, não só nas 11.
- `no-runtime-lead`: qualquer outro resultado com dado suficiente.
  - A tabela de runtime fica como apoio.
  - O ciclo 3 começa pela leitura das trajetórias das tarefas em que o CC ou o Pi ganham na TB inteira (passo 4 do
    goal).
- `not-measured`: menos de 9 das 11 tarefas têm dado real nos dois braços.
- Leituras descritivas, que não decidem: a lacuna real, a lacuna emulada e, em cada harness, real − emulado.

## Limites conhecidos

- As 11 tarefas foram escolhidas nos dados guardados por terem lacuna grande. A rodada (i) é independente desses
  dados, então o lado real dela não tem viés de seleção; os dados guardados não entram na leitura.
- Com k4 real e cerca de n10 emulado por tarefa, o teste só enxerga efeitos grandes (da ordem de +10 pp ou mais). Ele
  orienta o ciclo 3; a adoção continua pedindo um A/B pré-registrado.
- O emulador v1 rodou em 2026-12-18 e a rodada (i) em 2026-12-19. A deriva comum aos dois braços se cancela na DiD;
  uma deriva que afete um braço só não se cancela.
- O ambiente do Harbor contra o `docker exec` muda os dois braços reais. A DiD cancela a parte comum, não a interação
  de cada harness com esse ambiente.

## Conferência da ferramenta (dados guardados, não a rodada (i))

- Fixture: o Nycode final do goal 11 (5b6cf97, k2) e o Pi do panorama de 12-08 (k2), as mesmas linhas que escolheram
  as 11 tarefas, portanto enviesadas.
- Resultado: DiD +28,5 pp, IC90 [+4,4; +52,6], P 0,975; lacuna real +31,8 pp; lacuna emulada +3,3 pp. A regra diria
  `runtime`.
- Isso só prova que a ferramenta roda: a seleção infla o número. A rodada (i) decide.
- `--self-test` passa nos limiares (8 tarefas: `not-measured`; +8,0 pp com P 0,80: `runtime`; +7,9 pp ou P 0,79:
  `no-runtime-lead`). `ruff check` e `ruff format` limpos.
- Emenda de 2026-12-19 16:2x, ainda sem nenhum acerto da rodada (i) lido: a pré-revisão da rodada (ii) reescreveu o
  `power-round-ii.py` (perfil interno beta-binomial e modo de decisão), e a função `profile` que o `real-vs-emu.py`
  chamava sumiu (o `real-vs-emu.py` saía com `AttributeError` na fixture). A linha passou a usar `tally`, a mesma
  contagem: aprovações / execuções válidas por tarefa, sem suavização. A regra, os dados e a medida não mudam. Na
  mesma fixture o resultado é idêntico ao de 15:2x (DiD +28,5 pp, IC90 [+4,4; +52,6], P 0,975; lacuna real +31,8 pp;
  emulada +3,3 pp). Os pins abaixo são os novos; os anteriores eram `61c8d82d…` (`real-vs-emu.py`) e `0f2e3914…`
  (`power-round-ii.py`).
- Emenda de 2026-12-19 17:4x, ainda sem nenhum acerto da rodada (i) lido: a correção C3 da pré-revisão 2 mudou o
  `power-round-ii.py` de novo (`2189d8bd…` para `36f91bab…`: modo de decisão, log, k e GO). A função `tally` não
  mudou (diff vazio contra a cópia `2189d8bd…`). Na mesma fixture, o `real-vs-emu.py` dá o mesmo resultado (DiD
  +28,5 pp, IC90 [+4,4; +52,6], P 0,975; lacuna real +31,8 pp; emulada +3,3 pp; `runtime`), e o `--self-test` passa. O
  pin abaixo é o novo. A tabela dos mapeamentos de runtime, antes citada em `/tmp`, está nos três arquivos de
  `goal18-tools/research/lanes/`.
- Emenda de 2026-12-19 18:3x, ainda sem nenhum acerto da rodada (i) lido: a correção da pré-revisão 3 mudou o
  `power-round-ii.py` de novo (`36f91bab…` para `fc0639ae…`: pin dos três módulos do `bench/`, recusa de uma rodada
  sem a forma esperada, campos novos no log). A função `tally` não mudou (código idêntico ao da cópia `36f91bab…`,
  comparado pela árvore sintática em `goal18-tools/research/tally-same.py`). Na mesma fixture, o `real-vs-emu.py`
  dá o mesmo resultado (DiD +28,5 pp, IC90 [+4,4; +52,6], P 0,975; lacuna real +31,8 pp; emulada +3,3 pp; `runtime`),
  e o `--self-test` passa. O pin abaixo é o novo.
- Emenda de 2026-12-19 19:1x, ainda sem nenhum acerto da rodada (i) lido: a correção da pré-revisão 4 mudou o
  `power-round-ii.py` de novo (`fc0639ae…` para `8efcf71c…`: uma tarefa interna sem execução válida num braço é
  sorteada pela priori daquele braço em vez de sair da simulação, recusa de tarefa fora do `schedule.json`, mais
  arquivos no log, teste de ponta a ponta do modo de decisão). A função `tally` não mudou (código idêntico ao da
  cópia `fc0639ae…`, comparado pela árvore sintática como em `goal18-tools/research/tally-same.py`). Na mesma
  fixture, o `real-vs-emu.py` grava um JSON idêntico byte a byte ao da emenda anterior (DiD +28,5 pp, IC90 [+4,4;
  +52,6], P 0,975; `runtime`), e o `--self-test` passa. O pin abaixo é o novo.
- Emenda de 2026-12-19 19:3x, ainda sem nenhum acerto da rodada (i) lido: a correção da pré-revisão 5 mudou o
  `power-round-ii.py` de novo (`8efcf71c…` para `e75d71be…`: um item interno do arquivo de adoções numa tarefa sem
  execução válida do Nycode é recusado com saída 2, em vez de uma divisão por zero). A função `tally` não mudou
  (código idêntico ao da cópia `8efcf71c…`, pela árvore sintática). Na mesma fixture, o `real-vs-emu.py` grava um
  JSON idêntico byte a byte ao da emenda anterior, e o `--self-test` passa. O pin abaixo é o novo.

## Arquivos fixados (sha256)

| Arquivo | sha256 |
|---|---|
| `goal18-tools/real-vs-emu.py` | `8fdb22d71dbdb9734a2c5fc765374d9167a00512b42311825f79e51434ca92ab` |
| `goal18-tools/round-i-analyze.py` | `54214be740d715f29113d2dba1cf920530c3a829bbd355baed5d1a18ded5d8b5` |
| `goal18-tools/power-round-ii.py` | `e75d71be9fb2424b04f309323beba4f1c8d9536c879edceae8abd6cc9ce40e03` |
| `goal18-tools/emu/emu-factorial.py` | `a6fa8636077e279e2e37546e89f5db7d3e627b9bf675a133b8695ae9ec4ef467` |
| `goal18-tools/emu/out/e1-chess-1418/results.jsonl` | `f56804557f5a36aaf484d2e679a652e6afef0002857b06cb6a945c187d9801a7` |
| `goal18-tools/emu/out/e2-gap10-1420/results.jsonl` | `419ce5d1ccd56a7c639dfde794846cd663c64b451d9eaddea5263e1d94cf02af` |
| `goal18-tools/emu/out/e4-bisect/results.jsonl` | `849a2031994ad4228a14487fbcfb05858769aefd02535690364c1cd7abad2024` |

Uso depois da rodada (i):
`python3 real-vs-emu.py --wt ~/source/nycode-bench-g18 --tb ~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2 --json round-i-results/real-vs-emu.json`
