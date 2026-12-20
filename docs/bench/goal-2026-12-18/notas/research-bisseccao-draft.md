# Onde o Nycode perde para o Pi no Terminal-Bench 2.1: bissecção (2026-12-18)

Pedido do dono (2026-12-18 ~14:00): descobrir em que trecho ou módulo o Nycode perde para o Pi, desligando e testando
as peças, já que o Nycode é um fork do Pi. Rascunho; os números finais entram quando o E4 e o E5 terminarem.

## Método

1. Sonda de custo zero (`goal18-tools/probe/`): um servidor local responde como a API e manda o agente executar um
   roteiro fixo de chamadas de ferramenta; grava cada pedido. Mesmos flags que o Harbor usa nos braços do TB. Compara o
   pedido e o resultado de cada ferramenta do Nycode (`main`) e do Pi 1.8.0.
2. Emulador (`goal18-tools/emu/emu.py`): um laço mínimo que manda à API real o pedido no formato exato de cada harness
   (blocos de sistema, ferramentas, parâmetros, cabeçalhos, marcadores de esforço, `cache_control`, formato dos
   resultados), roda as ferramentas no contêiner Docker da própria tarefa e roda o verificador da tarefa. Cada
   diferença liga e desliga sozinha. Não é o Pi nem o Nycode: é um instrumento cuja única variável é o que cada
   harness mostra ao modelo. Não reproduz o completion gate, o aviso de sintaxe, a compactação nem os retries.
3. Diagnóstico no harness real (`~/source/nycode-diag-g18`, branch local `diag/g18-gap`, nunca mergeada): suíte
   `diag_gap` com 11 tarefas do gap e chaves de ablação repassadas ao contêiner.

## Resultados

### Sonda (custo zero)

- Parâmetros do pedido iguais (modelo, `max_tokens`, thinking adaptativo, esforço por marcador); raciocínio
  assinado volta igual nos turnos seguintes.
- Prompt de sistema: nome, `replaceAll`, Pi tem `<docs>`, Nycode tem o contrato headless de 2 linhas.
- Ferramentas: descrição do `read` (linhas numeradas), esquema do `bash` (prazo padrão 600 s e máximo 1.800 s no
  headless), `replaceAll` no `edit`.
- Resultados: linhas numeradas no `read`; aviso de sintaxe no `write`; guard nega `rm -rf` e `pkill -f`; variáveis
  do `shellCommandPrefix`; dica a mais em falha de `edit` e em prazo do `bash`. Casos extras iguais nos dois: tabs,
  UTF-8, CRLF, binário, linha de 60 KB, stderr e código de saída, processo e servidor em segundo plano, ANSI,
  heredoc, `read` com offset.

### Emulador

- E1 (`chess-best-move`, n=10): formato do Pi 1/10, do Nycode 2/10. A tarefa pede todos os lances vencedores (dois);
  o modelo acha um, nos dois formatos.
- E2 (10 tarefas do gap, n=4): Pi 0,775, Nycode 0,675; +10,0 pp, IC90 [-2,5; +22,5], P 0,885.
- E4 (11 tarefas, n=6, 4 configurações): (pendente)
- E5: (pendente)

## Conclusão

(pendente)

## Regra de decisão do E4, escrita antes do fim do E4 (2026-12-18 15:24 -03)

O que eu já vi do E4 ao escrever: só contagens parciais por configuração, em 24 e em 38 de 264 episódios (as quatro
configurações entre 5/9 e 6/10). Nenhuma leitura por tarefa.

- Configurações (fatorial 2x2): A `nycode` (prompt+ferramentas do Nycode, formatos do Nycode); B `pi`; C prompt e
  ferramentas do Pi com os formatos do Nycode; D prompt e ferramentas do Nycode com os formatos do Pi.
- Lacuna total G = B − A, com E1 + E2 + E4 juntos (`emu-summary.py e1-chess-1418+e2-gap10-1420+e4-bisect`), média
  por tarefa com peso igual, bootstrap por tarefa.
- Se P(G > 0) < 0,80 ou G < 3 pp: o formato do pedido não explica uma lacuna relevante; a bissecção do formato para.
  Próximo passo: o D2 no harness real (controle contra H-N1, que também mede o Nycode real de hoje contra o emulador).
- Senão, efeitos principais no E4: prompt+ferramentas = média(B, C) − média(A, D); formatos = média(B, D) −
  média(A, C). O fator com P(efeito > 0) ≥ 0,80 e maior estimativa é o culpado, e o E5 o divide:
  - prompt+ferramentas: `sys=pi,tools=nycode` contra `sys=nycode,tools=pi` (formatos do Nycode nos dois);
  - formatos: o Nycode sem `numbers`, sem `timeouts`, e sem `prefix+guard+hints`.
- E5: as mesmas 11 tarefas, n=6, intercalado, jobs 6 (~US$ 14). Termina antes das 17:30 (zona morta do token).
- Depois de escrever a regra (15:24), ao testar `emu-factorial.py` (15:25), vi uma linha parcial do E4 com 84 de 264
  episódios: interação +9,1 pp, IC90 [-13,6; +31,8]. Nada mais. A regra acima não mudou.
- Emulador v2 a partir do E5 (guard espelhando o real, ANSI mantido, cauda de linha enorme, texto e gatilho do
  lembrete iguais aos do produto); E1, E2 e E4 rodaram a v1. Nenhum caso de pkill, de linha enorme ou de guard além
  de 4 negações de `rm -rf` (todas certas) aparece nas transcrições da v1.
- E5 pronto (`emu/e5.sh prompt-tools | formats | nudge`); recusa começar depois das 16:50 (o token é lido uma vez e
  vence ~18:00).
- 15:45, antes do fim do E4 (vistos só os parciais já declarados): a regra virou código (`emu/e4-decide.py`) e roda
  sozinha quando o E4 termina (`emu/after-e4.sh`, run r9o5m205), que já dispara o ramo do E5. Esclarecimento escrito
  agora: se G passar e nenhum dos dois fatores chegar a P ≥ 0,80, a decisão é "inconclusivo" e não há E5.

## E4: resultado (2026-12-18 15:04 a 16:14) e decisão pré-registrada

- 11 tarefas, n=6 por configuração, intercalado, jobs 6 (264 episódios, 5 sem recompensa por erro, US$ ~19).
- Acerto médio por tarefa: A (Nycode) 0,633; B (Pi) 0,621; C (prompt+ferramentas do Pi, formatos do Nycode) 0,621;
  D (prompt+ferramentas do Nycode, formatos do Pi) 0,579. Custo por episódio: 0,072, 0,072, 0,077, 0,073.
- Efeitos (bootstrap por tarefa): G = B − A −1,2 pp, IC90 [−15,8; +12,1], P 0,450; prompt+ferramentas +1,5 pp
  (P 0,637); formatos −2,7 pp (P 0,294); interação +5,5 pp (P 0,709). Custo B/A 0,998x [0,851; 1,146].
- G agregado (E1 + E2 + E4, 14 tarefas): +2,6 pp, IC90 [−4,1; +10,4], P 0,706. Pela regra (P < 0,80 ou G < 3 pp):
  **o formato do pedido não explica uma lacuna relevante; a bissecção do formato para (sem E5).** O +10 pp do E2 não
  se repetiu (ex.: raman-fitting, E2 Pi 2/4 e Nycode 0/4; E4 Pi 1/6 e Nycode 4/5): ruído de n pequeno.

## O que sobra: o Nycode real abaixo do próprio formato do pedido

Nas 11 tarefas do E4, acerto médio por tarefa:

| Fonte | Acerto | Execuções |
|---|---|---|
| Emulador, formato do Nycode (E4, hoje) | 0,633 | 65 |
| Emulador, formato do Pi (E4, hoje) | 0,621 | 64 |
| Nycode real, finais de 12-17 (k=4) | 0,500 | 44 |
| Nycode real, todos os braços do goal de 12-11 (k=40) | 0,507 | 440 |
| Nycode 2.1.0 real, panorama de 12-09 (k=2) | 0,591 | 22 |
| CC 2.1.336 real, panorama de 12-08 (k=2) | 0,636 | 22 |
| Pi 1.8.0 real, panorama de 12-09 (k=2) | 0,818 | 22 |

- As tarefas foram escolhidas pela vantagem guardada do Pi (k=2), o que infla o 0,818 do Pi (seleção depois do dado).
- O Nycode real guardado (0,50) fica ~13 pp abaixo do emulador no formato do próprio Nycode (0,633). O emulador não
  tem o laço real (completion gate, aviso de sintaxe, retries, fallback), roda o agente fora do contêiner (no TB real
  o agente roda dentro, com 1 CPU e a memória da tarefa) e rodou hoje, com carga baixa; os braços guardados rodaram com
  carga de até ~45.
- Próximo teste: o braço de controle do D2 (Nycode real de hoje, k=4, mesmas 11 tarefas, carga baixa, 18:05). Perto de
  0,63: a lacuna guardada era condição de medição; perto de 0,50: o harness real perde algo que o formato do pedido não
  explica, e a bissecção passa para o laço real e o ambiente do contêiner. A rodada (i) mede o Pi real nas mesmas
  condições (k=4, intercalado) e fecha a comparação.
