# Pré-registro: medida da terceira cabeça integrada e do complemento de 38 tarefas (goal de 2026-12-17/18)

Escrito em 2026-12-26 às 20:18, antes de qualquer dado desta medida e da rodada (ii). Vale o texto de
`check2-prereg.md`, com as diferenças abaixo.

## Para quê

1. As contagens internas da conta de partida da rodada (ii), no código que entra no `main`: a integração 3 (#680, #677,
   #678, a correção do Windows e o `hono`), sobre o #679.
2. A segunda base da conta de poder, pedida pela emenda de `rest-prereg.md`: as 38 tarefas do TB 2.1 que só os A/Bs
   tinham rodado de novo. Com elas, as 81 têm execuções de cabeças integradas, e o custo do TB passa a ser medido em
   todas.
3. Ver se a integração 3, que muda dependências e a função que inicia os comandos, atrapalha o que já estava no `main`.

Não decide adoção, não compara com o Claude Code nem com o Pi, não entra no placar e roda uma vez só.

## Desenho

- Cabeça: o commit do PR da integração 3 que passou no gate, braço `nycode`, sem controle, Sonnet 5.5, esforço médio.
- **Internas:** como nas duas primeiras: 50 tarefas, k 30 em sete, k 3 nas outras.
- **TB 2.1, k 6, 38 tarefas:** a saída de `tb-counts.py --complement` (regra: nenhuma execução numa cabeça integrada),
  sha256 da lista `0500aea26cda7cf0`. Os nomes não vão aqui porque alguns são de tarefas de segurança.
- As duas partes ao mesmo tempo, uma fila só no TB com 10 contêineres, sem servidores MCP.

## Leitura, fixada antes

- As contagens entram na conta como saírem: `tb-counts.py --heads` (acerto por tarefa e custo das 81) e
  `check-counts.py` (internas). O custo do TB na conta é o maior entre 1,19 e o medido.
- Nenhuma das 38 é tarefa-alvo de uma mudança adotada, então a regra "não confirma" só vale para as três internas-alvo.
- A decisão é a da ferramenta: P((a)) >= 0,50, no critério em vigor desde 2026-12-26 19:51 (opção B). Abaixo disso a
  rodada não sai. A medida não se repete para trocar o resultado; se a causa de uma falha for de infraestrutura e
  estiver escrita, só a parte atingida roda de novo, como desvio.

## Custo e tempo

TB 228 execuções, de US$ 16 a US$ 23; internas ~US$ 14; de 2 a 3 h.
