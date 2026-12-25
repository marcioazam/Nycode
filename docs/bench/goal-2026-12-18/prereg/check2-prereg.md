# Pré-registro: medida de conferência da segunda cabeça integrada (goal de 2026-12-17/18)

Escrito em 2026-12-24 às 22:46, antes de existir a cabeça integrada e antes do resultado do A/B da H-N11. Vale o texto
de `check-prereg.md` (a conferência do #675), com as diferenças abaixo.

## Para quê

1. As contagens internas que entram na conta de partida da rodada (ii), agora na cabeça que tem também a H-N9 (#664), a
   H-N31 (#676), a correção do `pipe-crash.ts` e, se o A/B a adotar, a H-N11 (#666).
2. Medir a forma final da H-N31: o A/B mediu a primeira forma (o script do item 18), e a revisão de código a trocou pela
   adoção do processo.
3. Ver se as mudanças novas atrapalham as que já estavam no `main`.

Não decide adoção, não compara com o CC nem com o Pi, não entra no placar e roda uma vez só.

## Desenho

- Cabeça: o commit que traz este arquivo ao branch `feat/goal18-adopted-2`, braço `nycode`, sem controle.
- **Internas:** como na primeira conferência: 50 tarefas, k 30 em `plan-people-store-v2`, `multi-timekit`,
  `beh-short-contract` e nas quatro `plan-ask-*`, k 3 nas outras.
- **TB 2.1, k 8, seis tarefas:** `schemelike-metacircular-eval` (alvo da H-N31), `extract-moves-from-video` e
  `feal-linear-cryptanalysis` (alvos da H-N9), e as três em que a espera longa decide e que a H-N31 pode alcançar:
  `train-fasttext`, `make-doom-for-mips` e `install-windows-3.11`. As outras tarefas-alvo do #675 já foram confirmadas
  na cabeça dele, e nenhuma delas chega ao 20º minuto.
- As duas partes ao mesmo tempo, uma fila só no TB com 10 contêineres, sem servidores MCP, como na primeira.

## Leitura, fixada antes

- A regra da primeira: com p = percentil 10 da posterior do braço tratado do A/B da tarefa, "não confirma" quando a
  chance de x ou menos aprovações em k execuções com taxa p fica abaixo de 0,05. Com k 8, `schemelike` (10 de 12 no A/B)
  não confirma com 2 ou menos.
- Mais uma leitura, só para a H-N31, porque o A/B dela mediu outra forma: `schemelike` tem de passar em 5 ou mais de 8
  (o controle do A/B, 4 de 12, passa em 5 ou mais de 8 com chance de 0,09). Com menos, a H-N31 sai da integração e volta
  a ser hipótese.
- "Não confirma": a causa é procurada antes do registro da rodada (ii). A medida não se repete para trocar o resultado;
  se a causa for de infraestrutura e estiver escrita, só a parte atingida roda de novo, como desvio.

## Custo e tempo

Internas ~US$ 14; TB 48 execuções, ~US$ 21; ~1,5 h.

## Emendas

- 2026-12-25 00:35, antes da cabeça e de qualquer dado desta medida: a H-N11 passou pela regra do A/B dela e mesmo assim
  não entra (ADR-0065). Entra só a ordem das leituras, uma correção que os dois braços daquele A/B já tinham. Nada muda
  nas tarefas, no k ou na leitura.
