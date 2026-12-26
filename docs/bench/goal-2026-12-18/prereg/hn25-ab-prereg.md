# Pré-registro: A/B da H-N25 (sem teste em jogo, a conferência copia cada regra do pedido), goal de 2026-12-17/18, ciclo 45

RASCUNHO de 2026-12-23 às 13:04, escrito antes de qualquer chamada paga do A/B e antes de o PR existir. Fecha quando a
cabeça do PR entrar nas ferramentas. Análise, triagens e fontes: `research/cycle45/` e `research/cycle42/`. O sha256
deste arquivo e das ferramentas vai para o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no
PR dos dados.

## O que muda

- PR da H-N25 (branch `feat/headless-quoted-check`, cabeça `ed5fdf4f8082da734bbafe3958208235ef76559f`, em cima da branch
  do #662 e do `main`): na sessão headless de topo, a frase de verificação do `<headless>` passa a ser outra quando as
  duas coisas valem: o primeiro pedido não fala em teste, não aponta para um documento nem pede o melhor resultado
  possível, e o diretório de trabalho está num repositório git sem arquivo de teste à vista (nomes; até 10.000
  entradas). A frase nova manda escrever a conferência antes do trabalho, num arquivo temporário, com cada regra e
  exemplo do pedido copiado num comentário e uma asserção embaixo, rodá-la antes da resposta final, e pular tudo isso se
  nenhum arquivo muda. No resto fica a frase da H-N8, byte a byte. Uma sessão retomada por outro processo lê o primeiro
  pedido dela; não muda nada aqui, onde cada execução é um processo só.
- Hipótese: em `plan-people-store-v2` a asserção repete a leitura errada do código, porque os dois saem de memória na
  mesma mensagem; copiar a regra acima da asserção obriga a relê-la.
- O que motivou (visto antes, não é evidência): nas execuções lidas nos ciclos 42 e 43, 87 de 88 com a regra copiada
  passaram, e 112 de 182 sem ela.
- O que o emulador já mostrou (API real, contêiner sem `python`, teste oculto da suíte, 2026-12-23):
  `plan-people-store-v2` 20 de 20 contra 5 de 20 com a frase da H-N8; as outras sete tarefas `plan` 28 de 28 nas duas;
  os três pedidos que devem virar pergunta 60 de 60; oito pedidos do dia a dia 32 de 32; custo 0,99 vez nas oito tarefas
  `plan`. Nenhum arquivo de conferência ficou no projeto.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`; cabeça nova exige emenda) mais um commit local (`ab-hn25-checkout.sh`,
  branch `diag/ab-hn25`, nunca enviado) com o braço de controle, que não existe no PR (`hn25-control-arm.py`): com
  `NYCODE_AB_OLD_VERIFY=1`, a constante da frase nova vale a frase da H-N8. O conteúdo desse commit é conferido byte a
  byte no checkout e no lançamento (`--verify`): o tratamento é o PR.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento) e `nycode-verify-after` (controle: a frase da H-N8 em
  todo pedido).
- **Só as tarefas em que o pedido muda:** 11 das 50 internas, as de `s4` menos `plan-ask-contradiction`, cujo pedido
  fala em teste. Nas outras 39 os dois braços mandam os mesmos bytes: ou o repositório tem teste (28), ou o pedido pede
  testes (11).
  - k = 20 no alvo, `plan-people-store-v2`, e nas três `ask` (`date-format`, `merge-payments`, `purge-scope`): são
    baratas, e uma perda pequena nelas custaria à parte interna do critério (a) tanto quanto o alvo dá.
  - k = 5 nas outras sete.
  - 115 execuções por braço, `--jobs 3`, os dois braços de uma tarefa um depois do outro em ordem sorteada (semente
    20261231).
- **Sem parte do Terminal-Bench.** Uma sonda sem tokens rodou a função do próprio PR dentro da imagem de cada uma das 89
  tarefas do manifesto (`research/cycle45/tb-probe.out`): só `fix-git` muda de frase. No emulador, com a imagem e o
  verificador oficiais, 10 de 10 nas duas frases, com o mesmo custo.
- **Desvio da regra 5 do goal ("controle = main atual"), decidido por mim e registrado aqui:** o controle é a frase da
  H-N8, já adotada e ainda sem merge, porque a H-N25 só substitui essa frase numa parte dos pedidos. Contra o `main` de
  hoje a comparação misturaria as duas. Nenhum texto diz que isto é ganho sobre o `main`.
- A regra de teste da H-N3r não está em nenhum dos braços: na integração ela só vai a projetos com teste, e nenhuma das
  11 tem.
- Regras de contas, token, arquivo e desvios: as da H-N8 (`hn8-ab-prereg.md`, com as emendas dela). Internas sem
  servidores MCP (`NYCODE_MCP_CONFIG=…/empty-mcp.json`); no fim, `mcp-free.py` recusa a medida se uma execução ofereceu
  `codemode`. Começo pela regra das internas (`wait-host.sh`): elas rodam na máquina, fora de contêiner, e usam de 5 a
  180 s dos 600 a 900 s que têm.
- Checagem de manipulação, antes de qualquer custo (`hn25-manip-check.sh`, sem tokens): o bundle contra o servidor
  falso, seis vezes. Num repositório sem teste, os dois pedidos têm de ser iguais trocada uma frase pela outra; num com
  teste e fora de um repositório, iguais byte a byte.
- Guarda do mecanismo: nas 11 tarefas, o primeiro pedido do tratamento tem de ter de 26 a 42 tokens a mais que o do
  controle (34 pela contagem do provedor, `research/cycle45/count.out`). Uma tarefa fora disso é NÃO MEDIDO.

## Estatística

- Bootstrap: 20.000 reamostras, semente 20261231, das execuções de cada braço em cada tarefa, acerto e custo juntos, com
  as tarefas fixas: diz do ruído das execuções nestas tarefas, não de outras. IC90 pelos percentis 5 e 95.
- US$/acerto do braço = soma dos custos médios por tarefa / soma das taxas de acerto, nas 11 tarefas.
- Um NÃO MEDIDO não é adoção nem rejeição; um novo lançamento pede emenda com a causa, uma vez só.

## Regra de adoção (caminho A do goal: acerto primeiro, custo segundo)

ADOTA quando as quatro valem; senão, NÃO ADOTA:

1. P(taxa do tratamento > taxa do controle em `plan-people-store-v2`) ≥ 0,80;
2. US$/acerto nas 11 tarefas: tratamento ≤ 1,25 vez o controle;
3. nas três `ask`, aprovações do tratamento ≥ as do controle − 2 (de 60), e nenhuma com 3 ou mais a menos;
4. nas outras sete, aprovações do tratamento ≥ as do controle − 2 (de 35).

- ADOTA: o PR segue para a integração, no lugar do #662 nesses pedidos, e as regras do custo somado e do prefixo valem
  para a soma. NÃO ADOTA: fica o #662. Não há rodada de correção do texto: as duas da H-N22, que é a mesma frase, já
  foram gastas.

## Poder (`hn25-power.py`; saída em `research/cycle45/power.out`)

- Condição 1, exata: 0,94 se as taxas forem 0,95 e 0,65 (a do A/B da H-N8); 0,84 com 0,90; 0,56 com 0,80; 1,00 com 0,95
  contra 0,40. Sem efeito nenhum, 0,15 a 0,16: a adoção falsa da regra P ≥ 0,80.
- Condição 3, só o total: para por acaso em 0,05 com 2% de falha nos dois braços; em 0,35 e 0,82 se o tratamento falhar
  5% e 10%. Condição 4: 0,20 e 0,62 com 5% e 10%.
- Condição 2: passa em 0,99 com custo por execução 1,20 vez, em 0,35 com 1,30.
- Tempo: ~0,8 h. Custo ~US$ 6.

## Desfechos

- Primário: a decisão acima.
- Descritivos, não decidem: aprovações e custo por tarefa; em quantas execuções a regra foi copiada, a conferência ficou
  no projeto ou o modelo não escreveu nenhuma (`research/cycle45/checks.py` sobre as transcrições); carga da máquina.
- Relato: qualquer texto diz que ADOTA vem de 1 tarefa de 50, escolhida depois de ver os dados dela, com uma frase lida
  nela dezenas de vezes no emulador; que o controle é a frase da H-N8; e que nas outras tarefas o que se mostrou é "sem
  sinal de dano".

## Previsão (escrita antes dos dados)

- `plan-people-store-v2`: tratamento 18 a 20 de 20, controle 10 a 15.
- As três `ask`: 58 a 60 de 60 nos dois. As outras sete: 34 ou 35 de 35 nos dois.
- US$/acerto nas 11: 0,90 a 1,10 vez o do controle.
- Decisão prevista: ADOTA.
- O que mostraria que a ideia está errada: o tratamento em 15 ou menos no alvo, com a regra copiada em poucas execuções
  (o agente real obedece menos que o emulador); ou uma `ask` em que o modelo, ocupado em escrever a conferência, deixa
  de perguntar.

## Emendas
- 2026-12-23 19:37, antes de qualquer chamada paga e de qualquer dado deste A/B: **FECHADO.** PR #672 aberto com o gate
  verde, cabeça `ed5fdf4f8082da734bbafe3958208235ef76559f`; a base e as diferenças de `packages/` e de `bench/` foram
  gravadas nas ferramentas por `helpers/fill-ab-consts.py`.
