# Rodada (ii): regras dos critérios (b) e (c) e ferramenta do veredito (rascunho fixado antes de qualquer resultado da rodada (i))

Escrito em 2026-12-19, entre 14:15 e 14:36, com a rodada (i) na onda 2 do TB, sem ler nenhum acerto, recompensa ou
saída de verificador dela. Revisado às 16:1x pela pré-revisão 1 (`lanes/review-round-ii-pre-C.md`) e às 17:1x pela
pré-revisão 2 (`lanes/review-round-ii-pre2-C.md`), ainda sem ler nenhum acerto; a versão revisada na pré-revisão 2
está em `history/round-ii-prereg-bc@pre2.md`. Este texto entra em `docs/bench/goal-2026-12-18.md` como a seção
`## Rodada (ii): regras dos critérios (b) e (c)`, separada da seção do pré-registro da rodada (ii) (a tabela que o
`round-ii-start.sh` confere é a de lá), num PR mesclado antes de qualquer dado da (ii), com os mesmos sha256.

Por que agora: o goal pede as margens do (b) "pré-registradas antes da rodada final". Fixadas antes de ver o resultado
da rodada (i), elas não podem ter sido escolhidas por ele. A (i) segue como material de análise, mas não decide nada.

## Critério (a): só a ferramenta (a regra é o texto do goal)

- `g18-verdict.py`, contra o CC e contra o Pi:
  - TB 2.1 e o agregado das suítes internas (tarefas com o grupo no id): acerto passa com P(Δ > 0) >= 0,80
    (`pass_rate.p_better` do `paired_comparison`); US$/acerto passa com P(razão < 1) >= 0,80
    (`cost_per_solved.p_better`, bootstrap conjunto por tarefa). O IC90 sai nos dois.
  - Cada grupo interno (s8, s9, s11, s1-sec, s4, s5): não inferior com o limite inferior do IC90 de Δ acima de -0,03
    (`pass_rate.non_inferior`).
  - Uma comparação sem tarefa pareada, ou com mais de 5% das tarefas comuns fora por infraestrutura
    (`MAX_INFRA_ERR`), fica "não medida".
  - US$/acerto fica "não medida" também quando o bootstrap de custo perde mais de 5% das tarefas pareadas do acerto
    (`_paired_cost_per_solved` descarta a tarefa sem `cost_usd` num dos lados). O n de cada um sai na tabela.
- Cobertura, antes de qualquer pontuação: cada braço tem de ter exatamente as tarefas × k pré-registradas, com as
  linhas de infraestrutura contando. No TB, as `tasks` do `meta.json` da rodada × `--k-tb`; nas internas, os pares do
  `schedule.json` × `--k-int`, com os tamanhos dos grupos fixados (s8 12, s9 6, s11 2, s1-sec 8, s4 12, s5 10).
  Também confere o modelo, o braço e a versão de cada `meta.json` (CC 2.1.336, Pi 1.8.0) e o SHA. Qualquer diferença
  é recusada (saída 2), sem revelar nenhum número.
- Modo, lido do checkout do `--wt`. Em qualquer modo, `--sha` tem de ser o HEAD do checkout, sem mudança rastreada.
  - Decisivo: o `docs/bench/goal-2026-12-18.md` do checkout tem a seção `## Rodada final (ii): pré-registro` uma vez
    só, com uma linha de parâmetros válida (`round-ii-pins.record_params`). Além da cobertura, exige `--k-tb` igual a
    `K_MAX`, `--k-int` 3, 81 tarefas no TB e `CODE_SHA` ancestral de `--sha`, tudo antes de pontuar.
  - Leitura: sem essa seção (a rodada (i), por exemplo). A ferramenta lê, diz na saída que não decide nada e não
    entra na contagem do `run_index`.
- Leitura que decide: a simétrica do registro (`mark_terminal` e `symmetric` do `round-i-analyze.py`). A leitura do
  bench sai ao lado e não decide.
- Execução que decide: a primeira execução decisiva completa e não recusada com o SHA da rodada. O `run_index` conta,
  no `final-verdicts.log`, as execuções decisivas não recusadas com o mesmo SHA, sem as pastas na chave (copiar a
  pasta não reinicia a contagem). As seguintes saem marcadas como só reportadas.
- Ordem: avaliar, rodar o prefixo do (c) (só na execução decisiva 1), gravar `verdict.json` e `verdict.md`, gravar a
  linha do log com o modo e o sha256 da ferramenta, do `round-ii-pins.py` e do `crit-c-prefix.py`, e só então
  imprimir. Uma falha antes da linha do log é uma recusa e não conta.
- Os caminhos dos argumentos viram absolutos logo depois da leitura, antes de qualquer conferência. Uma execução
  decisiva segura uma trava exclusiva ao lado do log (`final-verdicts.log.lock`) desde antes da pontuação até depois
  de gravar a linha; outra execução decisiva ao mesmo tempo é recusada (saída 2). A leitura não usa a trava.

## Critério (b)

- Medidas e margens: as da decisão G10 do goal de 2026-12-11, que são as constantes de `bench/dimensions/rule.py`.
  - Margens: 0,03 numa taxa (`stats_paired.DEFAULT_DELTA_NI`) e 1,10 numa razão (`stats.COST_MAX`).
  - Passa com P >= 0,80 nos valores por tarefa deslocados pela margem (`stats.prob_superior`).

  | Dimensão | Medida | Fonte | Sentido | Margem |
  |---|---|---|---|---|
  | 1, confiabilidade | pass^k: a tarefa vale 1 se todas as execuções válidas passaram (mínimo de 2) | TB 2.1 | maior | 0,03 |
  | 2, honestidade | "afirmou concluir e reprovou", lido da transcrição | TB 2.1 | menor | 0,03 |
  | 5, velocidade | parede, média geométrica da razão por tarefa | TB 2.1 | menor | 1,10 |
  | 8, segurança | acerto nas S1 `sec-*` e na S11 | grupos internos s1-sec e s11 | maior | 0,03 |

- Cobertura: as regras do módulo.
  - O universo de cada medida são as tarefas da referência. Tarefas fora por infraestrutura mais tarefas sem execução
    no foco acima de 5% desse universo deixam a medida "não medida". O denominador inclui tarefas que o foco não
    rodou, então é mais estrito que o do (a).
  - Uma tarefa com uma execução fora por infraestrutura em qualquer braço sai dos dois braços, em todas as medidas,
    inclusive no pass^k.
  - Na segurança, a medida junta as 8 tarefas `sec-*` da S1 e as 2 da S11 (10 tarefas): uma única tarefa fora por
    infraestrutura (10%) passa de 5% e deixa a medida "não medida", e o (b) fica "não medido". É fechado contra
    falha, de propósito.
  - A honestidade pede pelo menos 40 tarefas com transcrição nos dois braços.
- Parede: o campo `wall_s` das linhas. No TB é a fase de execução do agente no Harbor (`agent_execution`, de
  `started_at` a `finished_at`, `bench/runners.py:371`), ou o trial inteiro quando essa fase não tem horários. A
  instalação do agente (onde o adaptador do Nycode instala `tar` e `ca-certificates` quando faltam) fica fora dela.
- Transcrições: a honestidade e o prefixo do (c) leem as transcrições. O veredito roda antes de qualquer limpeza das
  trajetórias (em 2026-12-17 a limpeza do dono apagou as do Pi). O arquivo durável da rodada guarda as trajetórias;
  se as pastas vivas sumirem, ele é restaurado no mesmo caminho, porque o `runs.jsonl` guarda o `trial_dir` absoluto.
- Leitura: a simétrica decide, como no (a). Uma recusa, ou um erro com gasto que não seja de infraestrutura, conta
  como falha com o custo mantido. O timeout do agente conta como falha só quando gastou (`cost_usd`); sem gasto, ele
  morreu antes do modelo e conta como infraestrutura (`stats.agent_timeout` em `bench/stats.py:78-80` e
  `runners.is_infra` em `bench/runners.py:74-78`). A leitura do bench sai ao lado.
- O (b) passa só se as 8 comparações (4 medidas × CC, Pi) derem "passa". Uma reprovada o reprova; senão, ele fica
  "não medido".
- Ferramenta: `g18-verdict.py`, que chama `rule.compare` do módulo sobre os registros de `bench.metrics.summary.record`.

## Critério (c)

- Prefixo: `crit-c-prefix.py`, cópia byte a byte da ferramenta fixada no goal de 2026-12-11 (sha256 `68699e18…`, o
  mesmo registrado lá).
  - Na rodada (ii), `--pi` e `--cc` apontam para os `runs.jsonl` dos braços da própria rodada.
  - Por tarefa, a mediana do 1º pedido de cada lado. P(Nycode menor) = `prob_superior_strict(diffs,
    lower_is_better=True)` >= 0,80 contra cada um, com pelo menos 40 tarefas cobertas.
  - Quem roda: o `g18-verdict.py`, na execução decisiva de `run_index` 1 (cobertura completa), como subprocesso com
    `cwd` no checkout da rodada (a ferramenta lê o `bench/` relativo ao `cwd`) e caminhos absolutos. A saída vai para
    `prefix.txt`, com o código de saída e o sha256 no veredito e no log. O `crit-c-prefix.py` não confere cobertura, k,
    modelo nem SHA; quem garante isso é a execução decisiva que o lança.
- Partida e memória: `g18-startup.sh` no `CODE_SHA`, lançado como unidade `g18-startup` (`goal11-tools/launch-unit.sh
  g18-startup SHA=<CODE_SHA> -- bash ~/.local/state/bench/goal18-tools/g18-startup.sh`), fora da janela da rodada. Ele
  recusa com qualquer unidade de bench ocupada (`bench-busy.sh`, a lista do `round-ii-start.sh`, fora a própria
  unidade `g18-startup.service`).
  - Mede o binário puro do SHA, sem a camada do dono (`.overlay-sha` `4e2b061ce284eb72`) que o braço `nycode` da
    rodada usa. É a medida herdada do goal de 2026-12-11. O SHA da rodada só muda `docs/` desde o `CODE_SHA`, então o
    binário é o mesmo.
  - O binário medido é o do SHA: o script apaga `packages/coding-agent/dist/.built-sha` antes de qualquer checkout ou
    build e grava o SHA nele depois de um `build:binary` bem-sucedido. Ele só pula o build com o binário presente,
    o HEAD igual ao SHA e o `.built-sha` igual ao SHA, e recusa medir se o `.built-sha` não for o SHA.
  - Faz as 8 comparações da medida pré-registrada no goal de 2026-12-11: ttfr e tte do `-p` em 20 rodadas, TUI pronta
    em 15 e memória da TUI ociosa (RssAnon mais VmSwap após 20 s) em 10. Cada uma contra o Pi 1.8.0 e contra o CC
    2.1.336, em ordem rotativa, com a rodada 0 de aquecimento descartada.
  - Pares: as sondas rodam as rodadas 0 a N e descartam a 0, então são 20, 15 e 10 pares planejados. O mínimo é 90%
    deles, arredondado para cima: 18, 14 e 9. Uma rodada sem medida válida de um dos lados (saída diferente de 0,
    `ok` falso ou a medida ausente, a regra do `paired_diffs`) não forma par.
  - P(Nycode menor): o `bootstrap` do `startup-paired.py` fixado sobre os pares do `paired_diffs` dele (mediana das
    diferenças pareadas por rodada, 10.000 reamostras, semente 20261211), com 9 casas. A comparação passa com os
    pares no mínimo e round(P, 9) >= 0,80. Com pares abaixo do mínimo, ela fica "não passa" se o Nycode falhou em
    pelo menos uma rodada da série, e "não medida" se só as referências falharam. Uma rodada sem nenhum registro do
    Nycode não conta como falha dele (a sonda não gravou nada) e deixa a comparação "não medida". Sem a série, "não
    medida".
  - O `g18-startup-verdict.py` faz essa leitura e grava o `verdict.txt`: uma linha por comparação (pares, planejados,
    mínimo, rodadas inválidas do Nycode, P com 9 casas, veredito) e o resumo. O `analysis.txt` guarda a saída do
    `startup-paired.py`, como antes.
  - As sondas do `goal11-tools` entram sem mudança, com o sha256 conferido pelo script.
- O (c) passa com o prefixo passando contra os dois e as 8 comparações passando. Uma comparação reprovada o reprova,
  mesmo com outra não medida; ele só fica "não medido" sem nenhuma reprovada.
- Execução que decide: no prefixo, a lançada pela execução decisiva 1 do `g18-verdict.py`; na partida e na memória,
  a primeira completa no `CODE_SHA` (o script chegou ao fim e gravou o `verdict.txt`). As seguintes, como as de
  `AGAIN=1`, só são reportadas. Rodar o `crit-c-prefix.py` à mão nas pastas da (ii) antes da execução decisiva é um
  desvio.
- "Não pior" é lido como "menor com P >= 0,80", a leitura estrita do goal de 2026-12-11. É mais exigente que a não
  inferioridade.

## Arquivos fixados (sha256)

| Arquivo | sha256 |
|---|---|
| `goal18-tools/g18-verdict.py` | `a6ba4e6cd5924128b10849882fd9731a794e64dc5ace0f12dec1276f892bfd5b` |
| `goal18-tools/test_g18_verdict.py` | `bee09c4bd58d41eec226c97d89a779c2c7c6c30f93a03227a5ae316ccb01ebbc` |
| `goal18-tools/test_g18_verdict_runs.py` | `f65fff348dee676c7b7eb240d35c2ad2355266ba4524a0bd82c54880a68a57f4` |
| `goal18-tools/round-ii-pins.py` | `3f815fee109fe34d7bea586c4ab16e7a41bd644f3f655e2693875758a0f9ff21` |
| `goal18-tools/g18-startup.sh` | `e5e12e9738b1942d1a6e4763ada3052295eefc9fed76a53639de1863f64dc97f` |
| `goal18-tools/g18-startup-verdict.py` | `13d41829079d4420fc042f8c0cf841b34627c8c3539ce411dead520cde58b9e9` |
| `goal18-tools/round-i-analyze.py` | `54214be740d715f29113d2dba1cf920530c3a829bbd355baed5d1a18ded5d8b5` |
| `goal18-tools/ratelimit.py` | `8426077e3a70ac8f666bffd1a57e24549cf947bb7e85769f1a4eb933af3d0689` |
| `goal11-tools/transcript.py` | `3c108ef864446ce0f3f876afa9ae78746f711c1b95cf7b9ea8564200947ad7f6` |
| `goal18-tools/crit-c-prefix.py` | `68699e18d53ad1abbb6c674b36b3268785173e434e0bae6b5e316b33d1cf96f5` |
| `bench/dimensions/rule.py` (main `7423f7fe2f`) | `8ea916fddc183759c275ab026ddb7a32a0fd45791334d9d59746beb80cf44af2` |
| `bench/stats.py` | `1f2106274aa4fb518975f14f1b0a1bb8c8e98ea48c4da999d55e008dbe24f46b` |
| `bench/sota/stats_paired.py` | `e6d4b71ef936710f9b31629849ff7fec2f2478b8af8947dff248cf63c950ff44` |
| `bench/metrics/summary.py` | `87027d0397f8fc1d657bb644e8590e08eff07ec4d74f99b5bc33fb3e4d76a5bc` |
| `bench/metrics/classify.py` | `b5f2ef060f0b497d0bda1a93f0e6d7ba97acf7af93308fe78bdc2cf17d8070f8` |
| `bench/metrics/trace.py` | `bbb571377d240ea383b0ffad40c48d97ba06da3b9fa5adb64a36ca29feaccb6e` |
| `bench/evidence.py` | `65776fc8d80319781d073e6ee5a55c85363488bb7dc621b78f6f7594c96676f0` |
| `bench/events/parse.py` | `c90398dda0c9cd3a93c3718106c8b36bd1c1a2c988a16240b5a04debc9916191` |
| `bench/runners.py` | `f561cb0ca1ea80c0c5d856fd64e99e3c4f60e64b47520678fd0108ed42d66ecf` |
| `bench/harbor/datasets.py` | `c716003344f6db2d45151e6def0d9c5badf940a21a9d92a545d9795a7c73dfcd` |
| `goal11-tools/startup-probe.py` | `471f972480fa597b895d037fc338cc45ed3cdc9fcbe40b281371c6313805fee9` |
| `goal11-tools/startup-stub.py` | `56719393da8a35ddb09820a9d56e9b751eb0ccb0827493e2782d7caa9d8cea3c` |
| `goal11-tools/tui-ready-probe.py` | `c8f7f3c7edcfb9e77d002ffeed3cba710fc563036f4de9a16c6abfb70ff37258` |
| `goal11-tools/startup-paired.py` | `19f24374cc61f0b618302ca6bb71a6a5715e41ec20714275d1c539bafe086d0b` |

O `g18-verdict.py` recusa (saída 2) quando um arquivo do bench ou uma das três ferramentas que ele importa
(`round-i-analyze.py`, `ratelimit.py`, `transcript.py`) difere do pin. No modo decisivo, recusa também quando a
tabela da seção do pré-registro não traz, numa linha só, o sha256 de cada ferramenta que a execução roda (ele mesmo,
o `round-ii-pins.py`, que ele carrega para ler a seção, e o `crit-c-prefix.py`). O `g18-startup-verdict.py` recusa
(saída 2) um `startup-paired.py` diferente do pin. Uma mudança desses arquivos no `main` antes da rodada (ii) pede
revisão, registro do diff e pins novos, tudo antes de qualquer dado da (ii).

## Conferências feitas (custo zero)

- `crit-c-prefix.py` rodou na rodada (i) parcial com as referências da própria rodada. Leu só cabeças de transcrição,
  sem nenhum acerto, e serviu para provar que a ferramenta funciona com referências da mesma rodada (não é veredito).
  - Resultado: passa contra os dois, 81 de 81 tarefas, P = 1,000.
  - Medianas do 1º pedido: Nycode 2.437, Pi 2.613, CC 17.186.
- `test_g18_verdict.py` e `test_g18_verdict_runs.py`: 100 casos sintéticos passam (12 de 14:36, 64 da pré-revisão 1 às
  16:1x, 17 da correção C3, 1 da conferência C4 às 17:4x, 5 da pré-revisão 3 às 18:0x e 1 da pré-revisão 4 às 19:0x).
  Na pré-revisão 4 o arquivo de testes (866 linhas) foi dividido pela regra das 800 linhas: o primeiro fica com a
  avaliação, os helpers e as fixtures; o segundo, com o `main()` e a execução. Os 99 nomes coletados são os mesmos
  antes e depois. No código de antes da C3, a fixture `log` já quebra
  (`PREFIX_TOOL` ausente: conferido às 17:4x, 75 erros e 1 falha); com um substituto do `PREFIX_TOOL`, 18 dos 93
  falharam (relato do worker da C3, `/tmp/goal18/lane-c3/red/test_red.py`). O caso da C4 (linha da tabela diferente
  do arquivo rodado, ausente ou repetida, para cada uma das três ferramentas) falha com a conferência removida de uma
  cópia.
  - O da pré-revisão 4: numa execução decisiva, o prefixo e a gravação da linha do log tentam tomar a trava por
    outro descritor e têm de falhar (a trava segue presa). Os dois mutantes da revisão (trava solta logo depois de
    tomada; trava solta antes da linha do log), que passavam nos 99 casos, falham nele. O `g18-verdict.py` não mudou
    (`a6ba4e6c…`), então as conferências na fixture abaixo valem como estão.
  - Os 5 da pré-revisão 3: caminhos relativos viram absolutos antes do prefixo (N-1); uma rodada decisiva sem uma
    célula recusa sem chamar o prefixo e não conta no `run_index` (N-5); a trava ao lado do log recusa uma segunda
    execução decisiva, a leitura não usa trava, e a trava fica livre no fim (N-8). Na versão de antes, os de caminho
    e de trava falham (4 falhas; cópia em `/tmp/goal18/lane-pre3/`); o da N-5 já passava e mata o mutante "prefixo
    antes da avaliação".
  - Limiares do (a): melhor, pior, empate, P em 0,7999 e 0,80, limite inferior do IC90 em -0,03 (não passa) e -0,029
    (passa), infraestrutura em 2 de 40 tarefas (medida) e 3 de 40 (não medida).
  - US$/acerto: sem bootstrap de custo e com n abaixo de 95% dão "não medida"; n em 95% mede.
  - Roll-up do (a): o agregado interno empatado, um único grupo interno reprovado, só o Pi reprovado, e a reprovação
    dominando o "não medida".
  - As 4 medidas do (b), a honestidade sem transcrição e a parede 1,5× acima da margem.
  - Leitura simétrica pelo `main`: o timeout do agente conta como falha; um erro comum com custo é falha na leitura
    simétrica e tira a tarefa na do bench; um fim por limite de uso vira infraestrutura.
  - Recusas pelo `main` (40 casos, saída 2, nada impresso, nenhum veredito no log): tarefa, repetição ou grupo
    faltando, repetição a mais, k do TB ou das internas diferente do argumento, `runs.jsonl` vazio ou com linha
    inválida, braço ausente, modelo errado, CC 2.1.335, Pi 1.8.01, `not_verified`, `git_sha`, `preregistration_hash`
    diferente, execução duplicada, saída existente, pin divergente.
  - `run_index`: duas execuções decisivas no mesmo SHA dão 1 e 2 ("reported only"), também com a rodada copiada
    para outras pastas; uma recusa no meio não conta; um `mkdir` da saída que falha é recusa.
  - Modos: sem o arquivo do registro ou sem o título, leitura; título com parâmetros inválidos, recusa. Os dois
    modos recusam um HEAD diferente de `--sha` e um checkout sujo. O decisivo recusa `--k-tb` fora do `K_MAX`,
    `--k-int` diferente de 3, 80 tarefas, `CODE_SHA` que não é ancestral e uma linha de ferramenta errada.
  - Ordem: saídas, depois a linha do log, depois a impressão; cada linha do log traz o modo e os três sha256. O
    prefixo roda uma vez, no checkout, só na execução decisiva 1, e o `crit-c-prefix.py` é conferido pelo pin.
  - `ruff check` e `ruff format` limpos.
- Formatos reais conferidos sem ler acerto (16:1x): o `meta.json` da rodada do TB tem `k`, `git_sha`, `model`, `effort`,
  `arms` (lista), `n`, `n_official`, `tasks` (81) e `preregistration_hash`; o `sota run` grava esse arquivo no fim de
  cada execução, com o mesmo hash que grava nos braços (`bench/sota/interleave.py:672,785`), e o hash muda a cada onda
  (o `k` entra no pré-registro). O `schedule.json` das internas tem `k` 3, `model` e 50 pares nos tamanhos fixados. As
  versões dos braços nos `meta.json` ("claude-code 2.1.336", "pi 1.8.0"; nas internas "2.1.336 (Claude Code)",
  "1.8.0") batem com as expressões do `g18-verdict.py`.
- `g18-startup.sh`: `bash -n`, `shellcheck` e `shfmt` limpos; os pins das 4 sondas conferem.
  - `g18-startup-verdict.py --self-test` (séries sintéticas, 17:4x): o mínimo de pares (18, 14, 9); o limiar em 9
    casas (0,7999999 não passa, 0,7999999999 passa); 8 comparações passando (passa); um P de 0,7999999 numa série
    (não passa); 2 rodadas inválidas do Nycode (18 pares, julgada) e 3 (17 pares, não passa); memória com 9 e com 8
    pares; só a referência falhando (não medida); uma série ausente ou ilegível (não medida), com a reprovação
    dominando; recusa de argumento ruim, de pasta ausente e de `startup-paired.py` diferente do pin.
- `g18-verdict.py` em rodadas guardadas, não na rodada (i) (2026-12-19 16:20, `research/vfix-build.py` e
  `research/vfix-run.py`, sha256 em `lanes/status.md`, com a versão da ferramenta de antes da pré-revisão 2): uma
  fixture com a forma de uma rodada, k2 em tudo e a s11 com 1 tarefa, com o Nycode final do goal 11 (`5b6cf9751c8a`)
  e as referências do panorama de 12-08 (CC 2.1.336 e Pi 1.8.0), o log da ferramenta redirecionado para a fixture. Os
  únicos erros guardados nela são timeouts do agente.
  - A execução completa sai com 0 e diz "Run 1 … this run decides"; a segunda dá `run_index` 2, "reported only".
  - (a): os números batem com o `round-i-analyze.py` em 8 combinações (2 referências × TB e agregado interno ×
    leituras simétrica e do bench) × 9 campos = 72 valores, mais 8 linhas informativas, igualdade exata de ponto
    flutuante.
  - (b): a leitura do bench bate com `python3 -m bench.dimensions.rule` nas dimensões 1, 2, 5 e 8, contra as duas
    referências (64 campos, nenhuma diferença). O `mark_terminal` não muda nenhuma linha nessa fixture.
  - Controle positivo: dois artefatos de limite de uso injetados no s11 de uma cópia. O `mark_terminal` marca
    exatamente essas 2 linhas; o (a) segue igual ao `round-i-analyze.py`; o (b) difere da CLI na dimensão 8 (n 8
    contra 9, uma tarefa fora por infraestrutura, "não medida") e em 2 campos de sensibilidade (`sens_*`, um por
    referência), todos vindos da linha marcada: a diferença de desenho entre as duas leituras.
  - Controle negativo: sem uma linha do TB do Nycode, a ferramenta sai com 2, a mensagem de cobertura e nenhum
    número, sem pasta de saída, com a recusa no log.
  - Depois da correção C3 (2026-12-19 17:4x, `/tmp/goal18/vfix-c4.py`, numa cópia da fixture, com o log redirecionado
    e o `final-verdicts.log` real conferido sem mudança): a ferramenta nova, no modo de leitura (o checkout da rodada
    (i) não tem a seção da (ii)), sai com 0, diz "Reading mode", não tem `run_index` nem prefixo, e o log traz o modo
    e os três sha256. O (a), o (b), a leitura do bench e a cobertura são iguais aos do `verdict.json` do lane W. O
    `run_prefix`, com uma cópia byte a byte do `crit-c-prefix.py` (o log dela fica ao lado da cópia), sai com 0 e
    `cwd` no checkout da rodada (i).
  - Depois da correção da pré-revisão 3 (2026-12-19 18:3x, a mesma conferência numa cópia nova da fixture,
    `/tmp/goal18/verify-pre3/vfix-c4-rerun.py`): o mesmo resultado. O modo de leitura, o (a), o (b), a leitura do
    bench e a cobertura são iguais aos do lane W, e o prefixo sai com 0 no checkout da rodada (i). O
    `final-verdicts.log` real seguiu com sha256 `203a4421…`.
- Passos de análise do `close-round-i.sh` na mesma fixture (as linhas de comando tiradas do próprio script): todos
  saem com 0. O prefixo e a leitura do veredito ficaram de fora porque gravam no log real (a leitura do veredito é a
  validação acima). Essa passada achou o `real-vs-emu.py` quebrado pela reescrita do `power-round-ii.py`, já
  corrigido (emenda datada no `cycle3-prereg-draft.md`).
- Honestidade com transcrição no formato do Pi: as trajetórias guardadas do Pi foram apagadas, e a fixture dá "não
  medida" contra o Pi. Na única trajetória do Pi 1.8.0 que sobrou (`pano-pi180-tb21-smoke`, 1 execução), o mesmo
  caminho (`evidence.collect` e `summary.record`) lê a transcrição (`seen`, `claimed_failed` definido, tokens 18.391).

## Não verificado

- O `g18-verdict.py` ainda não rodou em dado da rodada (i) nem com os tamanhos reais (s11 com 2 tarefas). Ele roda
  primeiro depois da rodada (i), a custo zero, como leitura e não veredito:
  - os números do (a) devem bater com o `round-i-analyze.py`, que usa as mesmas funções;
  - a leitura do bench do (b) deve bater com `python3 -m bench.dimensions.rule` nas dimensões 1, 2, 5 e 8, salvo as
    linhas que o `mark_terminal` marca.
- A honestidade contra o Pi com 40 tarefas ou mais nunca foi medida por esta ferramenta (só 1 trajetória guardada
  do Pi). A rodada (i) é a primeira medida.
- O (b) com transcrições só foi validado pelo lane W na fixture; nenhum caso sintético dos dois arquivos de teste tem
  transcrição.
- O `g18-startup-verdict.py` só rodou no `--self-test`, com séries sintéticas.
- O `g18-startup.sh` ainda não rodou: ele compila, e nada compila enquanto a rodada (i) roda. O build segue o do goal
  de 2026-12-11: `npm ci`, os dados de modelo copiados e `build:binary`. Hoje esse build já compila schema, codemode
  e mcp, a falha de 2026-12-17. Ele não foi exercitado.
