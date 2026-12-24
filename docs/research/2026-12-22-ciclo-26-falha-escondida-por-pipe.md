# Ciclo 26 (2026-12-22): a falha escondida por um pipe, hipótese H-N10

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-26/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura dos dados guardados, protótipo local e pesquisa; nenhuma execução paga, nenhum gasto. Previsão escrita às 01:40
(correções de fato às 01:45 e às 01:55), antes do PR e de qualquer dado de A/B. Scripts em `analise/ciclo-26/` (cwd
`/tmp`), com o sha256 no `lanes/status.md`.

## Pergunta

O que as execuções do Nycode que passam fazem e as que falham não fazem, na mesma tarefa do TB 2.1? E, disso, o que é
um fato que o harness sabe e o modelo não vê?

## Método

`tokens.py` guarda, para 3.578 execuções do TB 2.1 (todas as rodadas com trajetória ainda no disco, fora os A/Bs em
curso e os braços com lembrete depois da resposta), o conjunto do que cada uma fez: programas, módulos, erros,
ferramentas. `enrich.py` cruza cada item com o resultado dentro de cada tarefa (Mantel-Haenszel, a tarefa é o estrato);
`per-task.py` faz o mesmo por tarefa (Fisher). São milhares de comparações sobre os mesmos dados: servem para achar o
que ler, não para provar.

## Achado

Em `custom-memory-heap-crash` o programa morre por SIGSEGV depois de imprimir tudo, na saída. As 46 execuções guardadas
do Nycode compilaram e rodaram, na primeira vez, `./release | tail -5` (uma parte com `-3`). O bash não imprime nada
quando um comando do meio de um pipeline morre por sinal, e o status é o do `tail`: 0.

| O modelo viu a falha em algum comando depois? | Execuções | Passam |
|---|---|---|
| sim | 20 | 20 |
| não | 26 | 1 |

- As 26 que não viram terminam dizendo que não reproduziram a falha (25 falham). A que passou sem ver
  (`…PCQ3fr2`) adivinhou a correção. `heap.out` marca uma segunda como "seen" (`…SnAhzD8`), mas ali `139` é o número de
  uma linha do `grep -n`.
- O que as separa é a sorte do comando seguinte: `./release >/dev/null; echo $?` mostra 139; `./release 2>&1 | tail -15`
  esconde de novo. O valgrind da imagem também não mostra a queda: roda até o fim e diz "0 errors" (90 vezes) e 0 bytes
  perdidos (72 vezes).
- **O CC e o Pi têm o mesmo hábito.** Na rodada (i): CC 3 de 4, Pi 2 de 4, Nycode 3 de 4. Não é uma diferença entre os
  harnesses: é um buraco do shell que os três têm, e quem tapar ganha.
- A taxa do Nycode varia por época: 12 de 34 nas rodadas de 11 e 12/12, 2 de 4 nas duas rodadas finais do goal de 11/12,
  3 de 4 na rodada (i), 4 de 4 no D2 (nas quatro o segundo comando já mostrou a falha, antes de qualquer lembrete).
  Somadas, 21 de 46 (0,457).

### Onde mais importa

`pipe-hidden.py`: das 25.348 chamadas de `bash`, 54% têm pipe. A varredura conta as execuções em que um programa,
visto morrendo por sinal numa chamada, aparece antes de um pipe em outra chamada cuja saída não mostra a queda. É um
limite superior (os argumentos podem ser outros) e não enxerga quem nunca viu a queda (as 26 daqui). São 24 das 3.578:

| Tarefa | Execuções com um | Passam com / sem |
|---|---|---|
| `custom-memory-heap-crash` | 19 de 46 | 1,00 / 0,07 |
| `write-compressor` | 3 de 42 | 1,00 / 1,00 |
| `vulnerable-secret` | 1 de 70 | 1,00 / 1,00 |
| `gpt2-codegolf` | 1 de 42 | 1,00 / 0,88 |

- Com `--any`, que conta também o programa chamado sem caminho (`python3`, `make`), entram `gpt2-codegolf` 18 de 42 e
  `compile-compcert` 7 de 42 (memória e tempo).
- O 124 do `timeout` escondido aparece em 47 execuções, sem diferença clara no acerto (`make-mips-interpreter` 0,87 com
  e 0,92 sem): fica de fora.
- Suítes internas, rodada (i) (`int-signals.py`, as 126 execuções com o fluxo de eventos guardado): 454 chamadas de
  `bash`, 299 com pipe, nenhum resultado com morte por sinal; os programas são Python e utilitários do sistema.

## Já tinha sido visto, e recusado

- `docs/research/2026-12-09-bash-sem-background.md` (linhas 38 a 43) e `2026-12-09-teste-de-regressao.md` (Pergunta 4)
  descrevem a mesma causa, com 2 execuções de dados. O `pipefail` tinha sido recusado no ADR-0016 (`cmd | head` passa a
  sair com 141); a armadilha `DEBUG` que lê o `PIPESTATUS` foi deixada de lado porque "custa em todo comando simples e
  não chega a 90% de certeza para um padrão visto em 1 tarefa (4 chamadas em 1.039)".
- **Erro do ciclo 10** (2026-12-21): ele decidiu "sem hipótese" com 4 execuções por braço, porque os três braços têm o
  mesmo hábito. O raciocínio procurava uma diferença entre harnesses; o que falta ao Nycode é também o que nenhum dos
  três faz. Errata na nota do ciclo 10.
- O que mudou: 46 execuções em vez de 2 (20 de 20 contra 1 de 26; Fisher bilateral 3,7e-12) e o custo agora medido.
- O upstream não tem nada parecido em `packages/` (`git grep` e `git log -S` até `44c44ee218`).

## Precedentes de fora

Páginas em `sources/`; 12 citações conferidas (`quotes.json`, `quotes2.json`):

- `cortexkit/aft` 186 (v0.49.2): nota baseada no `PIPESTATUS`, "evidence-based, not shape-based", só para um pipeline
  único no topo do comando. Um usuário apontou o que ela não pega, `echo header; cmd | filter; echo footer`, que é a
  forma de 38 das 46 execuções daqui.
- `langchain-ai/deepagents` 5955: o `pipefail` "fixes the reported case and breaks a more common one".
- `anthropics/claude-code` 39945 e 104504 (73% de 2.084 rodadas de teste passavam por um pipe) e `agent-trace` 790 (216
  de 220): o hábito é geral. O livro de receitas do Codex usa `CODEX_RC=${PIPESTATUS[0]}`.
- O manual do bash descreve o status do pipeline, o 128+N e a armadilha `DEBUG`.

## Desenho: uma linha no stderr, sem mudar o status

O comando com um `|` ganha na primeira linha `eval "$NYCODE_BASH_PRELUDE";`, e o corpo vai na variável de ambiente. Ele
põe duas armadilhas, `DEBUG` (antes de cada comando) e `EXIT`, que leem o `PIPESTATUS` do pipeline que acabou. Se um
comando que não é o último morreu por um sinal de falha, sai uma linha: `[pipeline: command 1 of 2 was killed by SIGSEGV
(status 139); reported once per call]`. O `$?`, o `PIPESTATUS`, a saída e os números de linha ficam como estavam.

| Opção | Por que não |
|---|---|
| `set -o pipefail` | muda o status de `\| head` (ADR-0016) e não diz qual comando caiu |
| só a armadilha `EXIT` | alcança 8 das 46 execuções: quase todas seguem com `; echo $?`, `; cat user.h` ou um depurador |
| frase no prompt | tokens em toda sessão, e o ciclo da H-N6 mostrou que uma frase muda pouco o hábito |
| arquivo por `BASH_ENV` | mais um arquivo no pacote e no sandbox |
| avisar do 124, do 141 e de qualquer status diferente de 0 | sem efeito medido, e ruído em `\| head` e `grep` |

Conferido com o protótipo `proto/pre5.sh`:

- 116 comandos com e sem o prelúdio no bash 5.1.4, 5.2.15, 5.2.21, 5.2.37 e 5.3.9: status e saída iguais, fora os casos
  explicados (`$_` lido logo depois da nota ou como primeira palavra; armadilha `DEBUG` do próprio comando, que desliga
  o prelúdio; `eval 'a | b'; x` e pipeline seguido de `( )`, que ficam sem a nota).
- Tempo: +0,2 ms por chamada; +34 ms num laço de 100 mil comandos (a armadilha `DEBUG` sai depois de 5.000); +99 ms em
  300 pipelines.
- Alcance, com os 16 primeiros comandos distintos das 46 execuções rodados na imagem da tarefa: 46 de 46 mostram
  exatamente uma nota.

## Previsão (escrita antes do código entregue e de qualquer dado)

- `custom-memory-heap-crash`: tratamento ~0,95 (0,85 a 1,0). Controle 0,46 a 0,80: a soma histórica dá 0,46 e o `main`
  de hoje parece melhor (rodada (i) e D2, 7 de 8).
- TB 2.1: +0,25 pp (controle 0,75) a +0,6 pp (controle 0,46). Fora dessa tarefa, nenhum efeito no acerto.
- Custo: nenhum token no prefixo, nenhum turno a mais; ~×1,0 no TB. Em R, corrigir o programa custa quase o mesmo que
  desistir (US$ 0,042 contra 0,040 na rodada (i), 4 execuções).
- Internas: sem efeito.
- O que mostraria que a ideia está errada: a nota aparece e o modelo segue dizendo que não reproduz; ou uma tarefa de
  guarda piora porque o modelo gasta turnos numa queda sem importância.

## Decisão

1. H-N10 vira PR próprio (ADR-0064, branch `feat/bash-pipe-crash`), desligável por `NYCODE_BASH_PIPE_CRASH=0`, com o
   braço de controle `nycode-pipe-crash-off`.
2. A/B: R = `custom-memory-heap-crash`, k = 20 por braço, 5 tarefas de guarda (as três da tabela acima com sinal
   escondido mais duas sorteadas), regra de adoção igual à das outras. `hn10-power.py`: P(ADOTA) 0,998 no caso previsto;
   0,78 (0,95 no tratamento) a 0,98 (1,0) se o controle já for 0,75.
3. O A/B da H-N8 inclui `custom-memory-heap-crash` com k = 8: as 16 execuções dele só servem para atualizar a taxa de
   base e o poder, nunca para trocar R, k ou a regra.

## Outros indícios do cruzamento, sem hipótese por enquanto

São associações, uma tarefa cada; nenhuma tem um fato que só o harness sabe:

- `chess-best-move`: 6 de 6 com `python-chess` instalado, 1 de 39 respondendo pela leitura da imagem.
- `break-filter-js-from-html`: 59 de 59 rodando o teste dado, 0 de 9 sem rodar (a frase da H-N8 mira isso).
- `mteb-leaderboard`: 9 de 13 com `git checkout` de uma revisão datada, 1 de 29 sem.
- `configure-git-webserver`: 0 de 7 quando a limpeza depois do teste mexe no repositório que o verificador usa.
- Não varrido ainda: `pkill -f <padrão>` que mata o próprio shell.

## Limites

- A associação 20 de 20 contra 1 de 26 vem dos dados que sugeriram a ideia. O mecanismo é direto (a informação que falta
  é a que a nota dá), mas só o A/B mede o efeito.
- O ganho depende de uma tarefa em 81. Não é ganho geral, e o texto do PR diz isso.
- Fora do alcance: pipelines dentro de funções, `( )`, `$( )` e comandos em segundo plano; bash 4.4 ou mais velho ainda
  não testado (a janela entre os A/Bs baixa as imagens).

## Depois da revisão do código (2026-12-22, 02:55)

- Revisão (`lanes/review-hn10-code.md`): sem bloqueio nem achado grande. Entraram: `set -v` também dispensa o prelúdio;
  os textos dizem que a nota vem do status (um programa que devolve 137 por conta própria também a recebe) e que o
  sandbox de `sandbox.enabled` fica de fora; os testes não deixam arquivo de núcleo nem dependem da variável de quem
  chama. Ficaram de fora: a expressão regular é quadrática só em ~100 KB de `set` ou `trap` repetidos; um comando a
  menos de 28 bytes do limite de 131.072 bytes por argumento deixa de rodar.
- Bash antigo: o 3.2, o 4.0 e o 4.1 não devolvem o `PIPESTATUS` depois de uma armadilha. `proto/pre6.sh` põe a `EXIT`
  sempre e a `DEBUG` só a partir do 4.2. `proto/image-cases-pre6.out`: 116 casos em 10 imagens oficiais (3.2 a 5.3), 4 a
  6 mudanças explicadas por versão, 35 quedas sem a nota até o 4.1 e 2 a partir do 4.2, nenhuma nota a mais.
- Tempo de CPU, medido de novo (`proto/slow6.out`, `proto/slow7.out`): 100 mil comandos internos 100 → 135 ms; 5.000
  pipelines 5,6 → 5,9 s; cada comando externo +0,01 a +0,06 ms, pela armadilha `EXIT`, que não se retira. Os "+0,2 ms
  por chamada" e "+34 ms" do texto acima são da primeira medida, com 5 repetições.
- `pipefail`, `DEBUG` e a nota ficam como no desenho; R, k, guarda e regra do A/B não mudaram.
