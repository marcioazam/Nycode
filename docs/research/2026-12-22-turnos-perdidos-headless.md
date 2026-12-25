# Turnos perdidos e cache regravado no modo headless (2026-12-22)

Hipótese H-N11 do goal de 2026-12-17/18, ciclo 27 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). A análise só leu
execuções guardadas, sem chamada ao modelo. Nenhum custo novo foi medido antes do pré-registro do A/B.

## Problema

Quatro desperdícios pequenos se repetem numa execução `-p` e não mudam o resultado, só o custo e o tempo. Os exemplos
são da rodada (i) (Terminal-Bench 2.1, `main` em `7423f7fe2f`, Sonnet 5.5 em esforço médio).

**1. O modelo chama um programa que a imagem não tem.** Em `regex-log` a execução tem duas ou três mensagens, e a
primeira se perde inteira:

```console
$ cd /app && python3 - <<'E'
(a expressão regular, montada e testada em Python)
/bin/bash: line 2: python3: command not found
Command exited with code 127
```

A mensagem seguinte escreve a mesma expressão de novo, agora só com o shell. O modelo pagou duas vezes pelo mesmo texto,
e o harness sabia desde o início que não havia `python3` ali.

**2. Um comando passa de cinco minutos e o cache do prompt vence.** O pedido seguinte grava o prompt inteiro outra vez,
a 1,25 vez o preço da entrada, em vez de lê-lo a 0,1 vez. O produto já tem um aquecedor que refresca o cache antes do
fim, mas ele só age quando a economia estimada passa de US$ 0,05.

**3. O `read` começa antes de o `bash` da mesma mensagem acabar.** Em `path-tracing`, uma mensagem tem um `bash` que
gera `/tmp/a.png` em 1,3 s e um `read` desse arquivo. O `read` roda junto, falha em 3 ms com "ENOENT: no such file or
directory", e a mensagem seguinte repete o mesmo `read`.

**4. Duas linhas do prompt fixo não servem ali.** São ~68 tokens em cada pedido.

## Perguntas

1. Quanto custa cada um, em US$ e em tempo, e em quantas tarefas?
2. Que mudança evita o desperdício sem mexer no acerto e sem aumentar o prefixo do pedido?
3. O que os outros harnesses fazem?
4. O upstream ou este repositório já decidiram algo parecido?

## Evidência interna (sem gasto)

Fontes: as 324 execuções do Nycode na rodada (i) (2.582 turnos, US$ 27,82) e, para as frequências, as 3.578 execuções
guardadas do TB 2.1. "Alto" conta o custo inteiro do turno perdido; "baixo", o menor entre ele e o turno seguinte,
porque parte do trabalho não se perde.

### Programa ausente

- Das 81 imagens do TB 2.1, 79 foram medidas. Faltam: `bc` em 77, `xxd` e `sqlite3` em 76, `file` em 73, `make` em 67,
  `git` em 65, `gcc` em 57, `strings` em 55, `ps`, `pgrep` e `pkill` em 39, `python` em 38, `pip` em 32, `python3` em
  25.
- Na rodada (i), 152 turnos só tiveram chamadas que falharam por algo ausente: 63 no primeiro turno de `bash` e 89
  depois. O Pi tem quase o mesmo número (60 e 90): é um hábito do modelo, não do harness.
- Um aviso no primeiro resultado do `bash` chegaria tarde para os 63 primeiros. Custo por tarefa, média geométrica, com
  20 programas e 6 módulos do Python na lista: de 0,963x (alto) a 0,983x (baixo) com o aviso ali; de 0,943x a 0,969x com
  ele no prompt.
- No prompt, só com 14 programas: de 0,953x a 0,976x. Os 14 e seis módulos do Python: de 0,943x a 0,970x, mas perguntar
  por módulos pede um processo `python3` a mais no início de toda sessão.
- Os outros fatos do ambiente quase não custam turnos em 3.578 execuções: pacote apt inexistente 5 chamadas, `sudo`
  ausente 3, resolução de nome 0, permissão negada 44, em 5 tarefas.
- Com a frequência de todas as execuções guardadas, e não só das 4 da rodada (i), a previsão é de 1,4% (baixo) a 3,0%
  (alto) dos US$ do TB.

### Cache vencido

- Pausas acima de 300 s dentro de uma execução regravam o cache e custam 1,90% do total do Nycode e 1,45% do Pi. Vêm de
  poucas tarefas longas: `train-fasttext`, `rstan-to-pystan`, `extract-moves-from-video`, `feal-linear-cryptanalysis`,
  `compile-compcert`, `schemelike-metacircular-eval`.
- O refresco funciona: 63 dos 65 guardados só leram o cache, e os 17 pedidos reais depois de uma pausa refrescada leram
  o prompt anterior inteiro. Os outros 2 regravaram com a entrada ainda viva, por causa desconhecida.
- Sem refresco, 15 de 16 pausas de 300 a 600 s regravaram o prompt no Nycode e 15 de 19 no Pi. Com a entrada viva (menos
  de 300 s), nenhuma em 4.269 pedidos.
- Simulação sobre as pausas da rodada (i), refrescando sempre que perder o cache custa mais: 52 refrescos custam US$
  0,066 e poupam US$ 0,487. O saldo é 1,50% do custo, ou 1,29% se 1 em 13 pausas falhar como nos dados. Pisos de US$
  0,005 e 0,01 dão o mesmo; de US$ 0,03, a metade.
- O cache de uma hora já foi recusado no goal de 2026-12-13: encarece toda gravação (de 1,25 para 2 vezes o preço da
  entrada) e custaria ~17% a mais no TB 2.1.

### Leitura antes do fim do comando

- Em 3.578 execuções, 464 leituras falharam por isso, em 215 (6%). Outras 228, em 39 execuções, podem ter mostrado o
  conteúdo de antes do comando.
- A diferença de acerto dentro da mesma tarefa é de +0,001. O defeito custa turnos: 27 na rodada (i), 0,44% dos US$. O
  Pi tem o mesmo defeito (24 turnos, 0,35%).
- Fazer a leitura esperar quase não custa tempo: 2,8 s somados nas 324 execuções da rodada (i) e 53,1 s em 183,2 horas
  de ferramenta das sessões interativas do dono em 14 dias (11.127 mensagens com duas ou mais chamadas).
- Pôr também o `bash` em fila, como o Claude Code, custaria mais: 430 s nas 23,1 horas de parede do Nycode na rodada (i)
  (0,5%) e 2.122 s em 184 horas de ferramenta das sessões do dono.

### Texto fixo

- A linha que oferece as variáveis `NYCODE_*`: 1 de ~25 mil chamadas de `bash` cita uma delas.
- A linha sobre `edits[].oldText` repete a descrição que a ferramenta `edit` já leva no mesmo pedido.

## Evidência externa

| Afirmação | Fonte | Trecho |
|---|---|---|
| Claude Code: leituras em paralelo, `Bash` e edições em ordem | [documentação do Agent SDK](https://code.claude.com/docs/en/agent-sdk/agent-loop) | "Tools that modify state (like `Edit`, `Write`, and `Bash`) run sequentially to avoid conflicts." |
| API da Anthropic: a ordem é decisão do harness | [uso paralelo de ferramentas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use) | "Tools with side effects, shared state, or ordering requirements might be better run sequentially." |
| kimi-code: barreira completa desde 2026-12-04 | [commit 132c91a817](https://github.com/MoonshotAI/kimi-code/commit/132c91a817675805b5a3fdbdd7da7cba52009331) | "edits, writes, and non-read-only shell commands execute exclusively in sequence" |
| oh-my-pi: a leitura espera os comandos anteriores | [read.md](https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/tools/read.md) | "first waits for the batch's earlier commands" |
| oh-my-pi: chamadas de `bash` seguem em paralelo | [bash.md](https://raw.githubusercontent.com/can1357/oh-my-pi/main/docs/tools/bash.md) | "multiple non-pty bash calls in one message run in parallel" |
| Gemini CLI: agrupa as chamadas seguidas que podem correr juntas | [issue 30235](https://github.com/google-gemini/gemini-cli/issues/30235) | "batches each run of consecutive calls for which" |
| Meta-Harness: o retrato do ambiente poupa turnos de exploração | [arXiv 2603.28052](https://arxiv.org/html/2603.28052v1) | "exploratory turns that agents typically spend discovering what tools and files are available" |
| LangChain: o mesmo, como peça do harness no Terminal-Bench | [post de engenharia](https://langchain.com/blog/improving-deep-agents-with-harness-engineering) | "LocalContextMiddleware" |
| Gravar o cache de 5 minutos | [cache de prompt](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) | "Cache write tokens with a 5-minute TTL are 1.25 times the base input tokens price" |
| Ler do cache | [cache de prompt](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) | "Cache read tokens are 0.1 times the base input tokens price" |
| Usar o cache renova o prazo | [cache de prompt](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) | "The cache is refreshed for no additional cost each time the cached content is used." |

Os trechos foram conferidos por script nas páginas (`goal18-tools/research/cycle27/quotes-hn11.json`). Nenhuma das duas
fontes do retrato do ambiente mede essa peça sozinha: o Meta-Harness muda várias coisas ao mesmo tempo, e o texto da
LangChain descreve um conjunto.

## O que já foi decidido

- Upstream até `44c44ee218` (2026-12-21): nada sobre programa ausente. A ordem das chamadas é por ferramenta
  (`executionMode`), com a mesma corrida. O piso de US$ 0,05 do aquecedor veio de lá (`c596d09d9c`, #9668), sem razão
  escrita.
- Auditoria do Codex, item R-21 (`docs/audits/codex-vs-nycode/rejeitados.md`): recusou uma trava de leitura e escrita
  com envio das chamadas durante o streaming, por mudar o laço por um ganho de latência não medido. Aqui entra só a
  ordem, sem o streaming, e o motivo é um defeito medido.
- Auditoria do oh-my-pi, achado 17: trouxe `concurrency: "shared" | "exclusive"` (#471, `cc4d343c2b`). O cenário de
  aceite dizia que um `read` espera o `bash` anterior, mas o `bash` ficou como `shared` e o caso não foi coberto.

## Conclusão

Um PR com quatro partes:

- **A, ordem (todas as sessões, sem chave).** `read`, `grep`, `find` e `ls` passam a esperar as chamadas anteriores da
  mesma mensagem que podem mudar arquivos, e as seguintes esperam as leituras. Chamadas de `bash` continuam em paralelo
  entre si, porque a fila custaria ~0,5% do tempo de parede.
- **B, programas ausentes.** Uma linha depois de `<cwd>`, fora da parte em cache: `Not on PATH at start: python3, file`.
  Só com os que faltam entre 14 nomes, e só quando a busca prova o que o `bash` vai ver.
- **C, texto fixo.** As duas linhas saem. Com a linha nova, o prefixo encolhe de 22 a 50 tokens.
- **D, cache.** Enquanto uma ferramenta roda, o aquecedor refresca sempre que perder o cache custa mais do que o
  refresco.

B, C e D valem só no `-p` de topo em modelos da Anthropic e têm uma chave só (`harness.headless.savings`,
`NYCODE_HEADLESS_SAVINGS=0`), que é o braço de controle do A/B. Previsão: custo de 0,95x a 0,97x no TB 2.1, parede
parecida, acerto igual.

Rejeitados: o aviso no primeiro resultado do `bash` (pouco mais da metade do ganho), módulos do Python (um processo a
mais no início), outros fatos do ambiente (quase nenhum turno), barreira também entre chamadas de `bash` (tempo de
parede) e mover texto do prompt para o primeiro resultado só para o prefixo medido ficar menor (não poupa nada).

## Resultado (2026-12-25)

A parte A, a ordem das leituras, entrou como correção (ADR-0065). B, C e D não entraram.

- O A/B (k 20, 7 tarefas com corte previsto e 6 de guarda, 520 execuções) passou pela regra de custo escrita antes:
  custo por execução 0,859 nas sete (IC90 0,817 a 0,904) e 0,961 na guarda; no agregado das 81 tarefas a razão de
  US$/acerto é 0,997, porque as sete são baratas.
- Acerto: 136 contra 139 de 140 nas sete, 120 contra 120 na guarda. Três das quatro falhas do tratamento são em
  `sparql-university` (17 contra 20 de 20).
- Lido depois da decisão, nas 40 execuções dessa tarefa: nenhuma chega a uma conferência completa, salvo uma do controle
  que instala o pacote. Com a linha, o modelo escreve a consulta uma vez e entrega (23 escritas em 20 execuções); sem
  ela, tenta conferir, vê que falta o Python e reescreve (31 escritas). A economia vem em parte dessa revisão a menos.
- Decisão: o critério do goal passou a pedir 5 pontos de acerto sobre o Claude Code, e o custo já cabe na margem. Uns 2%
  de custo não pagam um risco de acerto. Isso foi decidido depois de ver os dados, e no sentido contrário ao da regra: o
  A/B mandava adotar.

## Lacunas

- A economia de B é estimada, não medida: um turno que falhou nem sempre é um turno poupado, porque o modelo pode gastar
  outro com o substituto.
- O modelo pode ler a linha como "instale isto". O A/B conta as execuções que instalam um dos programas da lista.
- As imagens do TB são contêineres mínimos. Na máquina de um desenvolvedor a linha é curta ou não aparece, e o ganho é
  menor.
- Tudo foi medido com o Sonnet 5.5 em esforço médio. As imagens `mteb-leaderboard` e `mteb-retrieve` não foram medidas.
- O `cost_usd` do Harbor não inclui os refrescos do cache, no Nycode e no Pi (0,39% e 1,12% na rodada (i)). O A/B soma
  os dois a partir dos arquivos de sessão.

## Consultas

- Perplexity e Keenable, na mesma rodada (ordem das chamadas de ferramenta de uma mensagem nos harnesses; retrato do
  ambiente no início da sessão), e leitura direta das páginas da tabela; cópias em
  `goal18-tools/research/cycle27/sources/`.
- Upstream: `git fetch upstream`; `git grep` e `git log -S` por `executionMode`,
  `CACHE_WARMING_MINIMUM_EXPECTED_SAVINGS` e "not on PATH".
