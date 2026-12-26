# Resultado digitado, que nenhum programa calculou nem conferiu (2026-12-23)

Pesquisa da H-N19 (ADR-0070). Dados: 3.578 execuções guardadas do Nycode no Terminal-Bench 2.1 e as internas da rodada
(i) do goal de 2026-12-18.

## O que se viu

Em algumas execuções curtas o modelo lê a entrada, resolve de cabeça e grava o resultado com `echo` ou here-document.
Nenhum programa roda.

| Execuções que terminam com resposta | Quantas | Falham |
|---|---|---|
| todas | 3.412 | 15% |
| 8 chamadas ao modelo ou mais (as do lembrete da ADR-0061) | 1.164 | 17% |
| resultado digitado, nenhum programa (o gatilho do código) | 83 | 46% |
| nas suítes internas, 126 execuções da rodada (i) | 0 | |

As 83: `chess-best-move` 39 (38 falham: a tarefa pede todos os lances vencedores e o modelo dá um, ou um errado),
`constraints-scheduling` 41 (todas passam) e `torch-tensor-parallelism` 3. As execuções de xadrez que instalam o
`python-chess` por conta própria passam.

## Fontes

- Zhou et al., "Solving Challenging Math Word Problems Using GPT-4 Code Interpreter with Code-based Self-Verification",
  ICLR 2024
  (<https://proceedings.iclr.cc/paper_files/paper/2024/file/12c45a68e8433b21b91cd47731387fa4-Paper-Conference.pdf>): no
  MATH, 69,69% sem conferência, 69,29% com a conferência em prosa e 73,54% com a conferência que roda um programa. Outro
  modelo e outra tarefa: vale a direção, não o tamanho.
- Gou et al., CRITIC, ICLR 2024
  (<https://proceedings.iclr.cc/paper_files/paper/2024/file/fef126561bbf9d4467dbb8d27334b8fe-Paper-Conference.pdf>): a
  correção com ferramentas melhora; "exclusive reliance on self-correction without external feedback may yield modest
  improvements or even deteriorate performance".
- Huang et al., "Large Language Models Cannot Self-Correct Reasoning Yet", ICLR 2024
  (<https://arxiv.org/html/2310.01798>): no GSM8K, GPT-4 Turbo cai de 91,5% para 88,0% depois de uma rodada de
  autocrítica sem ferramenta.
- Projeto de origem (`upstream/main` em `24110871cb`, 2026-12-23): nenhum pedido de conferência no fim da vez, nem
  trabalho recente nessa área.

## Emulador (API real, ferramentas na imagem da tarefa, verificador oficial)

A execução vai até a resposta final uma vez; quando o gatilho dispara, o contêiner é copiado e segue em ramos, um por
texto. O verificador lê também o estado como estava. Previsão e regra escritas antes de cada conjunto.

| Conjunto | Dispara em | Sem nada | Lembrete da ADR-0061 | Texto próprio |
|---|---|---|---|---|
| `chess-best-move` | 15 de 20 | 2 de 15 | 2 de 9 | **15 de 15** |
| `constraints-scheduling` | 6 de 6 | 6 de 6 | 6 de 6 | 6 de 6 |
| fora do benchmark, cinco casos com resposta única | 27 de 30 | 26 de 27 | | 27 de 27 |
| fora do benchmark, segundo conjunto, maior | 18 de 24 | 13 de 18 | | **18 de 18** |
| fora do benchmark, um resumo em prosa | 6 de 6 | 6 de 6 | | 6 de 6 |

- Os casos de fora são tabuleiros de Othello, Connect Four, Go e cinco em linha, listas de compras, uma linha de crontab
  e um horário. O primeiro conjunto saiu fácil demais, e por isso há um segundo; os dois contam.
- Das 53 execuções que já estavam certas quando o pedido veio, nenhuma ficou errada em nenhum ramo do texto próprio.
- O texto tem duas redações, medidas lado a lado no primeiro conjunto de fora, sem diferença. Ficou a que diz "If a
  program can", por causa da prosa.
- Custo do pedido: US$ 0,003 a 0,016 e 3 a 15 s por execução alcançada.

## Limites

- No benchmark o ganho está numa tarefa só. O mecanismo é geral (não lê a tarefa nem a resposta), mas o efeito no TB
  inteiro é pequeno: 0,5 a 1 pp.
- O emulador não é o produto: sem o tratamento de cache do Nycode e com o pedido da rodada (i). A prova é o A/B
  pré-registrado.
- Uma execução que lê uma contagem de um programa fora da lista e a digita não dispara; é de propósito.
