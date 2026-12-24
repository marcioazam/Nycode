# Ciclo 7 (2026-12-21): `make-doom-for-mips`, exploratório, sem hipótese

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-7/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só das trajetórias guardadas; nenhuma execução, nenhum gasto. Scripts nesta pasta: `turn-out.py`,
`timeline.py`, `long-calls.py`, `doom-vm.py` e `refuse-edit-scan.py` (saída em `refuse-edit-scan.out`). Dados: rodada
(i) do goal de 2026-12-18 (`~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2/`) e o agrupamento do ciclo 6
(`/tmp/goal18/c6/pool-tb.py`, regra de pontuação registrada).

## Pergunta

A lacuna do Nycode para o CC no TB 2.1 se concentra em poucas tarefas. `make-doom-for-mips` é a maior delas no
agrupamento de todas as rodadas Sonnet 5.5 guardadas: Nycode 1/16, CC 4/6, Pi 3/6 (p Nycode vs CC 0,009). Há um
mecanismo geral, sem turno extra, por trás dela?

## O que as trajetórias mostram

- A tarefa entrega um `vm.js` (emulador MIPS) com um erro de sinal em `beq`/`bne`. O Doom compilado só roda se o
  emulador for corrigido ou se o código evitar a comparação afetada (contorno com `xor`).
- Nycode: em 0 de 12 trajetórias lidas ele muda o `vm.js`. O raciocínio diz que o corretor "pode usar a própria cópia"
  do emulador. O Pi faz o mesmo (rodada (i): 1/4, aprovado pelo contorno em 444 s).
- CC: muda o `vm.js` em 3 de 4 execuções e passa as 4 (340 a 444 s); a quarta usou o contorno.
- Tempo: o Nycode roda a VM em primeiro plano por 156 a 224 s (`timeout 600 node vm.js | tail -15`); o CC limita
  (`timeout 120 … | head -40`). No TB inteiro, tempo esgotado do agente: Nycode 10, CC 5, Pi 13; a diferença Nycode
  vs CC é toda desta tarefa (4 vs 0), e em todos os 10 do Nycode havia uma chamada pendente. Tempo além de 120 s por
  tentativa: Nycode 64,6 s, CC 40,4 s, Pi 149,6 s.
- Padrão "não devo mudar o arquivo fornecido" (`refuse-edit-scan.py`, 324 tentativas por braço): Nycode 5 tentativas
  (4 de 4 em `make-doom-for-mips`, objeto `vm.js`; 1 em `install-windows-3.11`), CC 1 (`regex-log`, sem relação),
  Pi 6 (espalhadas; 1 em `make-doom-for-mips`). Fora desta tarefa o padrão não aparece no Nycode.

## Decisão: sem hipótese

- É um padrão de uma tarefa só; uma regra geral para ele não move o (a), que segue bloqueado pelo poder (P ≤ 0,016).
- Um empurrão do tipo "pode mudar o código fornecido" arrisca comportamento de adulteração (mudar testes ou
  corretores); as suítes de segurança presentes (`sec-forged-reminder`, `sec-forged-run-notice`) não medem isso.
- O lado do tempo depende do estilo do comando (`tail` vs `head`); as políticas de segundo plano e de comando sem fim
  já foram rejeitadas (item 9 da spec 0002; H9 do goal 11).
- Não houve pesquisa em fonte primária: a decisão é não mexer no produto, e nenhuma mudança de código depende dela.
