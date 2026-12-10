# Auditoria SOTA da raiz e de scripts/ (2026-12-10)

Pedido do dono: rodar `/soteiros` em `~/source/nycode` e em `~/source/nycode/scripts` e executar as correções. A
auditoria leu `origin/main` `2e2649f4e` só com leituras e cobre os arquivos da raiz, `.github/`, `.husky/` e `scripts/`
(A1). O plano aprovado ficou em `~/.nycode/agent/plans/2026-12-10-01a25d8b.md`. Esse arquivo é da sessão e o próximo
plano o regrava, então as decisões que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `~/source/nycode-soteiros-scripts`, branch `fix/scripts-soteiros-2026-12-10`, criado de
`origin/main` `2e2649f4e`, o mesmo commit da auditoria. Os subagentes rodam com o `cwd` descartável
`/tmp/scripts-agent-cwd.CJFZXK`, nunca no worktree (D1).

## Progresso

- [x] 1. Worktree, branch, cwd dos agentes e registro
- [x] 2. Pre-commit não commita trechos não staged
- [x] 3. check-leaks --staged varre o índice
- [x] 4. check-leaks --tree só em arquivos commitáveis
- [x] 5. trufflehog com pin único em install-tools
- [x] 6. Spike: semgrep como usuário do host
- [x] 7. rm sem prompt em repositórios temporários
- [x] 8. local.sh: stdin, trap e cache de ferramentas
- [x] 9. semgrep com usuário do host e imagem 1.188.0
- [x] 10. Pins: trufflehog, shfmt e rg atuais
- [x] 11. Dependabot para pre-commit e ferramentas npm
- [x] 12. Node 26 nos jobs de ferramenta
- [x] 13. timeout-minutes nos jobs do ci.yml
- [x] 14. README: linha 2.x e bench-pr
- [x] 15. MEMORY.md e registro da auditoria
- [x] 16. Vermelho e verde com a correção revertida
- [ ] 17. Gate único no head (git-delivery)
- [ ] 18. PR aberto, sem merge
- [ ] 19. Captura no vault e nota de memória
- [ ] 20. Revisão do plano (plan-reviewer, por último)

## Feito

- F1, AC1 a AC3 e AC16 (tarefa 2, `scripts/harness/repo/pre-commit.sh`):
  - antes das checagens, o hook anota os arquivos ACMR que têm trecho não staged, com o hash de cada um
    (`git hash-object --no-filters`);
  - se as checagens reescrevem um deles, o hook sai 1 citando o arquivo, antes de qualquer `git add`;
  - restagia só os ACMR totalmente staged. Assim um caminho tirado com `git rm --cached` não volta ao commit;
  - os pathspecs são literais (R3).

  Testes: 5 novos em `scripts/checks/pre-commit-stdin.test.mjs`, além do teste de stdin que já existia.
- F2, F3, F12, AC4, AC5 e AC17 (tarefas 3 e 4, `scripts/check-leaks.sh`):
  - o `--staged` extrai o índice para um temporário (`GIT_LFS_SKIP_SMUDGE=1 git checkout-index`) e roda nele o
    trufflehog e a lista de identificadores;
  - o `--tree` procura identificadores na mesma cópia dos arquivos commitáveis que o gitleaks e o trufflehog já usavam;
  - nomes que começam com `-` ganham `./` no trufflehog, e o `cp` recebe `--`;
  - um `NYCODE_IDENTIFIERS` relativo passa a ser resolvido a partir da raiz.

  Testes: `scripts/checks/regressions/test_check_leaks.py`, com 10 casos.
- AC6 (tarefa 5): `install_trufflehog` chama `scripts/ci/install-tools.sh trufflehog` com
  `TOOLS_BIN=$HOME/.local/bin`. O pin duplicado (`TH_VERSION`, `TH_SHA256`, `TH_URL`) saiu.
- F4, F5, F6 e AC7 a AC10 (tarefas 6 a 9):
  - os `rm -r` de `test_merge_policy.sh` e de `run-security.sh` e os gates do `local.sh` recebem o stdin de `/dev/null`;
  - quando o `rm -r` falha, o trap do `local.sh` avisa e mantém o status de saída;
  - as ferramentas do gate local ficam em `bin-<hash>`;
  - o semgrep roda com o `--user` do host e `HOME=/tmp` (D3), na imagem 1.188.0 fixada por digest.

  Testes: `scripts/checks/regressions/test_ci_cleanup.py`, com 6 casos.
- F7 e AC11 (tarefa 10): `install-tools.sh` fixa as versões da tabela, e `.pre-commit-config.yaml` usa o hook shfmt
  `v3.15.0-1` no SHA `f610ff2b04f2e83e576ee003a985cff981e338fe`. A tag é leve: o `^{}` voltou vazio, e o `gh api`
  mostra `object.type=commit`. Cada sha256 conferiu com o digest da release no GitHub, com o download e, onde existe,
  com o arquivo de checksums.

  | Ferramenta | Asset | Release | sha256 |
  |:-|:-|:-|:-|
  | trufflehog 3.100.1 | `trufflehog_3.100.1_linux_amd64.tar.gz` | 2026-11-23 | `b2460688116f29ce33f1afe16d14fef3fa3db928e74ba55a6c9fed392c60ad69` |
  | shfmt 3.15.0 | `shfmt_v3.15.0_linux_amd64`, sem arquivo de checksums na release | 2026-12-01 | `f2492d84c0608cccadabf7b1f94f0b669352f17c5d19ecac5f1418b6835f5e41` |
  | rg 16.0.0 | `ripgrep-16.0.0-x86_64-unknown-linux-musl.tar.gz`, membro `ripgrep-16.0.0-x86_64-unknown-linux-musl/rg` | 2026-11-22 | `54268ab4643c00a290a29b0086066d64b3f56236dd805ec64629a86f9bd29fd0` |

- F8 e AC12 (tarefa 11): o Dependabot ganhou `pre-commit` na raiz e `npm` em `scripts/ci/markdownlint` e
  `scripts/ci/stryker`. As duas entradas são semanais, com cooldown de 7 dias, e não ignoram majors (A7).
- F9 e AC13 (tarefa 12): `ci-static.yml` e `npm-audit.yml` rodam em Node 26. Os testes do `ci.yml` continuam no 22
  (A9).
- F10 e AC14 (tarefa 13): `timeout-minutes` no `ci.yml`, calculados por A8 sobre as 20 últimas execuções com sucesso
  na `main` (runs 48252538603 a 47281812339).

  | Job | Maior duração | Run | 2×, arredondado para múltiplo de 5 | `timeout-minutes` |
  |:-|:-|:-|:-|:-|
  | build-check | 3,55 min | 48151099604 | 10 | 15 |
  | test (4 entradas da matriz) | 13,47 min, em `test (coding-agent)` | 48170822655 | 30 | 30 |
  | mcp-conformance | 2,23 min | 48120338524 | 5 | 15 |

- F11 e AC15 (tarefa 14): `README.md:136` diz que as versões seguem a linha `2.x`, e `:440` põe o `bench-pr` entre os
  checks exigidos.
- `docs/MEMORY.md` ganhou duas entradas de 2026-12-10 (tarefa 15). O plano pedia uma, para o CI; a segunda registra
  que agora o hook pode sair 1, porque esse comportamento pegaria a próxima sessão de surpresa.
- Documentos datados que citam as versões antigas ficaram como estão, por serem registros históricos: auditorias,
  `docs/specs/0001-publish-harness.md` e `docs/migration/nycode-core/07-ci-qualidade-seguranca.md`.

## Não feito

- Pins Python (ruff 0.17.6, zizmor 1.33.1, coverage 7.18.0, mutmut 3.10.0; diff-cover 12.0.0 depois do cooldown) e
  Python 3.14 na CI. Regerar `requirements-ci.txt` exige o `uv`, que não está instalado; instalá-lo é decisão do dono.
- shellcheck 0.12.0: espera o wrapper `shellcheck-py` publicar a tag (A5).
- As checagens do hook (`npm run check`) continuam lendo a árvore de trabalho: num arquivo parcialmente staged, a
  versão do índice não passa por elas no hook (o CI checa o commit). Fechar isso pede stash ou cópia do índice,
  recusados em A3.
- Contra a política do repositório (`dependabot.yml:33-51` ignora majors e o minor do Biome): Biome 2.6, vitest 5,
  @types/node 26 e pnpm 12. O pnpm 11.29.0 não é afetado pelo GHSA-vhr2-359g-qgjm, corrigido em 11.28.5.
- Decisões do dono:
  - o `diff-cover` mede só Python, embora o `AGENTS.md:68` fale da cobertura do diff em geral; JS/TS e shell ficam
    sem medida;
  - 68 dos 70 scripts JS/TS estão fora do Biome e do `tsc`;
  - o husky não está instalado nos worktrees, então o pre-commit não roda lá;
  - falta o baseline do mutmut, que pertence ao épico de mutação.
- Baixo valor ou origem upstream (D6):
  - `release-notes.mjs:110-113` aceita a flag seguinte como valor, e `:33` usa `v0.74.0` como padrão;
  - `install-tools.sh:33-35` deixa o temporário para trás quando o hash não confere;
  - faltam timeouts de rede nos scripts.
- Fora do repositório:
  - `~/.cache/nycode-ci` tem 5 `tmp.*` velhos (~237 MB); 2 deles têm arquivos de root, que só saem com `sudo rm -r`;
  - o `bin/` antigo e os `bin-*` de versões passadas viram lixo depois da tarefa 8, como já acontece com os `venv-*`.
- Dependabot `pip`/`uv` para o arquivo gerado pelo uv: fica para quando o `uv` entrar (primeiro item).
- Links simbólicos e mudanças de tipo (T) no `check-leaks.sh` e no hook, anteriores a este plano e de risco baixo;
  hoje o repositório não tem links rastreados. O texto do link, que é o que o commit grava, só passa pelo gitleaks,
  sem a lista de identificadores. O rg pula links ao percorrer diretórios (`--tree`) e lê o alvo de um link passado
  por nome; depois da tarefa 3, no `--staged`, um link cujo alvo não foi copiado fica quebrado na cópia e é pulado. O
  hook não varre nem restagia entradas T. Na R1 foi recusado ignorar os links, o que não varreria o texto do link.

## Auditoria (lida em 2026-12-10)

### Scorecard antes das correções

| Dimensão | Estado | Base |
|:-|:-|:-|
| Segurança | lacuna | F1 (o hook commita trechos não staged e devolve ao commit caminhos tirados do índice), F2 (o `--staged` lê a árvore de trabalho no trufflehog e na lista de identificadores), F3 (o `--tree` procura identificadores em arquivos ignorados) e F12 (nomes que começam com `-` viram opções). Já estavam no lugar: as 39 actions dos 10 workflows fixadas por SHA de 40 hex, as ferramentas por sha256 e a imagem do semgrep por digest |
| Supply chain e CI | lacuna baixa | F6 (o cache do gate local não vê um bump de pin), F7 (pins atrasados, e o do trufflehog duplicado), F8 (Dependabot sem `pre-commit` e sem os manifests npm de `scripts/ci`) e F10 (`ci.yml` sem `timeout-minutes`, que os outros 9 workflows têm). Já estavam no lugar: cooldown de 7 dias no Dependabot e o `bench-pr` exigido pelo ruleset |
| Confiabilidade | lacuna | F4 (`rm -r` com o stdin num terminal trava o gate) e F5 (o semgrep como root deixa arquivos de root no cache, e o `local.sh` sai 1 depois de `local-ci OK`) |
| Testes e gates | lacuna baixa, avaliada só pela sessão principal | o `diff-cover` mede só Python, 68 dos 70 scripts JS/TS estão fora do Biome e do `tsc`, e falta o baseline do mutmut (decisões do dono, Não feito). Os hooks e o `check-leaks.sh` têm autoteste e testes em `node:test`, mas nenhum cobria trecho parcial, índice nem stdin em terminal |
| Arquitetura | SOTA, com nota, avaliada só pela sessão principal | scripts pequenos, cada um com uma responsabilidade. `scripts/checks/` e `scripts/ci/` estão no teto de 7 arquivos de código, por isso os testes novos vão para `scripts/checks/regressions/` (A11) |
| Runtime e dependências | lacuna baixa | F9 (Node 24, em manutenção, nos jobs de ferramenta). Os pins Python atrasados pedem o `uv` (Não feito) |
| Documentação | lacuna baixa | F11 (README com `2.0.x` e sem o `bench-pr` entre os checks exigidos) |

As lanes de leitura dedicadas a testes e arquitetura pararam por cota do provedor; a sessão principal avaliou as
duas dimensões sozinha.

### Achados

- F1 (alta, segurança e integridade do commit): `FINDING: scripts/harness/repo/pre-commit.sh:73-80 - depois do npm run check (Biome --write), o hook dá git add em todo caminho de staged (:8-11, sem filtro de status): os trechos não staged de um arquivo parcial entram no commit, e um caminho tirado do índice com git rm --cached, ainda no disco, volta ao commit sem varredura, que só vê ACMR (:13-16); target: o commit grava só o que foi staged ("only runs on the staged contents of files by temporarily stashing the unstaged changes", pre-commit.com, 2026-12-10)`
  - A segunda parte é o achado CRÍTICO da revisão R1, conferido no código.
- F2 (alta, segurança): `FINDING: scripts/check-leaks.sh:177-186 - no modo --staged o gitleaks lê o índice, mas o trufflehog e a lista de identificadores leem a árvore de trabalho: um segredo ou identificador staged e depois apagado da cópia de trabalho entra no commit sem alerta; target: varrer o conteúdo do índice ("Copy files from the index", git-scm.com/docs/git-checkout-index, 2026-12-10)`
- F12 (média, segurança): `FINDING: scripts/check-leaks.sh:68-69,166 - nomes de arquivo que começam com - viram opções: no --staged o scan_trufflehog passa os nomes crus depois das opções, e um arquivo -x.txt não é varrido; no --tree, o xargs -0 -r cp -P --parents -t "$TMPD" sem -- faz um arquivo rastreado chamado --help imprimir a ajuda e sair 0 sem copiar o lote em que está; target: -- antes dos operandos, ou ./ quando o programa não aceita -- (POSIX.1-2024, Utility Syntax Guidelines, diretriz 10, 2026-12-10)`
  - Achado da revisão R1. O GNU getopt aceita opções em qualquer posição, e a tarefa 4 põe a lista de
    identificadores na cópia do `--tree`, então a correção do `cp` vai junto.
- F3 (média, segurança): `FINDING: scripts/check-leaks.sh:173 - no modo --tree a lista de identificadores varre . com --no-ignore (node_modules, dist, .codegraph), enquanto o gitleaks e o trufflehog varrem a cópia dos arquivos commitáveis (:163-170); target: o mesmo conjunto de arquivos nas três varreduras (check-leaks.sh:163-170, 2026-12-10)`
- F4 (média, confiabilidade): `FINDING: scripts/ci/merge-policy/test_merge_policy.sh:8, scripts/ci/run-security.sh:141,161 e scripts/ci/local.sh:62 - rm -r sem -f com o stdin num terminal pergunta antes de apagar arquivo somente leitura (os objetos do git são gravados com modo 0444) e trava o gate; local.sh:72-73 repassa o stdin aos gates; target: remoção sem prompt, com o stdin fora do terminal ("If the -f option is not specified, and either the permissions of file do not permit writing and the standard input is a terminal [...] rm shall write a prompt", pubs.opengroup.org/onlinepubs/9799919799/utilities/rm.html, 2026-12-10)`
  - Visto no gate do #569 (vault, `Soteiros-Env-Lessons-2026-12-09.md:70-75`).
  - Conferidos sem arquivo somente leitura hoje, e por isso fora: `seams/test_check_seams.sh:8` e
    `seams/test_seam_files.sh:8` (só `git init`; `check-seams.sh` e `seam-files.sh` só rodam `git rev-parse`),
    `run-security.sh:103,147` (arquivos do `printf`; diretório já vazio) e `install-tools.sh:43`.
- F5 (média, confiabilidade): `FINDING: scripts/ci/run-security.sh:155 - o semgrep roda como root e deixa arquivos de root em ~/.cache/nycode-ci (.git/lfs/objects/e2, vistos em tmp.c7dPR4okar e tmp.xetTT2UAnx com find -user root em 2026-12-09); o trap rm -r com set -e de local.sh:62 falha neles, e o script sai 1 depois de local-ci OK; target: container com o uid do host (a imagem padrão tem "root permissions", docs.semgrep.dev/kb/semgrep-ci/using-nonroot-docker-image-with-gha, 2026-12-10)`
  - A saída 1 depois de `local-ci OK` está no vault (`Zero-Legado-Lessons-2026-12-09.md:15`).
- F6 (média, supply chain): `FINDING: scripts/ci/local.sh:17,33-37 - o cache de ferramentas instala só as que faltam, então um bump de pin em install-tools.sh nunca chega ao gate local, que substitui a CI remota quando o billing bloqueia; target: diretório com o hash do script no nome, como o venv de local.sh:38 (padrão do próprio script, 2026-12-10)`
- F7 (baixa, moeda): `FINDING: scripts/ci/install-tools.sh:15,18,19 e scripts/ci/run-security.sh:130 - trufflehog 3.99.9, shfmt 3.14.1, rg 15.2.0 e semgrep 1.186.0, com o pin do trufflehog duplicado em check-leaks.sh:7-9; target: trufflehog 3.100.1 (2026-11-23), shfmt 3.15.0 (2026-12-01), rg 16.0.0 (2026-11-22) e semgrep 1.188.0 (2026-12-02), a GA mais nova com pelo menos 7 dias, num pin único (páginas de release no GitHub, 2026-12-10)`
  - A semgrep 1.189.0 tinha 1 dia na leitura (A6).
- F8 (baixa, supply chain): `FINDING: .github/dependabot.yml:2-51 - sem entrada para .pre-commit-config.yaml nem para os manifests npm de scripts/ci/markdownlint (markdownlint-cli2 0.24.1; há 0.24.2) e scripts/ci/stryker; target: package-ecosystem pre-commit e npm nesses diretórios (github.blog/changelog/2026-03-10-dependabot-now-supports-pre-commit-hooks e docs.github.com, Dependabot options reference, 2026-12-10)`
- F9 (baixa, runtime): `FINDING: .github/workflows/ci-static.yml:53 e .github/workflows/npm-audit.yml:29 - Node 24, em manutenção, nos jobs de ferramenta; target: Node 26, LTS ativo desde 2026-10-28 (endoflife.date/nodejs, 2026-12-10)`
- F10 (baixa, CI): `FINDING: .github/workflows/ci.yml:22,77,138 - os três jobs sem timeout-minutes (padrão de 360 min), enquanto os outros 9 workflows têm; target: timeout-minutes em todo job (docs.github.com, Workflow syntax, jobs.<job_id>.timeout-minutes, 2026-12-10)`
- F11 (baixa, docs): `FINDING: README.md:136 e README.md:439-440 - a linha 136 diz 2.0.x, mas a linha 26 e as releases estão em 2.1.x; as linhas 439-440 omitem o bench-pr, que .github/rulesets/main.json:38 exige; target: README igual à linha de versões e ao ruleset (.github/rulesets/main.json, 2026-12-10)`

## Aceitação

- AC1: WHEN um commit tem um arquivo parcialmente staged THE SYSTEM SHALL deixar os trechos não staged fora do índice.
- AC2: IF as checagens do hook reescrevem um arquivo parcialmente staged THEN THE SYSTEM SHALL sair 1, citar o arquivo
  e deixar o índice igual, sem restagiar nenhum arquivo.
- AC3: WHEN as checagens reescrevem um arquivo totalmente staged THE SYSTEM SHALL restagiá-lo (comportamento mantido).
- AC4: WHEN `check-leaks.sh --staged FILES` roda THE SYSTEM SHALL passar no trufflehog e na lista de identificadores o
  conteúdo do índice, ignorando as mudanças que estão só na árvore.
- AC5: WHEN `check-leaks.sh --tree` roda THE SYSTEM SHALL procurar identificadores só nos arquivos rastreados e nos não
  rastreados que não são ignorados.
- AC6: IF o trufflehog falta THEN THE SYSTEM SHALL instalá-lo por `scripts/ci/install-tools.sh`, que passa a ser o
  único pin, e continuar falhando fechado se a instalação falhar.
- AC7: WHEN o self-test de merge-policy roda com o stdin num terminal THE SYSTEM SHALL terminar sem perguntar nada.
- AC8: IF a remoção do temporário do `local.sh` falha THEN THE SYSTEM SHALL avisar no stderr e manter o status de saída
  dos gates.
- AC9: WHEN o `local.sh` roda THE SYSTEM SHALL dar aos gates um stdin que não é terminal e usar um diretório de
  ferramentas com o hash de `install-tools.sh` no nome.
- AC10: WHEN o passo semgrep roda THE SYSTEM SHALL não deixar arquivo de outro dono nem `tmp.*` sobrando em
  `~/.cache/nycode-ci`.
- AC11: THE SYSTEM SHALL fixar trufflehog 3.100.1, shfmt 3.15.0, rg 16.0.0 e semgrep 1.188.0, cada um com digest
  conferido contra o asset oficial.
- AC12: THE SYSTEM SHALL ter o Dependabot cobrindo `.pre-commit-config.yaml` e os manifests npm de
  `scripts/ci/markdownlint` e `scripts/ci/stryker`, semanal e com cooldown de 7 dias.
- AC13: THE SYSTEM SHALL rodar os jobs de ferramenta de `ci-static.yml` e `npm-audit.yml` em Node 26.
- AC14: THE SYSTEM SHALL limitar com `timeout-minutes` cada job do `ci.yml`.
- AC15: THE SYSTEM SHALL dizer no README que as versões seguem a linha `2.x` e listar o `bench-pr` entre os checks
  exigidos, como em `.github/rulesets/main.json`.
- AC16: WHEN um caminho saiu do índice (`git rm --cached`) e continua no disco THE SYSTEM SHALL deixá-lo fora do
  commit.
- AC17: WHEN `check-leaks.sh` recebe ou copia um arquivo cujo nome começa com `-` THE SYSTEM SHALL varrê-lo como
  arquivo, nos modos `--staged` e `--tree`.

## Fontes (acessadas em 2026-12-10)

- pre-commit, comportamento com trechos não staged: <https://pre-commit.com/>
- `git checkout-index`, "Copy files from the index": <https://git-scm.com/docs/git-checkout-index>
- POSIX.1-2024, `rm` (prompt sem `-f` com stdin em terminal):
  <https://pubs.opengroup.org/onlinepubs/9799919799/utilities/rm.html>
- POSIX.1-2024, Utility Syntax Guidelines (diretriz 10, `--` encerra as opções):
  <https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap12.html>
- Semgrep, imagem nonroot e "root permissions" da imagem padrão:
  <https://docs.semgrep.dev/kb/semgrep-ci/using-nonroot-docker-image-with-gha>; `HOME` sem entrada no `/etc/passwd`:
  issue semgrep#6243.
- Dependabot `pre-commit`, de 2026-03-10:
  <https://github.blog/changelog/2026-03-10-dependabot-now-supports-pre-commit-hooks/>; valores de
  `package-ecosystem`: docs.github.com, "Dependabot options reference".
- Node.js, ciclo de vida (Node 26 LTS ativo desde 2026-10-28; Node 24 em manutenção): <https://endoflife.date/nodejs>
- Releases: trufflehog 3.100.1 (2026-11-23), shfmt 3.15.0 (2026-12-01), ripgrep 16.0.0 (2026-11-22), semgrep 1.188.0
  (2026-12-02), nas páginas de release de `trufflesecurity/trufflehog`, `mvdan/sh`, `BurntSushi/ripgrep` e
  `semgrep/semgrep` no GitHub; os sha256 e o digest da imagem são calculados na execução a partir do asset oficial.
- `scop/pre-commit-shfmt` `v3.15.0-1` e tags anotadas no `rev` (issue pre-commit/pre-commit#3645).
- GitHub Actions, `timeout-minutes` padrão de 360 min: docs.github.com, "Workflow syntax for GitHub Actions".
- Vault pessoal, notas de 2026-12-09: `Soteiros-Env-Lessons-2026-12-09.md:70-75` (rm travado no gate do #569),
  `Zero-Legado-Lessons-2026-12-09.md:15` (saída 1 depois de `local-ci OK`) e `Soteiros-Schema-Lessons-2026-12-09.md`
  (`cwd` dos subagentes, `:22-25`; prova do gate reaproveitada no ship, `:28-34`).

## Verificação

- Tarefas 2 a 13: os workers rodaram só checagens de sintaxe (D2). A lane C também conferiu o `install-tools.sh`
  (download dos três pins num diretório temporário, saída 0), o YAML dos 5 arquivos e
  `rg -c timeout-minutes .github/workflows/ci.yml` = 3.
- Tarefa 16, com o vermelho rodado sobre a versão da `origin/main` e o verde sobre a correção
  (`/tmp/scripts-redgreen.sh`, logs em `/tmp/red-<n>.log` e `/tmp/green-<n>.log`). Depois de cada troca, os arquivos
  corrigidos conferiram por `sha256sum -c`.

  | Par | Vermelho | Verde |
  |:-|:-|:-|
  | `pre-commit.sh` com `pre-commit-stdin.test.mjs` | 4 falhas e 2 passando | 6 passando |
  | `pre-commit.sh` sem o `--literal-pathspecs` do `git add`, só o teste do glob (R3) | 1 falha: no índice, `a1.txt` ficou com o trecho não staged | o verde acima |
  | `check-leaks.sh` com `test_check_leaks.py` | 7 falhas e 3 passando | 10 passando, nenhum pulado |
  | `local.sh` e `test_merge_policy.sh` com `test_ci_cleanup.py` | 5 falhas e 1 passando, em 30,8 s | 6 passando |

  - No vermelho do merge-policy, o `rm` ficou parado no prompt "rm: remove write-protected regular file
    '…/.git/objects/82/ff24…'?" até o SIGKILL dos 30 s. É a F4 reproduzida.
  - Caracterização (passa nas duas versões): o teste de stdin que já existia e o 2c (restage de arquivo totalmente
    staged); o `.leak-allow`, o identificador em arquivo rastreado no `--tree` e o stub de install-tools saindo 1; a
    segunda execução do `local.sh`, sem install-tools.
- Checagens rápidas do ci-static nos arquivos mudados (`/tmp/scripts-lint.sh`), todas com saída 0 no fim:
  - `bash -n` nos 6 `.sh` e `node --check` no teste `.mjs`;
  - ruff `check` e `format --check` e `mypy --strict` nos 2 `.py`, pelo venv do `local.sh`;
  - shellcheck 0.11.0 `-x` e shfmt 3.15.0 `-i 2 -d` nos 6 `.sh`, e actionlint 1.7.12 nos 3 workflows, pelos pins de
    `install-tools.sh`;
  - o markdownlint-cli2 fixado em `scripts/ci/markdownlint` nos 3 `.md`;
  - `check-refs.py`, `residuo.py` e o YAML de `dependabot.yml`, `.pre-commit-config.yaml` e dos 3 workflows;
  - `run-security.sh --selftest` ("selftest: ok") e `check-leaks.sh --selftest` (11 de 11).
  - O shellcheck deu SC2217 nos dois `rm -r "$src" </dev/null` do `run-security.sh`, porque supõe que o `rm` não lê o
    stdin. Lê, e é dali que vem o prompt da F4. As duas linhas ganharam `# shellcheck disable=SC2217` com o motivo, no
    estilo de `merge-policy.sh:36`.
  - O `structure.py` do harness achou 13 violações, todas anteriores e fora do diff (`apps/`, `bench/` e o
    `highlight.min.js` vendorizado). Nenhum arquivo ou diretório tocado aparece.
- doces-ou-travessuras (`doces.py --base origin/main`): a primeira passada deu TRAVESSURA nos dois
  `skipif(not _LINUX_X86_64)` de `test_check_leaks.py`. Um stub de `uname` no PATH do teste substituiu os marcadores,
  e os dois testes passaram a rodar em qualquer máquina. A segunda passada deu DOCE, e o par 2 rodou de novo com o
  mesmo resultado (7 falhas e 3 passando; 10 passando).
- Commits da tarefa 16. Antes de cada um, o `check-leaks.sh --staged` dos caminhos do commit deu gitleaks, trufflehog
  e identificadores limpos: `bc632f7c8` (fix(harness)), `5a9b3281a` e `ac30837b5` (fix(ci)) e o commit de docs que
  traz este registro.
- Tarefas 17 a 20: o gate, o PR, o CI remoto e o veredito do plan-reviewer ficam no corpo do PR e no relatório final,
  e não aqui (D4).

## Surpresas

- Tarefa 1: o caminho de comparação do plano, `~/.nycode/agent/skills/system/run-workflow/SKILL.md`, não existe. A
  cópia do harness está em `~/.nycode/skills/system/run-workflow/SKILL.md`, e as duas cópias arquivadas em
  `~/.nycode/archive/2026-12-10/skills-system/` são iguais a ela. O `SKILL.md` solto no worktree do schema, único
  arquivo do seu `skills/` sem rastreio, era igual às três (`cmp`); o `rm -r skills` saiu 0, e o `git status --short`
  daquele worktree ficou vazio. Mesma intenção do plano: provar que era a cópia do harness antes de apagar.
- Tarefa 6: o probe do plano, `spawn(cmd)` em `bash.ts` (também com 2 argumentos e como root), deu 0 achados ("Current
  version has 0 findings. Skipping baseline scan"), e sem achado o semgrep pula a comparação com a baseline que o
  spike precisava exercitar. O worker trocou o probe por `eval(cmd)` numa função exportada do mesmo arquivo: a regra
  `javascript.browser.security.eval-detected.eval-detected` disparou na linha 745, e a saída sem `--quiet` mostrou
  "Creating git worktree from '2e2649f4e…' to scan baseline."
- Tarefa 8: o plano pedia `export TOOLS_BIN=$cache/bin-$(…)` numa linha só. O worker separou a atribuição do
  `export`, como pede o SC2155 do shellcheck, porque o `export` esconderia uma falha do `sha256sum`.
- Tarefa 16: a lista pessoal de identificadores barrou o primeiro commit. Ela casa qualquer caminho com forma de home,
  e os testes de `test_check_leaks.py` usavam um desses caminhos como sonda. O teste só precisa de um padrão
  qualquer, então a sonda virou `leakprobe-7f3a`, e o `.leak-allow`, que deve ficar vazio salvo achado benigno
  conferido, não cresceu. O par 2 rodou de novo, com o mesmo resultado.

## Log de decisões

- D1: as lanes A (tarefas 2-5), B (6-9) e C (10-13) rodam em paralelo, porque os arquivos são disjuntos e cada lane
  tem seu check; há opt-in permanente para isso, com no máximo 4 writers.
  - Modelo: swarm-worker no `antigravity-acp2/gemini-4-neon` em `xhigh`. Sem cota, `gemini-4-hydrogen` em `high`. Sem
    nenhuma cota, a sessão principal faz a lane em sequência. Nunca um modelo Claude.
  - `cwd` de todo subagente: `/tmp/scripts-agent-cwd.CJFZXK`, nunca o worktree. O spawn grava no `cwd` uma cópia do
    `SKILL.md` do run-workflow do sistema (vault `Soteiros-Schema-Lessons-2026-12-09.md:22-25`). Os briefs usam
    caminhos absolutos e comandos que começam com `cd ~/source/nycode-soteiros-scripts`.
  - A sessão principal faz as tarefas 14 a 16 e 19; git-delivery faz 17 e 18; plan-reviewer faz a 20, por último.
- D2: a verificação fica no fim, como manda o dono. Os workers escrevem código e testes e rodam só checagens de
  sintaxe (`bash -n`, `node --check`, `python3 -m py_compile`). Os testes rodam na tarefa 16 e o gate na 17.
- D3 (tarefa 6): `--user`. Spike com `semgrep/semgrep:1.188.0`, numa cópia limpa e com as flags de
  `run-security.sh:155-160`. O digest é o mesmo no `docker inspect` e na API do Docker Hub:
  `sha256:6b9720fe4840fd9469f9189ce61a8cfa5ff6200c786e7ef5a822c3ec58f880c8`.
  - Rodada 1, com `--user 1000:1000 --env HOME=/tmp`: saída 1 com o achado em `bash.ts`, e `find ! -user 1000` vazio.
  - Rodada 2, simulando o uid 1001 do runner: a cópia recebeu `chown -R 4242:4242` (saída 0) e o container rodou com
    `--user 4242:4242`. Saída 1 com o mesmo achado, e `find ! -user 4242` vazio.
  - Limpeza: o `chown` de volta e o `rm -r` saíram 0. O probe do plano mudou de `spawn` para `eval` (Surpresas).
- D4 (tarefa 16, como o D19 do registro do schema): os resultados do gate (tarefa 17), o PR e o CI remoto (tarefa 18) e
  o veredito do plan-reviewer (tarefa 20) ficam no corpo do PR e no relatório final. Um commit depois do gate trocaria
  o head da prova, e o ship rodaria o gate de novo.
- A1 (~90%, base: o pedido "raiz e scripts"; a pergunta foi auto-recusada pelo bypass): o escopo são os arquivos da
  raiz, `.github/`, `.husky/` e `scripts/`.
- A2 (~80%, base: `.husky/pre-commit` roda bash, e o macOS traz o bash 3.2): `pre-commit.sh` não usa `declare -A`,
  `mapfile` nem `[[ -v ]]`. Os laços seguem o `read -r -d ''` que o arquivo já usa. No bash 3.2 a 4.3, com `set -u`,
  expandir um array vazio aborta com "unbound variable": todo uso dos arrays novos e de `acmr` fica dentro de um
  `if ((${#<array>[@]} > 0)); then … fi`, como `:23,42,74` já fazem.
- A3 (~80%, base: o `AGENTS.md` proíbe `git stash`, e várias sessões dividem o checkout): se as checagens reescrevem
  um arquivo parcialmente staged, o hook sai 1 sem tocar no índice. Rejeitado: o stash que pre-commit.com e
  lint-staged usam.
- A4 (~75%, base: docs da imagem nonroot do semgrep e a issue semgrep#6243 sobre `HOME`): o semgrep roda com
  `--user "$(id -u):$(id -g)" --env HOME=/tmp`. A tarefa 6 valida isso. Alternativa: um container que faz `chown`
  antes do `rm`.
- A5 (~70%, base: `.pre-commit-config.yaml:1` diz "Same tool pins as the CI gates", e o `shellcheck-py` ainda não tem
  tag 0.12.0): o shellcheck fica em 0.11.0 até o wrapper sair. O ruff fica em 0.17.5, porque regerar
  `requirements-ci.txt` exige `uv`, que não está instalado.
- A6 (~85%, base: regra "GA mais nova com pelo menos 7 dias", igual ao cooldown do Dependabot): os alvos são semgrep
  1.188.0, trufflehog 3.100.1, rg 16.0.0 e shfmt 3.15.0. Digests e sha256 são calculados na execução a partir do
  asset oficial, nunca copiados do plano.
- A7 (~70%, base: são manifests do próprio Nycode, sem equivalente no upstream): o Dependabot npm de
  `scripts/ci/markdownlint` e `scripts/ci/stryker` não herda a regra que ignora majors.
- A8 (~70%, base: o histórico de duração não pôde ser lido no modo plano): `timeout-minutes` = 2× a maior duração com
  sucesso do job nas últimas 20 execuções do `ci.yml` na `main`, arredondado para o múltiplo de 5 seguinte, com
  mínimo de 15.
- A9 (~85%, base: `engines` exige `>=22.19.0`): os testes do `ci.yml` continuam em Node 22, a mínima suportada. Só os
  jobs de ferramenta vão para o 26.
- A10 (~85%, base: diffs do #556 lidos): o conflito com o #556 fica só em `README.md:439-440`, onde os dois mudam as
  mesmas linhas. Nos outros arquivos as mudanças caem em trechos separados.
- A11 (~85%, base: `scripts/checks/regressions/test_check_refs.py:6` testa `scripts/check-refs.py`; `scripts/ci/` já
  tem 7 arquivos de código): os dois testes Python novos ficam em `scripts/checks/regressions/` (2 → 4 de 7), que a
  raiz `scripts` do pytest já coleta (`run-static.sh:154`).
- R1, revisão T3 do plano (security-reviewer em `antigravity-acp2/gemini-4-neon` `xhigh`), com veredito "executável
  com as correções 1 a 10". Conciliação, conferida no código:
  - aceitos: 1 (CRÍTICO: virou a segunda parte de F1, AC16 e o teste (d) da tarefa 2), 2, 3, 5 a 10 e os quatro itens
    BAIXOS de 11;
  - 4 em parte: os nomes que começam com `-` viraram F12 e AC17, com o `cp` do `--tree` incluído. Recusado ignorar
    links simbólicos (Não feito);
  - antes da R2, a sessão principal corrigiu: `--no-hardlinks` no clone do spike (tarefa 6), porque o `chown -R` da
    rodada 2 trocaria o dono dos objetos de `~/source/nycode/.git`; `git hash-object --no-filters` no hook (tarefa 2);
    config global do git desligada nos testes que fazem commit (tarefas 2, 7 e 8); `acmr` na guarda de A2.
- R2, segunda e última revisão (security-reviewer em `antigravity-acp2/gemini-4-neon` `xhigh`), sem CRÍTICO, com
  veredito "executável após o ALTO e os dois MÉDIOS, sem terceira revisão". Conciliação, conferida no código:
  - ALTO 1, aceito com variante: o `./` incondicional viraria `.//tmp/...` nos caminhos absolutos do `--selftest`
    (`check-leaks.sh:242-245`), e os checks que esperam falha passariam sem ler o arquivo. Só os nomes que começam
    com `-` ganham `./`;
  - MÉDIO 2, aceito e ampliado: o `HEAD~1` da `origin/main` só muda docs e JSON. Sem achado no diff, o semgrep pula a
    comparação com a baseline, que é o passo que faz checkout dentro da cópia e escreve no seu `.git`. O spike pede um
    achado novo num arquivo que já existe na baseline e uma cópia limpa, porque as lanes A e C editam o worktree ao
    mesmo tempo;
  - MÉDIO 3, BAIXOS 4 e 5 e as duas notas, aceitos (tarefas 8, 15 e 17 e o Não feito);
  - acrescentado na conciliação: o `[ -e ]` em `scan_trufflehog_files` (tarefa 3), porque um link staged cujo alvo
    não foi copiado fica quebrado na cópia.
- R3: a sessão principal revisou os diffs das lanes A, B e C, e tudo confere com o plano. A revisão achou um caso a
  mais, corrigido na tarefa 2.
  - O problema: `git add -- "$file"` e `git diff --quiet -- "$file"` tratam o nome como pathspec com glob. Com
    `a[1].txt` staged, o restage também gravaria os trechos não staged de `a1.txt`, que é a falha da F1 por outro
    caminho.
  - A correção: as duas chamadas ganharam `--literal-pathspecs`, com um teste novo em `pre-commit-stdin.test.mjs`.

## Resultados

Scorecard depois das correções, com base na tarefa 16. O gate e o CI remoto ficam no corpo do PR (D4).

| Dimensão | Estado | Base |
|:-|:-|:-|
| Segurança | sem lacuna conhecida depois dos testes da tarefa 16 | F1, F2, F3 e F12 fechados, com vermelho na `origin/main` e verde no branch. Fica o risco do Não feito: links simbólicos e entradas T |
| Supply chain e CI | lacuna baixa | F6, F7, F8 e F10 fechados. Os pins Python esperam o `uv` (Não feito) |
| Confiabilidade | sem lacuna conhecida depois dos testes da tarefa 16 | F4 e F5 fechados. A AC10 (nenhum arquivo de outro dono nem `tmp.*` novo no cache) é conferida depois do gate, na tarefa 17 |
| Testes e gates | lacuna baixa | 21 testes novos (5 em `node:test` e 16 em pytest) cobrem trecho parcial, índice, nomes com `-`, glob e stdin em terminal. As decisões do dono no Não feito continuam |
| Arquitetura | SOTA, com nota | nenhum arquivo tocado passa de 800 linhas, e `scripts/checks/regressions/` tem 4 de 7 arquivos de código |
| Runtime e dependências | lacuna baixa | F9 fechado (Node 26 nos jobs de ferramenta). Os pins Python estão no Não feito |
| Documentação | sem lacuna conhecida depois do markdownlint, do check-refs e do residuo | F11 fechado, e o `MEMORY.md` ganhou as duas entradas de 2026-12-10 |
