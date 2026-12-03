# Implementação dos achados (`dsh` -> `nycode`)

Estado da implementação dos `34` achados do [backlog](backlog.md) nesta branch (PR `#454`). Regra usada:

- **Classe A**: entra ligada, porque não muda prompt, schema nem comportamento nominal do modelo.
- **Classe B**: entra **desligada** atrás de `experimental.*` em `settings.json` (ou da variável `NYCODE_EXP_*`), com `0` token a mais no Turno 1 enquanto estiver desligada. Ligar por padrão depende de uma rodada de `bench/` que aceite a mudança (custo pago, fora desta PR). Os itens B que só removem ruído sem mudar o que o modelo decide (`14`, `16`, `28`, `30` e a deduplicação de `31`) entram ligados e passam pelo `bench-pr` da PR.

Todos os testes são offline (provedor `faux`, servidores loopback, repositórios git temporários).

## Classe A

| Achado | Estado | Onde | Teste |
|---|---|---|---|
| `01` pool de concorrência e barreiras | Feito | `packages/agent/src/agent-loop.ts` (`maxParallelToolCalls = 10`) | `packages/agent/test/agent-loop-concurrency.test.ts` |
| `02` sandbox de SO | Feito, opt-in (`sandbox.mode`) | `core/permissions/os-sandbox.ts` | `test/shell-pid-proxy-sandbox.test.ts` |
| `03` escrita atômica | Feito | `utils/atomic-write.ts` (o helper duplicado `core/tools/atomic-write.ts`, sem chamadores, saiu em 2026-12-03; o fallback de diretório somente leitura foi portado) | `test/atomic-write-and-spill.test.ts` |
| `04` lock de sessão, `flush` e tool calls órfãs | Feito | `core/session-manager.ts`, `core/agent-session.ts`, `agent-loop.ts` | `test/session-shutdown-run-hardening.test.ts` |
| `05` TTL e diretório privado de spill | Feito | `utils/output-files.ts` | `test/atomic-write-and-spill.test.ts` |
| `06` redação e teto do OTLP | Feito | `extensions/diagnostico/observabilidade/exportar.ts` | `test/harness/extensions/diagnostico/obs/exportar.test.ts` |
| `17` encerramento em `5 s` e segundo sinal | Feito | `core/process-shutdown.ts`, modos `print`, `rpc` e interativo | `test/session-shutdown-run-hardening.test.ts` |
| `18` hardening git em worktree | Feito | `extensions/subagent/core/worktree.ts` | `test/subagent-worktree-team-hardening.test.ts` |
| `19` contenção de erro e teto de spill | Feito | `core/tools/output-accumulator.ts` | `test/output-spill-heap-guard.test.ts` |
| `20` `waitFor` por evento e teto UTF-8 | Feito | `extensions/run/registry.ts` | `test/session-shutdown-run-hardening.test.ts` |
| `21` versão futura e migração atômica | Feito | `core/session-manager.ts` | `test/session-shutdown-run-hardening.test.ts` |
| `22` sanitização e origem do título | Feito | `core/session-manager.ts`, `extensions/session-title/` | `test/session-shutdown-run-hardening.test.ts` |
| `23` redação de segredos MCP | Feito | `packages/mcp`, `extensions/mcp/runtime/` | `test/mcp-secret-redaction.test.ts` |
| `24` cerca `{pid, started}` e job Win32 suspenso | Feito | `utils/shell.ts`, `core/exec.ts`, `packages/env/daemon` | `cargo test` e `test/shell-pid-proxy-sandbox.test.ts` |
| `25` servidor de falhas HTTP/SSE | Feito | `packages/ai/test/http-sse-fault-server.ts` | `packages/ai/test/http-sse-fault-injection.test.ts` |
| `26` política de proxy | Feito | `core/http-proxy-policy.ts`, `core/http-dispatcher.ts` | `test/shell-pid-proxy-sandbox.test.ts` |
| `27` busca fuzzy com diacríticos e CJK | Feito | `packages/tui/src/fuzzy.ts` | `packages/tui/test/fuzzy.test.ts` |
| `33` guardas de heap e retenção | Feito | `core/tools/output-accumulator.ts` | `test/output-spill-heap-guard.test.ts` |
| `34` links Markdown, proxy no Vitest e `catch` vazio | Feito | `scripts/check-refs.py`, `vitest.base.ts`, `scripts/check-empty-catch.mjs` | `scripts/test_check_refs.py`, `scripts/check-empty-catch.test.mjs` |

## Classe B

| Achado | Estado | Chave | Teste |
|---|---|---|---|
| `07` pruner de `toolResult` antes da compactação | Etapa 1 feita (poda sem LLM; pula o resumo quando basta) | `experimental.pruneToolResults` | `test/experimental-features.test.ts` |
| `08` prefixo estável para `memory` e arquivos de contexto | Feito: índice de memória congelado até compactação/reload e `AGENTS.md`/`CLAUDE.md` idênticos carregados uma vez | `experimental.freezeMemorySnapshot` | `test/experimental-features.test.ts` |
| `09` spill em `grep`/`find` e offload de imagens | Spill feito (ligado); offload de imagens antigas no estouro de contexto feito | `experimental.imageOffloadOnOverflow` | `test/atomic-write-and-spill.test.ts`, `test/suite/agent-session-experimental.test.ts` |
| `10` `forkContext` no subagente | Feito (modo single em primeiro plano, mesmo modelo do pai, recusa acima de `60%` da janela) | `experimental.subagentForkContext` | `test/experimental-features.test.ts` |
| `11` lembrete `[3, 5, 8]` e retry de resposta vazia | Feito | `experimental.loopGuard`, `experimental.emptyResponseRetry` | `test/suite/agent-session-experimental.test.ts` |
| `12` preset minimal com PTY | Adiado | — | — |
| `13` promoção do `bash` em timeout | Já existia | `tools.bash.backgroundOnTimeout` | testes existentes |
| `14` DAG `blockedBy` e CAS no `team` | Feito (o `team` já é opt-in) | `NYCODE_TEAMS=1` | `test/subagent-worktree-team-hardening.test.ts` |
| `15` busca FTS5 entre sessões | Feito (`session_search` com exposure `deferred`, índice aberto na primeira busca) | `experimental.sessionSearch` | `test/experimental-features.test.ts` |
| `16` guarda de `next()` duplo | Feito | — | `test/session-shutdown-run-hardening.test.ts` |
| `28` supressão pós-`stop`, orçamento de wakeups e cursor | Feito | — | `test/session-shutdown-run-hardening.test.ts` |
| `29` rota `/anthropic` do `deepseek-flash` e visão V4.1 | Estimativa visual V4.1 feita; troca de rota adiada | — | `packages/ai/test/deepseek-image-tokens.test.ts` |
| `30` `PAGER=cat` e preâmbulo PowerShell | Feito | — | `test/shell-pid-proxy-sandbox.test.ts` |
| `31` `outputSchema`, `omitClosingText` | `outputSchema` feito (tool `structured_output` no filho); deduplicação feita (ligada); turnos vazios já eram ignorados por `getFinalOutput` | `experimental.subagentOutputSchema` | `test/experimental-features.test.ts`, `test/subagent-worktree-team-hardening.test.ts` |
| `32` delta ancorado na última `usage` | Feito; o estimador de `chars/token` fica como está, porque o delta usa o mesmo estimador nos dois lados e o viés se cancela | `experimental.anchoredContextDelta` | `test/experimental-features.test.ts`, `test/suite/agent-session-experimental.test.ts` |

## Adiados, com o motivo

- **`12` preset minimal com PTY persistente**: troca o conjunto de ferramentas do modelo inteiro e exige um PTY com prontidão `OSC 133;D`; sem rodada de `bench/` não há como saber se o corte de `-3.497` tokens no Turno 1 compensa a perda de assertividade.
- **`29` rota `/anthropic` como padrão do `deepseek-flash`**: muda o catálogo de modelos de todos os usuários; precisa de medição de cache com o provedor real.
- **`07` etapa 2 (resumo reaproveitando o prefixo em cache)**: só se mede com cache de provedor real.
- **`08` itens de `plan-mode` e parada na raiz `.git`**: mudam ferramentas e regras visíveis ao modelo; ficam para a rodada de eval do `freezeMemorySnapshot`.
- **`31` `X_OK` no binário do filho**: não se aplica; o `nycode` não aceita caminho de binário customizado para o filho, e o `resume` já recusa um `cwd` que sumiu.

## Como avaliar uma chave

Ligue a chave numa rodada de `bench/` (`bench/tools/bench-pr.sh`, regras em `docs/bench/RUNBOOK.md`), compare com as referências guardadas sem reexecutar os braços de referência e só então mude o padrão em `SETTINGS_DEFAULTS.experimental`.

## Estado da verificação desta PR

Commits desta rodada sobre `0697082`: `894ba3e` (gates de CI), `01ca9ff` (bugs da revisão), `5179a16` (testes que não acompanharam as mudanças) e `417c994` (exclusões do `trufflehog`). Evidência rodada num contêiner Linux x64, Node `22.23.5`, como `root`, sem chave de provedor.

### Bloqueios do CI do run de `4ee278074`: resolvidos

| Check | Correção | Evidência |
|---|---|---|
| `ci-static` `ruff format` | `ruff format` (`0.17.5`, a versão de `requirements-ci.in`) em `scripts/check-refs.py` e `scripts/test_check_refs.py` | `run-static.sh`: `ok ruff format (changed)` |
| `ci-security` `check-leaks` | `[[allowlists]]` no `.gitleaks.toml` para os dois fixtures, no padrão da entrada "Fake user:pass URLs"; as mesmas duas rotas na lista de exclusão do `trufflehog` em `scripts/check-leaks.sh`, que não lê o `.gitleaks.toml` | clone limpo do HEAD: `== gitleaks: clean` |
| `ci-security` `semgrep --error` | `// nosemgrep: javascript.lang.security.detect-child-process.detect-child-process` com o motivo, acima do `spawn` de `core/tools/bash.ts` | `semgrep 1.186.0` (mesmas regras e `--baseline-commit` do script): exit `0` |
| `CI test (coding-agent)` | testes atualizados (abaixo) | arquivos afetados verdes isolados; `./test.sh` abaixo |

Testes atualizados para o comportamento novo:

- `test/tools.test.ts`: o aviso de corte do `grep`/`find` agora é `[50.0KB limit reached. Full output: <caminho>]` (achado `09`); o teste do `grep` também confere as `105` linhas no arquivo de spill.
- `test/harness/core/cwd-switch/index.test.ts`: `stray` ignora `<sessao>.jsonl.lock`, o lock legítimo do `SessionManager` vivo do fixture (achado `04`).
- `test/model-fallback-diagnostic.test.ts`: o fixture chama `dispose()` antes de o filho RPC abrir a sessão (achado `04`).
- `test/interactive-mode-resume-missing-cwd.test.ts`: passa sem mudança no teste, porque a causa era um vazamento real (ver bugs corrigidos).
- `test/http-dispatcher.test.ts`: **decisão de contrato (achado `26`)**: destino loopback vai sempre direto, mesmo com `HTTP_PROXY` e sem `NO_PROXY`. O teste agora tunela uma origem não-loopback (`origin.test`, que o proxy de teste encaminha à origem local) e afirma que `127.0.0.1` não passa pelo proxy.
- `test/shell-pid-proxy-sandbox.test.ts`: um neto morto que fica zumbi (PID 1 que não recolhe órfãos, caso deste contêiner) conta como morto.

### Bugs encontrados na revisão de risco e corrigidos (`01ca9ff`)

- **Lock de sessão**: dois `SessionManager` do mesmo processo no mesmo arquivo (`/resume` da sessão aberta, fork) não compartilhavam o lock: o `dispose` do primeiro apagava o `.lock` com o segundo ainda escrevendo. Agora o lock é por conjunto de donos e some com o último. Os gerenciadores temporários liberam o lock: fork do `/resume` com `cwd` ausente, `switchSession` e `importFromJsonl` quando a checagem de `cwd` falha, renomear pelo seletor, o gerenciador inicial substituído no `main.ts` e o arquivo de origem do `createBranchedSession`. Lock com o nosso pid sem dono no processo (pid reaproveitado) é velho; lock vazio recém-criado é um escritor no meio da criação; o laço de retomada não termina mais sem lock e sem erro; `--continue`/`--resume` numa sessão travada mostram erro simples. Testes: compartilhamento, branch, pid reaproveitado, lock vazio e **processo filho real morto com `SIGKILL`**.
- **Shutdown**: no modo interativo, o limite de `5 s` e o segundo sinal saíam sem restaurar o terminal, e um `dispose` que lançava erro cancelava o limite (processo preso). No `print`, a resposta é descarregada antes do `dispose`, e o caminho de erro mantém o código `1`. O `rpc` foi revisado sem mudança.
- **`outputSchema`**: um agente com lista `tools:` nunca recebia `structured_output` (o `--tools` substitui a seleção), então o filho sempre falhava; o schema ia por variável de ambiente e vazava para netos e comandos `bash`; a falta da chamada sumia porque o `stderr` do filho quase nunca está vazio. Teste ponta a ponta com **processo filho real** (`src/cli.ts`) contra um servidor loopback de chat completions: prefixo do `forkContext`, rejeição de argumento inválido com nova tentativa, JSON validado e falha quando o filho não chama a ferramenta. O provedor `faux` só existe no processo de teste, por isso o servidor loopback.
- **`session_search`**: o índice SQLite é um só para todos os projetos, mas cada busca apagava as linhas dos outros diretórios e a consulta não filtrava por diretório (com dois processos, uma busca podia devolver sessões de outro projeto). Agora o `refresh` e a busca ficam no diretório da sessão (prefixo exato, sensível a maiúsculas), há `busy_timeout` e um runtime sem `node:sqlite` recebe erro claro. Node `22.19`: o `node:sqlite` existe sem flag desde `22.13`; o aviso `ExperimentalWarning` não aparece no CLI nem no RPC, que trocam `process.emitWarning` por no-op (`cli/setup.ts`, `rpc-entry.ts`), e o módulo só carrega na primeira busca. Verificado em `22.23.5`; executar um binário `22.19` baixado foi recusado pela política de permissões desta sessão.

### Verificação final

- [x] `npm run check`: exit `0`, sem erros nem avisos.
- [x] `npm run build`: exit `0`.
- [x] `run-static.sh` (`BASE_SHA` = merge-base com `origin/main`): `skill-lint`, `ruff check`, `ruff format`, `mypy --strict`, `shellcheck`, `shfmt`, `markdownlint`, `structure`, `check-refs`, `core-scope`, `criterio2`, `residuo` e `bench oracles` em `ok`. O passo `pytest + coverage` falha só em `2` testes de `session-transport` que também falham em `origin/main` neste contêiner e que a PR não toca; com esses `2` desmarcados: `665 passed`, e **`diff-cover` `91%`** (`scripts/check-refs.py` `91.6%`, `scripts/test_check_refs.py` `100%`).
- [x] `run-security.sh` num clone limpo do HEAD: `pins/permissions`, `actionlint`, `zizmor`, `gitleaks` (`clean`), `trufflehog history --only-verified` e `osv-scanner` em `ok`; o `semgrep` do script exige Docker, ausente aqui, e rodou à parte (exit `0`).
- [x] `bench/run.py affects --base origin/main --head HEAD`: `functional`.
- [x] `./test.sh` completo no head `ed2d1abe9` (merge com a `main` `acfac5cf6`): exit 0, nenhuma falha.
- [x] CI local (`scripts/ci/local.sh`, worktree limpa, `BASE_SHA=acfac5cf6`): `ci-static`, `ci-security` e `instruction-budget` verdes.

### Revisão de código e de segurança sobre `0aac9bde5` (2026-11-30)

Os dois revisores delegados falharam (o provedor recusou a versão do cliente); as duas revisões rodaram na sessão principal. Achados confirmados, cada um com teste que falhou antes da correção:

- **Sandbox de SO, escape pelo `.git`** (alta): só `.git/hooks` e `.git/config` eram somente leitura; o comando renomeava `.git`, recriava `.git/config` com `core.hooksPath` e o próximo `git` do host rodava os hooks dele. Agora o `.git` inteiro de cada raiz gravável é somente leitura (montado, não pode ser renomeado), como no `workspace-write` do Codex. Custo: `git commit`, `fetch` e outras escritas no repositório falham dentro do sandbox. Teste: `shell-pid-proxy-sandbox.test.ts` (`sb4`).
- **Worktree de subagente, filtro via `include.path`** (média): `git config --local` não segue `include.path`, então um driver `filter.*` definido num arquivo incluído rodava no `reset --hard` e no `status`. Agora a listagem usa `--includes`. Teste: `subagent-worktree-team-hardening.test.ts`.
- **Pool paralelo de ferramentas, ferramenta órfã** (média): com um erro no meio de um span, `Promise.all` rejeitava na hora e o lote era recuperado com as outras ferramentas ainda rodando. Agora, depois da primeira falha, nenhuma entrada nova começa e o erro só sobe quando as que estão em voo terminam. Teste: `agent-loop-concurrency.test.ts`.
- **Redação da URL de proxy** (baixa): a senha com `/` (o que torna a URL malformada) aparecia no aviso do stderr. Teste: `shell-pid-proxy-sandbox.test.ts`.

- **Lock de sessão velho, corrida na retomada** (média): dois processos que abriam a mesma sessão sobre um lock abandonado podiam ambos julgá-lo velho; o segundo apagava o lock novo do primeiro e os dois escreviam. Agora o lock velho é tomado por `rename` atômico e só é apagado se o inode for o mesmo que foi julgado; senão volta por `link` e a abertura falha com `SessionLockError`. Limite aceito: com três abridores simultâneos um lock pode se perder. Teste: `session-shutdown-run-hardening.test.ts`.

### Integração com a `main` depois do #459 e do #460 (2026-11-30)

O pedido foi "rebase". A branch já está publicada e o `AGENTS.md` proíbe force push, que o rebase exigiria; o `git-deliver integrate` integra por merge, como a branch já fez em `7d8a87af3`. A integração foi por merge, e os 33 conflitos foram resolvidos assim:

- **`write` e `edit`**: fica a escrita no lugar da `main` (#455 decidiu manter inode, modo e dono do arquivo). O `atomicWriteFile` continua disponível, mas as duas ferramentas não o usam.
- **Daemon Win32 (`packages/env/daemon`)**: a `main` implementou o mesmo spawn suspenso (`sys::resume`); fica a versão da `main` e sai a duplicata.
- **Lote de ferramentas (`agent-loop.ts`)**: ficam os spans com limite de concorrência e a recuperação desta PR, com o `mixedBatchGrouping: false` e os avisos de repetição (`streakWarningsById`) da `main`.
- **Resposta vazia**: o retry único da `main` (ligado por padrão) roda primeiro; o `experimental.emptyResponseRetry` desta PR só age depois dele.
- **Spill em disco (`output-accumulator.ts`)**: fica a versão desta PR (teto de bytes e desativação no erro), que cobre o caso de erro da `main`.
- **Proxy HTTP**: a política de proxy desta PR recebe os CAs da `main` (`SSL_CERT_FILE`, `NODE_EXTRA_CA_CERTS`).
- **Worktree de subagente**: o `runGit` desta PR passa a usar os helpers centrais da `main` (`buildSafeGitArgs`, `cleanGitEnv`).
- **Shutdown do RPC**: o controlador desta PR recebe da `main` a ordem "parar a entrada, rejeitar pedidos pendentes de extensão, depois descartar".

### Integração com a `main` depois do #471 (2026-11-30)

- **Lote paralelo de ferramentas**: um só agendador (`scheduleParallelToolRuns`) junta as barreiras `exclusive` do #471 com o limite de concorrência e a regra desta PR (depois da primeira falha nada novo começa, e o erro só sobe quando as que estão rodando terminam).
- **Índice de memória no prompt**: o #471 congela o índice por sessão sempre. Contrato antigo desta PR: congelado só com `experimental.freezeMemorySnapshot`. Contrato novo: sempre congelado (#471), atualizado depois da compactação (desta PR); a flag passa a controlar só a deduplicação de AGENTS.md e CLAUDE.md. O teste em `experimental-features.test.ts` perdeu o caso "flag desligada lê ao vivo", que contradiz o #471.
- **`outputSchema` de subagente**: o #471 trouxe `NYCODE_SUBAGENT_TYPED` (`isolated`, `outputSchema`) e esta PR traz `experimental.subagentOutputSchema`. Os dois ficam, ambos desligados por padrão; com os dois ligados, o caminho de delegação desta PR atende primeiro. Unificar os dois fica para uma mudança própria.
- **Settings e ferramentas**: `tools.timeouts` do #471 convive com `experimental`; o `bash` recebe `sandbox` e `defaultTimeoutMs`.

### Pendente

- [ ] **`bench-pr`** no head final: roda no poster da máquina do dono (Docker/Harbor e credencial do plano ou `BENCH_API_KEY_FILE`, nenhum disponível neste contêiner): `bench-pr.sh --pr 454` com `BENCH_PR_BUDGET` explícito, regras em `docs/bench/RUNBOOK.md`, sem reexecutar braços de referência guardados.
- [ ] Checks do CI no head enviado.
- [ ] Rodadas de `bench/` para decidir o padrão de cada chave `experimental.*` (fora desta PR, ver "Como avaliar uma chave").
- [ ] Itens adiados listados acima (`12`, rota do `29`, etapa 2 do `07`, partes do `08`), pelos motivos dados.
- [ ] Registrar em ADR a decisão do bloco `experimental.*` (o arquivo `docs/ADR.md` não existe nesta árvore).
