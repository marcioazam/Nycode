## Rodada final (ii): pré-registro

<!-- Rascunho em ~/.local/state/bench/goal18-tools/round-ii-prereg-draft.md: escrito em 2026-12-19 15:21 (mtime),
revisado às 16:1x pela pré-revisão 1 (goal18-tools/lanes/review-round-ii-pre-{A,B,C}.md) e às 17:1x pela pré-revisão 2
(lanes/review-round-ii-pre2-{A,B,C}.md), com a rodada (i) ativa e sem ler nenhum acerto dela. A versão revisada na
pré-revisão 2 está em goal18-tools/history/round-ii-prereg-draft@pre2.md. Os campos entre <> são preenchidos depois
da análise de poder e do ciclo 3, antes de qualquer dado da rodada (ii); o desenho, a regra de k, a regra de partida e
as leituras ficam como estão aqui. -->

Registrado antes de qualquer dado dela, revisado pelo bench-reviewer antes do commit.

- Papel: é o veredito do goal, e só ela decide os critérios (a), (b) e (c) (regra 4 do goal). A regra 2 do goal
  autoriza só esta rodada final das referências depois da inicial. Se um critério falhar aqui, o registro diz que
  falhou; nenhuma referência roda de novo.
- Código medido: `<CODE_SHA>` (`CODE_SHA`), o `main` com as mudanças adotadas no ciclo 3, cada uma com A/B
  pré-registrado, bench-pr e code review.
- SHA da rodada: o `origin/main` no lançamento, o commit que traz esta seção e o arquivo de adoções. Ele descende de
  `CODE_SHA` e só muda `docs/` desde ele (o `round-ii-start.sh` recusa outra coisa), então o código compilado é o de
  `CODE_SHA`. Os `meta.json` da rodada gravam o SHA da rodada, e o veredito o recebe em `--sha`.
- Braços, modelo e ambiente: como na rodada (i). `nycode` com a camada do dono congelada (`.overlay-sha`
  `4e2b061ce284eb72`), `cc-vanilla` no Claude Code 2.1.336, `pi-vanilla` no Pi 1.8.0. Claude Sonnet 5.5, esforço
  medium, a conta do bench por assinatura, sem MCP, Harbor 0.27.0.
- Parâmetros, numa linha que o `round-ii-start.sh` lê desta seção (exatamente uma):
  `round-ii-params: CODE_SHA=<40 hex> K_MAX=<k> BUDGET_USD=<orçamento> SEED=<semente> ADOPTED=<sha256>`
  - `K_MAX` é um k da grade da análise de poder: 4, 6, 8, 10 ou 12.
  - `ADOPTED` é o sha256 de `docs/bench/goal-2026-12-18/round-ii-adopted.json`, o arquivo `--adopted` da análise de
    poder. Ele lista todas as mudanças adotadas, e só elas.

### Escolha de k e regra de partida

Fixadas antes de qualquer resultado da rodada (i).

- Ferramenta: `goal18-tools/power-round-ii.py` no modo de decisão (`--adopted`). Ela lê os perfis por tarefa da
  rodada (i) na leitura simétrica e simula a rodada (ii) lida como o `g18-verdict.py` a lê.
  - TB: a taxa por tarefa suavizada por Jeffreys e deslocada de volta à média observada do braço.
  - Internas: perfil beta-binomial empírico por braço. O par (α, β) sai da máxima verossimilhança marginal sobre
    todas as tarefas internas do braço, e cada rodada simulada sorteia a taxa de cada tarefa da posterior
    Beta(α + s, β + n − s). O plug-in s/n faria toda tarefa 3/3 determinística, e o Jeffreys por tarefa a faria
    falhar uma execução em oito; o ajuste conjunto deixa os dados fixarem a instabilidade.
  - Referências: o perfil de cada uma na rodada (i), suposto igual numa rodada nova.
- Mudanças adotadas: o arquivo `round-ii-adopted.json` (`--adopted`), com o sha256 nesta seção (`ADOPTED`).
  - TB, por mudança: `delta_acc_tb` e a razão do custo por execução no TB inteiro (`cost_per_run` do tratamento
    sobre o do controle), calculados como o `hn4-ab-analyze.py` faz. As tarefas fora do subconjunto R do A/B entram
    com o braço `nycode` da rodada (i), e o Δ do TB é a diferença média em R vezes n_R/N.
  - Internas: as contagens (s, n) do A/B em cada tarefa afetada, e a razão de custo das internas.
  - A ferramenta, e não o operador, desconta a maldição do vencedor: o efeito medido num A/B escolhido porque deu
    certo tende a ser maior que o verdadeiro. Por isso:
    - um Δ positivo entra pela metade; zero ou negativo, inteiro;
    - uma razão de custo abaixo de 1 entra pela raiz quadrada (metade em log); acima de 1, inteira;
    - numa tarefa interna, uma taxa do A/B acima da taxa da rodada (i) entra a meio caminho entre as duas;
    - uma tarefa interna sem execução válida do Nycode na rodada (i) não tem taxa de base: o arquivo de adoções que
      a traz é recusado (saída 2). Uma emenda revisada, antes de qualquer dado da rodada (ii), tira essa tarefa do
      arquivo, e ela segue sorteada pela priori;
    - várias mudanças somam os Δ e multiplicam as razões.
- Comando: `power-round-ii.py --wt <checkout da (i)> --tb <TB da (i)> --int <internas da (i)> --adopted <arquivo>`.
  - O modo de decisão fixa 1.000 rodadas simuladas, as 10.000 reamostras do próprio veredito, a grade
    k ∈ {4, 6, 8, 10, 12} e a semente 20261219, e recusa outros valores. Recusa também, antes de simular:
    - um dos três módulos do `bench/` que a simulação importa do checkout (`runners.py`, `stats.py`,
      `sota/stats_paired.py`) diferente do pin do `g18-verdict.py`;
    - uma entrada sem um dos seis grupos internos nos três braços, ou um `meta.json` do TB sem as 81 tarefas. Um grupo
      a menos tiraria uma condição do (a) e subiria o P;
    - um `meta.json` de braço do TB ausente ou com `n_official` diferente de 81, ou nenhuma tarefa do TB comum aos
      três braços;
    - um `schedule.json` com outro número de tarefas por grupo que o fixado (s8 12, s9 6, s11 2, s1-sec 8, s4 12, s5
      10) ou com um par (grupo, tarefa) repetido;
    - uma tarefa interna com execução num braço que o `schedule.json` da rodada (i) não lista no grupo dela.
  - Uma tarefa interna sem execução válida num braço da rodada (i) não sai da simulação: ela é sorteada pela priori
    ajustada daquele braço (a beta-binomial de todas as tarefas internas dele), com os custos do braço no grupo.
    Tirá-la subiria o P num grupo pequeno: na s11, com 2 tarefas, o limite inferior é a menor das duas diferenças, e
    com 1 tarefa basta uma diferença >= 0. A linha do log lista essas tarefas (`imputed`). No TB, uma tarefa que não
    é comum aos três braços fica de fora (1 de 81; nenhuma direção é afirmada).
  - Para as mesmas entradas, o resultado é sempre o mesmo. Ele roda de novo só quando as entradas mudam, numa adoção
    nova.
  - Cada execução grava uma linha no `power-decisions.log`, ao lado da ferramenta, antes de mostrar qualquer P, tabela,
    k* ou veredito. A linha traz: o sha256 da ferramenta, do arquivo de adoções, dos três módulos e de cada arquivo da
    rodada (i) lido (os `runs.jsonl`, o `meta.json` do TB e o de cada braço, o `schedule.json` das internas; campo
    `runs_sha256`); o HEAD do checkout e se ele está sujo; a versão do Python (a semente fixa só reproduz na mesma
    versão); as tarefas comuns por grupo interno e no TB, e as sorteadas pela priori; o k escolhido, os P e o veredito.
    Se a linha não pode ser gravada, a execução sai com 2 sem mostrar a decisão.
  - Decide a última linha do log com `adopted_sha256` igual a `ADOPTED`. O `round-ii-start.sh` confere que ela traz:
    o sha256 da ferramenta fixado na tabela abaixo; `k_star` igual a `K_MAX`; o veredito GO; o checkout limpo; os três
    módulos iguais aos pins do `g18-verdict.py`; e cada `runs_sha256` listado no `SHA256SUMS` da cópia da rodada (i)
    no `origin/main` (`docs/bench/goal-2026-12-18/round-i/SHA256SUMS`, escrito pelo `close-round-i.sh`; sem ele, o
    start sai com 2). Esta seção cita essa linha inteira: `<linha do power-decisions.log>`.
  - Se o `close-round-i.sh` não copiar um arquivo da rodada (i) por ter um padrão de segredo (`sk-ant-`, `Bearer` com espaço;
    o close sai com 1 e diz qual), o sha256 dele não entra no `SHA256SUMS`. Quando é um arquivo que a ferramenta de
    poder lê (um `runs.jsonl`, um `meta.json` ou o `schedule.json`), o start não parte: antes de qualquer dado da
    rodada (ii), uma emenda revisada deste pré-registro registra o desvio e põe o sha256 desse arquivo numa lista à
    parte, que o `check_adopted` passa a ler. Quando é outro arquivo (por exemplo `calls.log`,
    `resume-removed.jsonl` ou `audit.json`), o start parte, e o registro da rodada (i) cita o arquivo que ficou de
    fora e o motivo.
- k: o menor da grade cujo P((a)) = P(parte do TB em k) × P(parte interna), arredondado a 9 casas, fica a até 0,02
  do maior P((a)) da grade. Com 1.000 rodadas simuladas, cada P tem erro de Monte Carlo da ordem de 0,015 (o desvio
  padrão de uma proporção em 1.000 sorteios: 0,016 em P 0,5 e 0,013 em P 0,8). Num platô, o maior P sai do ruído, e
  o menor k dentro dele custa menos.
- Partida (GO), tudo junto:
  - round(P((a)), 9) >= 0,50 no k escolhido (o veredito GO do log);
  - a leitura da rodada (i) pelo `g18-verdict.py` (modo de leitura, leitura simétrica; passo `verdict-reading` do
    `close-round-i.sh`) e o prefixo do (c) na rodada (i) (passo `prefix` do `close-round-i.sh`, o `crit-c-prefix.py`
    com as referências da própria rodada). Bloqueiam a partida como "não passa", até a causa ser corrigida e
    conferida em dados guardados (a rodada (ii) daria o mesmo resultado, ou a leitura não diria nada):
    - em cada medida do (b) e no prefixo, "não passa";
    - "não medida" com qualquer motivo impresso que não seja a regra de 5% de infraestrutura (por exemplo, menos de
      40 tarefas com transcrição ou com o 1º pedido), e "não medida" sem motivo impresso;
    - qualquer recusa da leitura fora da lista fechada abaixo: arquivo ausente ou ilegível (restaura-se do arquivo
      durável), sha256 de ferramenta ou de módulo diferente do pin, versão de braço fora do pin, argumento, caminho
      ou checkout errado, módulo que não carrega.

    Não bloqueiam (lista fechada; esta seção cita cada caso com o motivo impresso): uma "não medida" pela regra de
    5% de infraestrutura; e uma recusa da leitura pelo conteúdo de um arquivo da rodada (i), que não roda de novo,
    com um destes motivos: "does not cover its round exactly", "says not_verified", "holds the same run twice", "is
    not JSON", "is not a JSON object", "has a rep that is not an int", "arms ... are not", "tasks is not a list of
    strings", "lists ... tasks, not the ...", "... and the ... tasks disagree", "do not share one
    preregistration_hash", "have different preregistration_hash", "pairs is not a list", "schedules a (group, task)
    twice", "groups ... are not", "tasks per group differ from the pinned sizes". Nesses casos falta a previsão do (b)
    ou do (c) pela rodada (i), mas a rodada (ii) é julgada pelos dados dela.
    Uma medida que bloqueia espera um A/B adotado que a reabilite:
    - no (b), o braço tratado do A/B contra a referência da rodada (i) nas tarefas do A/B, com o k da rodada (i), por
      `rule.compare` (margens 0,03 numa taxa e 1,10 numa razão, P >= 0,80, as regras de cobertura do (b), leitura
      simétrica): a medida reprovada passa contra as duas referências;
    - no prefixo, a regra do (c): P(Nycode menor) >= 0,80 contra cada referência, com pelo menos 40 tarefas. O A/B
      cobre pelo menos 40 tarefas do TB, e os primeiros pedidos vêm das transcrições do braço tratado dele. Comando,
      com `cwd` no checkout da rodada (i): `crit-c-prefix.py --round <pasta do A/B> --arm <braço tratado> --pi <TB da
      (i)>/arms/pi-vanilla/runs.jsonl --cc <TB da (i)>/arms/cc-vanilla/runs.jsonl`;
  - o `g18-startup.sh` passando no `CODE_SHA` (decide a primeira execução completa; ver "Veredito"). Cada `CODE_SHA`
    tem uma só execução decisiva. Um `CODE_SHA` novo vem de uma mudança adotada; um commit feito só para medir a
    partida de novo é um desvio.

  Esta seção registra os três itens: a linha do log; a leitura da (i), com o sha256 do
  `round-i-results/verdict-reading/verdict.json` e do `round-i-results/prefix.txt` (as saídas desses dois passos); e a
  saída do `g18-startup.sh` com o sha256 do `verdict.txt`. O `round-ii-start.sh` não lança sem o
  GO do log; os outros dois itens são conferidos pelo operador e pelo revisor do pré-registro. Sem os três, o ciclo
  continua com hipóteses novas e A/B. Sem hipótese restante, o goal é reportado como bloqueado, com a análise de poder
  como evidência.
- Não regressão nas internas: o pré-registro de cada A/B adotado traz uma conferência nas internas, fixada antes dos
  dados dele. Fica dispensada a mudança cujo caminho de código nenhuma execução interna do Nycode na rodada (i)
  percorreu, contado nas transcrições (por exemplo, o fallback de recusa da H-N4).
- Limites conhecidos do modelo de poder:
  - o produto supõe TB e internas independentes. Choques comuns, como o dia do provedor, dão correlação positiva, e
    então o produto é um limite inferior do P conjunto: a regra fica conservadora;
  - as linhas de infraestrutura não são simuladas, nem a regra de 5% de infra: o P fica levemente otimista;
  - a referência numa rodada nova é suposta igual à da rodada (i);
  - o perfil do Nycode no TB é o plug-in da rodada (i), sem incerteza de parâmetro (nas internas há a posterior);
  - o Δ adotado entra como um deslocamento único em logit, comum a todas as tarefas do TB;
  - o custo de cada execução simulada é sorteado sem relação com o acerto dela;
  - uma tarefa interna sorteada pela priori do braço ignora o resultado dos outros braços nela, e o P pode errar
    para os dois lados. Ele fica otimista quando o Nycode não tem execução válida numa tarefa em que as referências
    falharam, ou quando uma referência não tem execução válida numa tarefa fácil. O efeito fica nas tarefas
    listadas em `imputed`;
  - só o (a) é simulado. Para o (b) e o (c), a partida usa a leitura da rodada (i);
  - a s11 tem 2 tarefas em k3. Com 2 tarefas, o limite inferior do IC90 (BCa do `stats_paired`, com a semente e as
    reamostras do veredito) é a menor das duas diferenças por tarefa, conferido nas 28 combinações em terços
    (`goal18-tools/research/s11-ni.py`). A s11 só passa com o Nycode acertando, em cada uma das duas tarefas, pelo
    menos tantas execuções quanto a referência; uma execução a menos numa delas dá -0,33 e reprova. Isso decorre do
    texto do goal (cada grupo interno não inferior);
  - o erro de Monte Carlo de cada P, da ordem de 0,015 (acima).
- Orçamento do TB: `BUDGET_USD` >= 3× o máximo do plano em k. O `round-ii-prep.sh` lê a linha "Custo estimado" do
  `--dry-run` e recusa um orçamento menor.
- Orçamento das internas: o `internal-interleaved.py` passa `--budget-usd 100` por chamada (um braço numa tarefa, em
  k3). Esse teto não é conferido contra um plano e fica como não verificado.
- Sementes: `SEED`, sorteada antes e escrita aqui, governa só a ordem das internas (`internal-interleaved.py`). A
  ordem dos braços no TB vem da semente da suíte no `suites.toml` (20261113), a mesma da (i).

### Execução

- Antes: `sota recommend --goal sota` e o `--dry-run` do comando em k, no SHA da rodada (`round-ii-prep.sh`), com o
  retrato da configuração e das ferramentas na pasta da rodada, como na (i).
- TB 2.1: 81 tarefas, `--jobs 6`, semente do `suites.toml`, o mesmo comando da (i) com `--k K` e `--budget-usd
  BUDGET_USD`, em K_MAX ondas (K = 1 a K_MAX) na mesma pasta (`g18-round-ii-tb21-<sha12>`). As referências gravam no
  cofre da própria rodada (`g18-round-ii-refstore-<sha12>`).
- Suítes internas: 50 tarefas, k3, `--jobs 3`, os mesmos seis grupos da (i), com `internal-interleaved.py` e a semente
  `SEED`, na pasta `g18-round-ii-int-<sha12>`.
- Token: desde 2026-12-19 10:55 o bench usa o token de longa duração (`BENCH_CC_CREDENTIALS`). A regra das 8 h fica
  nos scripts, mas não espera: o `fresh-token.sh` volta na hora. A regra do goal (nenhuma execução nos últimos 30 min
  do token) vale sem esforço.
- Lançamento: `goal11-tools/launch-unit.sh g18-round-ii-start -- bash
  ~/.local/state/bench/goal18-tools/round-ii-start.sh`, numa unidade do systemd (`g18-round-ii-start`, log em
  `~/.local/state/nycode-runs/`). A unidade herda só o ambiente do gerenciador de usuário, mais `PATH` e
  `PYTHONUNBUFFERED`. O shell do agente tem nomes `NYCODE_*` que o `round-ii-armenv.sh` recusa. Conferido em
  2026-12-19 16:5x: numa unidade, "arm-switch check ok (8 keys)"; no shell do agente, recusa.
- Ordem e carga: `round-ii-run.sh` numa unidade do systemd (`launch-unit-ii.sh`, unidade `g18-round-ii`). O inibidor
  bloqueia sono, ócio, as teclas de suspender e hibernar e a tampa. Antes de cada tentativa, uma janela quieta
  (`wait-quiet.sh`), como na (i).
- O `round-ii-start.sh` só lança com:
  - esta seção no `origin/main`, uma vez só, com uma linha de parâmetros e `K_MAX` na grade (o `round-ii-prep.sh` e o
    `round-ii-run.sh` conferem de novo);
  - o `round-ii-adopted.json` do SHA da rodada com o sha256 `ADOPTED`, e a última linha do `power-decisions.log` para
    ele com o sha256 fixado da ferramenta de poder, `k_star` igual a `K_MAX` e GO;
  - a tabela de sha256 desta seção conferida nos arquivos, nas duas árvores externas e nos cinco testes, com cada
    linha da lista obrigatória, de cada árvore e de cada teste do `round-ii-pins.py` exatamente uma vez;
  - nenhuma mudança fora de `docs/` desde `CODE_SHA`, com cada renomeação contada pelos dois caminhos
    (`--no-renames`) e os nomes não ASCII sem aspas (`core.quotepath=off`);
  - nenhuma unidade de bench ocupada (`bench-busy.sh`), lida pelo `ActiveState` (um oneshot em curso fica em
    `activating`): `bench-pr` e `bench-nightly` (serviço e timer) e as unidades `g18-*`, `ab-hn4*` e `bench-*`. Ficam
    de fora as unidades da própria partida (`g18-round-ii-start`) e os timers transitórios que já dispararam
    (`elapsed`);
  - os alvos de sono, suspensão, hibernação e híbrido mascarados. O `suspend-then-hibernate.target` não é
    conferido: o serviço dele (`systemd-suspend-then-hibernate.service`) tem `Requires=sleep.target`, e o
    `sleep.target` mascarado o bloqueia.

  Depois, o `round-ii-prep.sh` faz todas as conferências dele (chaves de braço, pins, build do stage, dry run e a
  regra do orçamento) e só no fim tira de novo a conta do bench do pool das sessões. Assim nenhuma conferência do
  preparo falha depois de o pool mudar. Cada id tem de aparecer, exato, na lista que o `ma-disable.py` imprime; senão
  o preparo sai com 2.
- Chaves de braço: o `round-ii-armenv.sh` recusa a rodada se um destes nomes estiver definido, mesmo vazio, no
  ambiente dela ou no do gerenciador de usuário:
  - qualquer nome com prefixo `NYCODE_`, `PONYTAIL_`, `BENCH_`, `PELO_`, `PI_`, `CLAUDE` ou `ANTHROPIC` fora da lista
    permitida. A passada interna roda os braços no host com o ambiente inteiro (`bench/runners.py:700`,
    `run_env = {**os.environ, **env}`), então um nome desses mudaria um braço;
  - sempre, mesmo que a lista permitida os cobrisse: as chaves do `_ARM_ENV` do adaptador, `ANTHROPIC_WORKSPACE_ID`,
    `BENCH_ANTHROPIC_WORKSPACE_ID` e `BENCH_API_KEY_FILE`. Esta última trocaria o login por assinatura por chave de
    API nos três braços.
  - A lista permitida: as seis chaves do `bench.env` que o bench e a camada do dono usam (`BENCH_CC_CREDENTIALS`,
    `BENCH_JOBS`, `BENCH_MIN_FREE_GB`, `BENCH_OVERLAY_DIR`, `BENCH_PR_BUDGET`, `BENCH_REPO`), as três do gerenciador
    de usuário que só o provedor antigravity-acp lê, ou nada lê (`NYCODE_NO_LOCAL_LLM`, `NYCODE_AGY_CLIENT`,
    `NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION`), e as duas que a própria rodada define (`NYCODE_BUNDLE`,
    `NYCODE_MCP_CONFIG`).
  - Fora dos prefixos, o gerenciador de usuário tem também `OPENROUTER_API_KEY`, como na rodada (i). Nenhum arquivo
    de `bench/` a lê, a camada do dono só cita modelos do OpenRouter em limites de compactação por modelo
    (`compaction.modelOverrides`), e os três braços a recebem igual nas internas.
  - Roda no preparo e de novo no começo de cada onda e de cada passada interna, depois de ler o `bench.env`. Uma falha
    para a rodada na hora (saída 9), sem nova tentativa.
  - Depois do preparo, o `tests/test-armenv.sh` roda contra o checkout `-ii`. O driver do teste usa um `python3`
    falso e não chega ao `bench/run.py`.
- Árvores externas: o S1 roda runners fora do git (`bench/runners.py:32-34`). O `~/.claude/evals/run.py` roda o
  `cc-vanilla`; o `~/.pi/agent/claude-home/skills/pelo-em-ovo/scripts/run_pi.py` roda o `nycode` e o `pi-vanilla` e
  importa `run` e `sandbox` de `~/.claude/evals`; os casos ficam em `~/.claude/evals/cases/`. A tabela fixa as duas
  árvores, `~/.claude/evals/` e `~/.pi/agent/claude-home/skills/pelo-em-ovo/scripts/`, por um sha256 de árvore:
  - o sha256 das linhas `caminho NUL sha256(bytes) LF` de cada arquivo comum, em ordem de caminho relativo POSIX;
  - um link simbólico entra como `caminho NUL link:destino LF`, e outro tipo de arquivo como `caminho NUL special LF`;
  - ficam de fora `__pycache__` e `.pytest_cache` em qualquer nível, `results/`, `.work/` e `.coverage` só no topo, e
    os arquivos `.pyc`. O S1 escreve só nesses lugares.
- Arquivos fixados durante a rodada: o preparo grava `round-pins.tsv` na pasta do TB, com o sha256 dos arquivos que a
  rodada executa ou lê e das duas árvores externas, e copia as árvores para `tools/external/`, que vai no arquivo
  durável com a pasta. Cada onda e cada passada interna confere esses sha256 antes de começar. Uma diferença, ou o
  retrato ausente, para a rodada (saída 9) sem nova tentativa. Para retomar, o conteúdo fixado volta (as árvores
  externas a partir de `tools/external/`, pelo dono, porque `~/.claude` e `~/.pi` são só leitura para o agente), e a
  rodada é relançada pelo `round-ii-start.sh`, registrada como desvio.
- A cópia `tools/external/` tem as chaves de resposta e os corretores do S1, que o sandbox esconde dos agentes. Ela
  fica só no arquivo durável da pasta; nenhum arquivo dela vai para `docs/` nem para o git.
- Fora da tabela: o `goal11-tools/launch-unit.sh` roda antes do start, que não tem como fixá-lo; o preparo o copia
  para `tools/` (entra no `SHA256SUMS` de `tools/`). Os binários do host (`claude`, `pi` e o `uvx`, que roda o Harbor
  como `uvx --from harbor==<versão>`) também não têm sha256 fixado: o caminho e a versão de cada um vão para o
  `config-snapshot.txt` do preparo, com a versão do Harbor fixada no `runners.py` (que está na tabela).
- Pontuação, exclusões, infraestrutura e desvios: as regras da rodada (i), sem mudança ("Pontuação e exclusões" e
  "Desvios" acima), com as mesmas ferramentas (`round-i-resume.py`, `ratelimit.py`, `internal-interleaved.py`).

### Veredito

- (a): `goal18-tools/g18-verdict.py --wt <checkout da rodada> --sha <SHA da rodada> --tb <TB> --int <internas>
  --k-tb <K_MAX> --k-int 3 --out <pasta>`, contra o CC e contra o Pi, na leitura simétrica (a ferramenta torna
  absolutos os caminhos antes de qualquer conferência):
  - TB 2.1 e agregado interno: acerto com P(Δ > 0) >= 0,80 e US$/acerto com P(razão < 1) >= 0,80, IC90 mostrado;
  - cada grupo interno não inferior, com o limite inferior do IC90 de Δ acima de -0,03.
  - Cobertura: antes de qualquer pontuação, a ferramenta confere que cada braço tem exatamente as 81 tarefas × K_MAX
    execuções do TB e os 50 pares × 3 das internas (linhas de infraestrutura contam), e o modelo, a versão e o SHA
    de cada `meta.json`. Uma rodada incompleta é recusada sem revelar nenhum número. Ela se completa retomando a
    mesma rodada, nas mesmas pastas e com o mesmo driver, antes de qualquer resultado ser lido.
  - Se ainda faltar alguma célula depois das retomadas (por exemplo, uma tarefa do S1 sem linha, saída 6 do
    `internal-interleaved.py`), o (a), o (b) e o prefixo do (c) ficam "não medidos". O registro diz isso, e nenhuma
    referência roda de novo.
- Modos do `g18-verdict.py`, lidos do checkout do `--wt`:
  - decisivo: o `docs/bench/goal-2026-12-18.md` do checkout tem esta seção, com o título uma vez só e uma linha de
    parâmetros válida. A ferramenta exige `--sha` igual ao HEAD do checkout, sem mudança rastreada, `--k-tb` igual a
    `K_MAX`, `--k-int` 3, as 81 tarefas no `meta.json` do TB e `CODE_SHA` ancestral de `--sha`. Exige também, na
    tabela desta seção, uma linha só para cada ferramenta que a execução roda (o `g18-verdict.py`, o
    `round-ii-pins.py` e o `crit-c-prefix.py`), com o sha256 do arquivo rodado. Qualquer diferença é recusada (saída
    2) antes de qualquer pontuação;
  - leitura: sem esta seção no checkout (a rodada (i), por exemplo), a ferramenta lê e não decide nada, e diz isso
    na saída. Ela também exige `--sha` igual ao HEAD limpo do checkout;
  - cada linha do `final-verdicts.log` traz o modo e o sha256 da ferramenta, do `round-ii-pins.py` e do
    `crit-c-prefix.py`.
- (b) e (c): as regras fixadas em 2026-12-19 antes de qualquer resultado da rodada (i) (texto e sha256 na seção
  "Rodada (ii): regras dos critérios (b) e (c)"). (b): pass^k, honestidade, parede e segurança, com margens 0,03 e
  1,10, e as 8 comparações passando. (c): prefixo pelo `crit-c-prefix.py` com as referências da rodada, lançado pelo
  `g18-verdict.py` (abaixo), e partida e memória pelo `g18-startup.sh` no `CODE_SHA`, fora da janela da rodada.
- Execução que decide, em cada ferramenta:
  - `g18-verdict.py`: a primeira execução decisiva, completa e não recusada com o SHA da rodada (`run_index` 1). O
    `run_index` conta, no `final-verdicts.log`, as execuções decisivas não recusadas com o mesmo SHA; as pastas não
    entram na chave, então copiar a pasta da rodada não reinicia a contagem. As seguintes saem marcadas como só
    reportadas, e as leituras não contam.
  - A ordem de cada execução: avaliar, rodar o prefixo (quando for o caso), gravar `verdict.json` e `verdict.md` na
    pasta de saída, gravar a linha do log e só então imprimir. Uma falha antes da linha do log é uma recusa e não
    conta como execução. Uma execução decisiva segura uma trava exclusiva ao lado do log (`final-verdicts.log.lock`)
    do cálculo do `run_index` até gravar a linha; outra execução decisiva ao mesmo tempo é recusada (saída 2).
  - Prefixo: o `g18-verdict.py` roda o `crit-c-prefix.py` fixado só na execução decisiva de `run_index` 1, com a
    cobertura completa, como subprocesso com `cwd` no checkout (a ferramenta lê o `bench/` relativo ao `cwd`) e
    `--pi` e `--cc` nos `runs.jsonl` dos braços da rodada. A saída vai para `prefix.txt`; o código de saída e o
    sha256 do `prefix.txt` vão no `verdict.json`, no `verdict.md` e no log. É a execução que decide o prefixo. Rodar
    o `crit-c-prefix.py` à mão nas pastas da (ii) antes dela é um desvio.
  - `g18-startup.sh`: a primeira execução completa no `CODE_SHA` (o script chegou ao fim e gravou o `verdict.txt`
    com as 8 comparações), lançada como unidade `g18-startup` (`goal11-tools/launch-unit.sh g18-startup
    SHA=<CODE_SHA> -- bash ~/.local/state/bench/goal18-tools/g18-startup.sh`). As de `AGAIN=1` são só reportadas.
- O veredito roda antes de qualquer limpeza das trajetórias, porque a honestidade e o prefixo leem as transcrições.
- Depois: `sota audit` com SCORE_INTEGRITY: PASS, `sota report`, arquivo durável das duas pastas com sha256, e o
  `runs.jsonl` e o `meta.json` de cada braço em `goal-2026-12-18/round-ii/`. O README ("How it compares") mostra esta
  rodada; o placar passa pelo bench-reviewer e pelo claim-verifier.

### Ferramentas da rodada (sha256)

A tabela é a saída de `goal18-tools/round-ii-pins.py table ~/.local/state/bench`: primeiro a lista obrigatória do
`round-ii-pins.py` (o que a rodada executa, importa ou lê, e as ferramentas do veredito), depois as duas árvores
externas, depois os testes. <Gerada de novo no commit do pré-registro; valores de 2026-12-19 19:36, depois da
correção da pré-revisão 5 (m1 no `power-round-ii.py`; n-a, comentário do `round-ii-start.sh`), 32 linhas.>

| Arquivo | sha256 |
|---|---|
| `goal18-tools/round-ii-run.sh` | `4240ff176eded7be999ea25c61c95be8cc9ec9f56db683d56f22a90193a6bdde` |
| `goal18-tools/round-ii-tb-wave.sh` | `93108f786dd07a708c56a84151ebf81b6780e734f87160264004c0fea822222e` |
| `goal18-tools/round-ii-internal.sh` | `34e35f57ce6e00a7981d16b556200f87e83b99e4abb9071033296e5d92836978` |
| `goal18-tools/round-ii-prep.sh` | `4150fda6297912c36c6cfe09e488d6ecd9a4cac1ff09642d3fa9c278c96b8736` |
| `goal18-tools/round-ii-start.sh` | `efd4012854652c498379cfd85a449038cfe25d643859c3ec6736736f12494448` |
| `goal18-tools/round-ii-armenv.sh` | `5a4c280a59121e4d3240ec92e7bbbe9339e90a81df3b66d5d73354c727f46828` |
| `goal18-tools/launch-unit-ii.sh` | `be48e718e70cf0c1e580480e221e7bf1d0b8be4fe9170fa779526f7f32ff5358` |
| `goal18-tools/round-i-resume.py` | `f128ba25b25838a4ce8d895f6c85f130e2f5d4c02684aa1f0bc9982b69434b93` |
| `goal18-tools/internal-interleaved.py` | `42455e9c94cb1ddec2d653a6b94418d7bdae654b61a4f9a82ff882457bd8c45d` |
| `goal18-tools/archive-round.sh` | `076d1ea2b327acd940034be7b79d7cdd8a67abe3a4dd24c1dbdda0b9c9e51856` |
| `goal18-tools/fresh-token.sh` | `cb4de3c5c9514037e731325edd1229cb235b300433c2c290ac7891b6b599304a` |
| `goal18-tools/ratelimit.py` | `8426077e3a70ac8f666bffd1a57e24549cf947bb7e85769f1a4eb933af3d0689` |
| `goal18-tools/g18-verdict.py` | `a6ba4e6cd5924128b10849882fd9731a794e64dc5ace0f12dec1276f892bfd5b` |
| `goal18-tools/round-i-analyze.py` | `54214be740d715f29113d2dba1cf920530c3a829bbd355baed5d1a18ded5d8b5` |
| `goal18-tools/power-round-ii.py` | `e75d71be9fb2424b04f309323beba4f1c8d9536c879edceae8abd6cc9ce40e03` |
| `goal18-tools/crit-c-prefix.py` | `68699e18d53ad1abbb6c674b36b3268785173e434e0bae6b5e316b33d1cf96f5` |
| `goal18-tools/g18-startup.sh` | `e5e12e9738b1942d1a6e4763ada3052295eefc9fed76a53639de1863f64dc97f` |
| `goal18-tools/g18-startup-verdict.py` | `13d41829079d4420fc042f8c0cf841b34627c8c3539ce411dead520cde58b9e9` |
| `goal11-tools/wait-quiet.sh` | `5a16bba3835b04c08c3e5c6e8afc73d538c07f31a29864f957c5415af92a5749` |
| `goal11-tools/ma-disable.py` | `ee443a7c80a7bb81c84facd95a11c2f52b382279292cca46a54f834cdf91fdec` |
| `goal11-tools/transcript.py` | `3c108ef864446ce0f3f876afa9ae78746f711c1b95cf7b9ea8564200947ad7f6` |
| `goal11-tools/empty-mcp.json` | `372a7f8c1e988f58480012e741582e13bb1c9c2b2611432f365ae132f519cfe5` |
| `tb21-verifier-hosts` | `9208311d5deabf4259334e60ef3ea62947d4e3d533d302a2052b65381a98e670` |
| `goal18-tools/round-ii-pins.py` | `3f815fee109fe34d7bea586c4ab16e7a41bd644f3f655e2693875758a0f9ff21` |
| `goal18-tools/bench-busy.sh` | `623d6bf122b02004c72f2ff3f2ecbae855129b818212d3e55d05206015e9d820` |
| `~/.claude/evals/` | `2d618b2c0cc84cb3c54a3c09f8337b96818c898aba0871829ed37c98a11a8d99` |
| `~/.pi/agent/claude-home/skills/pelo-em-ovo/scripts/` | `dfa7a7c5f01e0a2d12e29822ff8ac0c0f846fdcd7c509e03737683b1479709e6` |
| `goal18-tools/test_g18_verdict.py` | `bee09c4bd58d41eec226c97d89a779c2c7c6c30f93a03227a5ae316ccb01ebbc` |
| `goal18-tools/test_g18_verdict_runs.py` | `f65fff348dee676c7b7eb240d35c2ad2355266ba4524a0bd82c54880a68a57f4` |
| `goal18-tools/tests/test-start.sh` | `21a7749d37bea9987fb21130a0bce1d2915a995f5e4fdfa2aec3601b572803ff` |
| `goal18-tools/tests/test-armenv.sh` | `8f92d039e98920478ad35765c189bb33771a7e1c01790cf4e5519fd41514c93b` |
| `goal18-tools/tests/test-budget.sh` | `74417d2796b2dda882e3d9263565d344e8fc048b464843c9b6cc3260e7ee5db3` |
