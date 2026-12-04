# Registro de decisões (ADR)

Decisões de arquitetura e de processo em vigor. Antes de mudar algo que uma decisão governa, leia a entrada; para
revertê-la, escreva uma entrada nova que a substitua (a antiga ganha "Substituída por ADR-NNNN").

## Registros anteriores

As decisões tomadas antes deste arquivo continuam onde foram registradas; não foram copiadas para cá.

| registro | cobre |
|:-|:-|
| `migration/nycode-core/11-decisoes-e-pendencias.md` | D-01 em diante: migração para o núcleo, marca, CI, benchmark |
| `harness/decisoes-nucleo-harness-pessoal-2026-11-24.md` | núcleo x harness embutido x pessoal (D0, A1-E) |
| `specs/0001` a `specs/0009` | specs com a decisão de cada comportamento (escopo do núcleo, formato das instruções, `-p`, bash em segundo plano) |
| `fork/` | relação com o upstream e sincronizações |

## Formato de uma entrada nova

Baseado no MADR 4.0.0 mínimo (<https://adr.github.io/madr/>): título, contexto e problema, opções consideradas,
decisão. Uma entrada cabe em poucas linhas; evidência longa vai para um documento próprio, citado na entrada.

```markdown
## ADR-NNNN: título curto com o problema e a solução (AAAA-MM-DD, estado)

- Contexto: o problema e a restrição que obriga a decidir.
- Opções: as consideradas, uma linha cada.
- Decisão: a escolhida e por quê.
- Consequências: o que muda, o custo e como verificar.
```

Estados: `proposta`, `aceita`, `substituída por ADR-NNNN`, `descontinuada`.

## ADR-0001: harness do repositório versionado, separado do produto (2026-11-26, aceita)

- Contexto: o desenvolvimento deste repositório precisa de skills, agentes, hooks e rules próprios; o harness
  embutido vai no binário de todos os usuários e o pessoal mora só no `~` de quem o escreveu.
- Opções: (a) pôr no harness embutido; (b) deixar só local, fora do git; (c) versionar no repositório, fora do binário.
- Decisão: (c). Skills, agentes, comandos e extensões em `.nycode/`; hooks em `.claude/settings.json` com scripts em
  `scripts/harness/repo/`; rules por caminho em `.claude/rules/`. O `.gitignore` ignora `.claude/*` exceto
  `settings.json` e `rules/`; `settings.local.json` continua local.
- Consequências: tudo carrega só com o projeto confiável. Scripts Python seguem ruff, `mypy --strict` e cobertura de
  80% (`scripts/ci/run-static.sh`). Desenho e evidência: `harness/repo-harness-sota-2026-11-26.md`.

## ADR-0002: hook de git do repositório (2026-11-26, aceita)

- Contexto: várias sessões compartilham este checkout. O `AGENTS.md` proíbe `git add -A`, `git add .`, `git stash`,
  `git reset --hard`, `git checkout .`, `git clean -f` e `--no-verify`; o guard nativo nega `--no-verify` e só pergunta
  nos destrutivos (aprovação automática sob bypass) e não vê `add -A` nem `stash`.
- Opções: (a) confiar no texto do `AGENTS.md`; (b) mudar o guard do produto; (c) hook `PreToolUse` do repositório.
- Decisão: (c), `scripts/harness/repo/git_guard.py`. A regra é deste repositório (sessões paralelas), não do produto.
- Consequências: o hook nega e explica; o que não consegue interpretar ele deixa passar (é trilho, não fronteira de
  segurança). Testes em `scripts/harness/repo/test_git_guard.py`.

## ADR-0003: AGENTS.md só com instruções; o resto sob demanda (2026-11-26, aceita)

- Contexto: arquivos de contexto sempre carregados custam cerca de 20% a mais por tarefa sem subir o acerto, e visões
  gerais do repositório não ajudam; instruções são seguidas (Gloaguen et al., arXiv:2602.11988 v3).
- Opções: (a) mapa do repositório e guias completos no `AGENTS.md`; (b) `AGENTS.md` com regras e gatilhos, mapa e
  guias lidos sob demanda.
- Decisão: (b). Mapa em `docs/README.md`; o estilo do Chord v2 virou `.claude/rules/chord-v2.md`, anexado ao tocar
  `packages/chord/`; o `AGENTS.md` mantém uma linha apontando para cada um.
- Consequências: menos tokens fixos por sessão. Agentes que não leem `.claude/rules` seguem o ponteiro do
  `AGENTS.md`.

## ADR-0004: design de terminal sem skills de terceiros (2026-11-26, aceita)

- Contexto: o intake de 9 skills e agentes de terceiros (`harness/research/terminal-design-sota-2026-11-26.md`) exige
  aprovação do dono item a item, que não veio; skills de modelo sem curadoria e conjuntos grandes pioram o acerto
  (SkillsBench via <https://arize.com/blog/how-to-write-effective-ai-agent-skills/>; arXiv:2610.11647).
- Opções: (a) instalar os itens aprovados; (b) uma skill própria curta, ancorada no código do repositório e nas
  fontes primárias da pesquisa.
- Decisão: (b), `.nycode/skills/terminal-design.md`, mais um agente revisor somente leitura
  (`.nycode/agents/tui-design-reviewer.md`). Sem agente implementador: dividir escrita por tipo de trabalho cria custo
  de coordenação; o padrão que funciona é um escritor e verificadores
  (<https://claude.com/resources/articles/building-multi-agent-systems-when-and-how-to-use-them>).
- Consequências: nenhum conteúdo de terceiros no repositório. Se o dono aprovar um item depois, ele entra fixado no
  SHA revisado, com licença e atribuição.

## ADR-0005: mecanismos determinísticos no núcleo em vez de taxonomia de prompts em camadas (2026-12-03, aceita)

- Contexto: a avaliação de 100 recursos públicos de harness engineering mais a proposta da Seção 8 (31 arquivos em
  `harness/prompts/{system,tools,workflows,agents,policies,evals}`), conduzida com 18 juízes cegos independentes
  (6 fatias × 3 lentes = 303 votos), precisava decidir o que entra no Nycode Core sem violar o orçamento fixo de
  instruções (`instruction_budget.py`, linha de base 1 955 tokens) nem regredir custo×acerto.
- Opções: (a) adotar a taxonomia de 31 arquivos de prompt/workflow/policy da Seção 8 no Core; (b) rejeitar todos os
  recursos externos; (c) rejeitar a taxonomia da Seção 8 (voto unânime 3/3) e absorver apenas os 28 recursos aprovados
  por maioria (>=2/3) como 16 pacotes de melhoria determinística no runtime do Core (código TypeScript MIT original,
  delta de tokens fixos <= 0).
- Decisão: (c). Os 28 itens aprovados foram deduplicados e implementados em WP-01 a WP-16 (descoberta aninhada de
  `AGENTS.override.md`/`AGENTS.md`, limites/avisos de contexto, env não-interativo no shell, `/init` e
  `/revise-agents-md`, budget/Unicode/lint de skills, compactação em 2 estágios com redação de segredos e disjuntor de
  thrashing, saneamento de hooks e `!` sob permissions/guard, isolamento de worktree + monotonicidade de ferramentas +
  saneamento de subagentes + wrap-up gracioso em `maxTurns`, enquadramento anti-injeção em `web_fetch`, gates de
  conclusão/plano/estagnação de `/goal` + `--output-schema`, DAG `blockedBy` + `releaseTask` + `after:` no `lintPlan`,
  lockfile cross-process + higiene de memória + `/memory check|consolidate`, ordenação/fingerprint canônico de MCP e
  schema, handoff determinístico de plano em contexto limpo, trilha de auditoria + gate `destructiveHint` em MCP +
  mensagens acionáveis de erro em ferramentas). Os 18 itens `NON_CORE` e 20 `REJECT` permanecem fora do binário.
- Consequências: delta de tokens fixos no orçamento de instruções <= 0 (`1952/1955`); zero texto de terceiros com
  licença incompatível no Core; cobertura de testes determinísticos em cada pacote (sem API paga). Registro completo dos
  100 recursos + Seção 8 e votos dos 18 juízes: `docs/harness/research/avaliacao-100-recursos-harness-2026-12-03.md`.

## ADR-0006: endurecimento de execução, segurança MCP/web/skills, orçamentos e métricas SOTA CLI (2026-12-03, aceita)

- Contexto: a auditoria de 3 fontes SOTA de harnesses CLI de 2026 (decompostas em 39 mecanismos técnicos após
  saneamento factual e avaliadas por 9 juízes independentes e cegos em 3 blocos × 3 lentes = 117 votos) identificou
  lacunas concretas de corrida em lote, isolamento opcional de SO, controle determinístico de orçamento na sessão raiz,
  configuração silenciosa, segurança de MCP/web/skills/testes, taxonomia de erros e sinais offline no `bench/`.
- Opções: (a) adotar arquiteturas invasivas das fontes (pluginização JSON-RPC/WASM do loop, sandbox OS obrigatório por
  padrão, shell PTY persistente, Vector DB/repo map embutido, taint tracking global de sessão, MCP Apps/Tasks); (b) não
  alterar o runtime após o ADR-0005; (c) descartar os 4 itens invasivos/sem ROI (`A07`, `A13`, `B06`, `B10`) e
  implementar apenas os 17 mecanismos aprovados por maioria (`>= 2/3`: 7 `ADERIR`, 10 `APROVEITAR_PARCIAL`) em 10
  pacotes cirúrgicos com delta de tokens fixos `<= 0`.
- Decisão: (c). Implementados em `SOTA-WP-01` a `SOTA-WP-10`: barreiras `sequential` contíguas em `agent-loop.ts` para
  `bash`/`powershell` e MCP com `destructiveHint: true` (preservando paralelismo de `edit`/`write` disjuntos); sandbox
  OS opt-in global-only fail-closed (`bwrap`/`sandbox-exec`) nos 3 executores (`bash`, `run`, `monitor`); orçamentos
  rígidos `--max-turns`/`--max-cost-usd` + evento terminal `session_stats` em `--mode json` + `--stats` opt-in; avisos
  de chaves desconhecidas em `settings.json`/`mcp.json` + `nycode config explain [--json]`; hook opcional
  `PostToolBatch` em `turn_end`; interoperabilidade MCP `2026-07-28` (sem Apps/Tasks) + allowlist de env `stdio`
  (`inheritEnv: false` padrão, proibido em projeto) + pinning SHA-256 anti-rug-pull + `sanitizeUntrustedText` sem mutar
  `structuredContent`; extensão `read-dedup` ciente da projeção; egress `web.allowedDomains`/`blockedDomains` pré-DNS;
  imposição monotônica de `allowed-tools`/`disallowed-tools` em `skills-compat` e `context: fork`; detector líquido de
  skips incondicionais de teste no `completion-gate`; taxonomia `nycode.error.category` (7 categorias) + fix de
  persistência headless em `diag.jsonl`; e `cost_per_solved` + `audit_signals` offline exploratórios/neutros em `bench/`
  (sem alterar `stats.PREREGISTERED` nem bloquear `bench/gate.py`).
- Consequências: delta de tokens fixos `<= 0` em `instruction_budget.py`; zero chamadas a APIs pagas nos testes; todas
  as políticas novas de segurança falham fechadas ou respeitam escopo global/gerenciado sem quebrar compatibilidade de
  sessões existentes. Relatório completo dos 39 itens, saneamento factual e votos dos 9 juízes:
  `docs/harness/research/avaliacao-sota-cli-harness-2026-12-03.md`.

## ADR-0007: padrão oficial SOTA em `bench/sota/` com certeza > 90%, isolamento de rede e cofre de referências (2026-12-03, aceita)

- Contexto: as suítes locais (`s1`, `s4`, `s5`, `s8`) saturaram (94–100%), o `bench/stats.py` usa limiar de 80% sem
  certeza individual por harness nem controle formal de multiplicidade/sequenciamento, o `swebenchpro` tinha a lacuna
  D13 de rede aberta, `evidence.harbor_trials()` sobrescrevia repetições com `k > 1`, e a regra de economia de nunca
  re-rodar `cc-vanilla`/`pi-vanilla` não era imposta em código.
- Opções: (a) reescrever `bench/stats.py` e `bench/gate.py`, invalidando `docs/bench/baseline-main` e o check
  obrigatório `bench-pr`; (b) manter o gate `bench-pr` intacto e introduzir a camada oficial SOTA em subpacotes
  dedicados (`bench/sota/`, `bench/harbor/{locked_docker,sota_cli}.py`, `bench/classify/scope.py`).
- Decisão: (b). O gate `bench-pr` permanece 100% compatível (ganhando apenas modo opt-in `BENCH_PR_SCOPED=1` que
  filtra a base congelada para as suítes impactadas pelo diff, fail-closed para `ALL` no núcleo). A camada SOTA adota:
  (1) datasets oficiais Harbor `0.27.0` pinados por `sha256` (`sota_tb21`, `sota_tb2`, `sota_swe_pro`,
  `sota_swe_verified`, `sota_tb4_cpu`, `sota_mcp`), tendo `sota_tb21` completo (`n = N, k = 2` em 2 ondas) como padrão
  rápido de custo mínimo; (2) `LockedDockerEnvironment` fail-closed sobre o sidecar nativo `nftables+gost` do Harbor
  (`setup` allowlist mínima → `agent` restrito ao host da API → `verifier` `NO_NETWORK`), com `sota_provenance.json` e
  validação dupla `nop=0` + `oracle=1`; (3) motor estatístico com Pilar A (variância Cochran em 2 estágios + FPC +
  estimador misto calibrado com quantil Student-$t$ e suavização de Laplace para Onda 2 parcial pré-registrada em
  micro-lotes de até 15 tarefas + BCa IC90/IC95 + selo `PRECISÃO OK` com regra conservadora abaixo de 15 tarefas
  replicadas) e Pilar B (`P > 0,90` + IC BCa excluindo nulo + `PARETO_WIN` + Holm-Bonferroni + Lan-DeMets OBF + betting
  e-values *always-valid*); (4) cofre permanente de referências (`ReferenceStore`) que reutiliza
  `cc-vanilla`/`pi-vanilla` a US$ 0, cache de build do `nycode` e recomendador determinístico `bench sota recommend`
  (skill `.nycode/skills/benchmark-selection.md`); e
  (5) auditor determinístico `bench sota audit` (`SCORE_INTEGRITY: PASS|FAIL`) + correção de `harbor_trials` multi-rep.
- Consequências: zero quebra de `bench-pr` e zero aumento de dependências externas (stdlib-only em `bench/`); todos os
  arquivos e diretórios ficam dentro dos limites de `structure_changed.py` (≤ 800 linhas, ≤ 7 arquivos/dir). Fluxo
  operacional documentado em `docs/bench/RUNBOOK.md`.
