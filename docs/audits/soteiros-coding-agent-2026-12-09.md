# Auditoria SOTA de `packages/coding-agent` (2026-12-09)

Pedido do dono: rodar a skill `soteiros` em todas as pastas de `packages/coding-agent` e executar as recomendações com
certeza acima de 90%. A auditoria leu `origin/main` `2e2649f4e` com 16 lanes só de leitura (segurança, confiabilidade,
contratos, testes e dependências), e a sessão principal releu cada achado no código antes de entrar no plano. O plano
aprovado (T3, 38 tarefas) ficou em `~/.nycode/agent/plans/2026-12-09-01a25926.md`. Esse arquivo é da sessão e o próximo
plano o regrava, então as decisões que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/coding-agent-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e` (o mesmo commit
da auditoria, então nenhuma âncora de linha mudou).

## Escopo

- Entram 31 achados em 28 tarefas de código (MCP-01 crítico, 14 altos, o resto médio ou baixo), a atualização de
  dependências (D8) e os docs.
- Regra de entrada (D6): crítico e alto; médio de segurança barato; médio ancorado em contrato. Cada achado precisa de
  alvo estável com fonte primária acessada em 2026-12-09 ou de contrato do repo.
- Teste primeiro. O vermelho de cada achado é observado no fim (tarefa 33), revertendo só as linhas de comportamento.
  Se o teste passar sem a correção, o achado vai a NOTES e a correção sai.
- Ficam de fora os achados em arquivos de PR aberto (D2), as mudanças visíveis de UI (regra do dono), valores de projeto
  (tetos, timeouts) e os itens abaixo de 90% de certeza.

## Progresso

- [x] 1. Criar worktree e registro da auditoria
- [x] 2. Atualizar dependências fixadas (D8)
- [x] 3. Spike A3: FIFO no binário Bun
- [x] 4. MCP-01: servidor de projeto exige aprovação
- [x] 5. L15-02: edit_lines com escrita segura
- [x] 6. L15-01: env de projeto: caixa e vars Windows
- [x] 7. L1-04: placeholder não é remascarado
- [x] 8. L5-01: ferramentas de memória sob limites
- [x] 9. L13-01/02: gate de conclusão com splitSegments
- [x] 10. L13-03: uniq com - e -- não é leitura
- [x] 11. L1-03: guard de edit com caixa e realpath
- [x] 12. L10-01/02: export HTML sem XSS
- [x] 13. L4-02: extrator HTML linear
- [x] 14. L6-02: egress antes do cache do web_fetch
- [x] 15. L7-01: hook HTTP não segue redirect
- [x] 16. L3-01: lock bg compara pid cru
- [x] 17. L2-01/07: PDF com teto e byte ímpar
- [x] 18. L12-04: stripAnsi linear
- [x] 19. L12-05: FIFO no binário Bun (BUN_BE_BUN)
- [x] 20. L14-01: realpath do destino do worktree
- [x] 21. L14-02: --end-of-options no worktree add
- [x] 22. L3-02/06: settings sob ELOCKED e dir 0700
- [x] 23. L3-03: append de sessão serializado
- [x] 24. L2-06: chamada aninhada respeita exclusive
- [x] 25. L3-04/05+L10-06: modos 0600 e 0700
- [x] 26. L10-10: LSP prefere documentChanges
- [x] 27. L10-03: --no-approve/--safe no --worktree
- [x] 28. L16-06: timer de expiração com teto
- [x] 29. L5-04a: fork de workflow sem agent
- [x] 30. L2-05: clamp do limit do find
- [x] 31. L12-01/02: probe JPEG e wasm sem cwd
- [x] 32. Docs, ADR-0046, CHANGELOG e MEMORY
- [x] 33. Vermelho/verde por tarefa (scripts /tmp)
- [x] 34. Revisões: code, security e doces
- [ ] 35. Gate único (gate-runner)
- [ ] 36. Revisão do plano (plan-reviewer)
- [ ] 37. Entrega via git-delivery (PR sem merge)
- [ ] 38. Captura das lições e memória

## Surpresas

- As lanes de verificação V1-V8 e R1-R5 pararam na cota do antigravity (só a V2 devolveu relatório). A sessão principal
  releu os achados no código; os relatórios crus das 16 lanes ficaram guardados fora do repo, junto da sessão.
- Os números ADR-0042 a ADR-0045 já estão tomados por PRs abertos: #556 (0042 e 0043), #560 (0042), #559 (0044) e #565
  (0045). #556 e #560 disputam o 0042 entre si (item para o dono). Este PR usa ADR-0046.

## Log de decisões

- D1 MCP-01: servidores MCP de projeto (`.mcp.json` e `.nycode/mcp.json`) só sobem com o projeto aprovado por
  `isProjectApproved` (decisão salva ou prompt), como já fazem claude-hooks, claude-commands, claude-rules, output-styles
  e subagent. Sem UI e sem decisão salva, ficam fora. `--approve`/`-a` não grava decisão, então `nycode -p -a` num repo só
  com `.mcp.json` não carrega servidores de projeto. Diverge do `claude -p`, que carrega sem perguntar (docs de MCP do
  Claude Code, 2026-12-09), por segurança: a MCP Security Best Practices 2026-07-28 ("Local MCP Server Compromise") exige
  consentimento antes de executar comandos de servidor local. Entra como Breaking no CHANGELOG, com a migração (aprovar
  uma vez no modo interativo), e como ADR-0046. Rejeitado: copiar o `-p` do Claude, que roda código do repo sem
  consentimento. Fora: `mcp/cli/cli.ts:317,600`, que já usam só a decisão salva.
- D2: achados em arquivos de PR aberto ficam para depois do merge desses PRs. Conferido em 2026-12-09 18:51: #556, #559,
  #561, #564 e #565 seguem abertos. A sobreposição com este PR é só de docs (ADR, MEMORY, CHANGELOG), de
  `package.json`/`package-lock.json` (#566) e de `src/extensions/mcp/index.ts` (#556 nos imports :51-57; #564 em
  :342-348), longe das linhas deste PR.
- D3: highlight.js 10→11 vai em PR separado, porque muda as cores da TUI (regra do dono para UI).
- D4: a CSP do export HTML (L10-04) fica em Não feito; PATH segue permitido no env de projeto (o Claude não o descarta).
- D5 L5-01: helper `clampToSpawnLimits(agent, env)` em `subagent/routing/apply.ts` aplica a allowlist e o teto do pai
  depois de `withMemoryTools`, nos 3 pontos que somam as ferramentas de memória (`core/run.ts`,
  `core/modes/background.ts`, `fleet/background.ts`). `core/child.ts` fica intocado (#564). Efeito aceito: agente com
  memória sob pai restrito perde write/edit que o pai não cobre.
- D6: entram crítico, alto, médio de segurança barato e médio ancorado em contrato. Teste que passa sem a correção manda
  o achado a NOTES.
- D7: um PR, commits por módulo, sem merge; bench-pr fica pendente, sem waiver; entrega só pelo `git-delivery`.
- D8 dependências (pins exatos): @agentclientprotocol/sdk 2.12.0→2.13.2 (e `ACP_SDK_VERSION`), brace-expansion
  5.1.0→5.1.4, diff 8.0.4→9.0.0, minimatch 11.0.11→11.0.12 (GHSA-49wm-jrhm-7jr8), undici 8.13.1→8.14.1 (notas lidas),
  vscode-jsonrpc 8.2.1→10.0.2 (import `vscode-jsonrpc/node`), marked (dev) 18.3.0→18.4.1; Bun do workflow de publicação
  1.4.4→1.4.5. protobufjs GHSA-8fx3-xgfr-jv39 fica como risco residual (caminho inalcançável).
- D9: com a cota antigravity esgotada no início de uma onda, a sessão principal implementa em série e registra aqui.
- D10 L15-01: a comparação de nomes do env de projeto ignora caixa em toda plataforma (fail-closed). No Windows o SO
  resolve env sem caixa (docs de `process.env` do Node); no POSIX passam a cair só gêmeos minúsculos de nomes hostis,
  com aviso.
- D11 lanes de arquivos disjuntos: onda A W1 4-7, W2 8-11, W3 12-16, W4 17-21; onda B W5 22-24, W6 25-26, W7 27-29, W8
  30-31.
- D12 estrutura: só 3 arquivos novos (`test/cli/startup-launch.test.ts`, `test/image/photon-wasm-path.test.ts`,
  `test/core/session/session-export.test.ts`); pastas já com 7 arquivos de código não recebem arquivo; arquivos perto de
  800 linhas (`claude-hooks/runners.ts` 789, `subagent/fleet/background.ts` 784, `extensions/web/index.ts` 748) ficam
  abaixo do limite.
- D13: a revisão fresca do plano ficou bloqueada no plan mode (cota esgotada e subagente Claude proibido); roda antes da
  onda A.
- D14 (execução): o ADR de MCP-01 é o ADR-0046, porque 0042-0045 estão tomados por PRs abertos.
- D15 (execução, tarefa 2): o `.npmrc` do repo tem `min-release-age=2` (só instala versão publicada há mais de 2
  dias). A política do repo vence o alvo de D8: entram brace-expansion 5.1.4, diff 9.0.0, undici 8.14.1, vscode-jsonrpc
  10.0.2 e Bun 1.4.5; ficam @agentclientprotocol/sdk 2.12.0 (2.13.2 publicada em 2026-12-08 11:12Z), minimatch 11.0.11
  (11.0.12, com o GHSA-49wm-jrhm-7jr8, publicada em 2026-12-08 18:07Z) e marked 18.3.0 (18.4.1 publicada em 2026-12-08
  04:21Z; fica igual ao `packages/tui`). Os três sobem depois do cooldown, num commit próprio (item do dono).
- D16 (execução, tarefa 3, spike A3): Bun 1.4.5 (`bun --version`), binário compilado com as flags do `build:binary`
  (`--compile --bytecode --format=esm --no-compile-autoload-bunfig --no-compile-autoload-dotenv
  --compile-autoload-package-json`), FIFO com escritor em background. Sem `BUN_BE_BUN`, `spawn(process.execPath, ["-e",
  script, fifo])` roda o entrypoint do próprio binário com `-e script fifo` como argumentos (no Nycode, `-e` é
  `--extension`, `cli/args/args.ts:182,377`), o FIFO nunca é aberto e o escritor esgota o timeout. Com `BUN_BE_BUN=1`, o
  binário age como o CLI do Bun e devolve o conteúdo do FIFO. A3 confirmada: a tarefa 19 entra. O `bun -e` monta
  `process.argv` como o Node (`[execPath, arg]`), e o `FIFO_READER_SCRIPT` atual (`process.argv[1]`) leu o FIFO com a
  env; por isso a tarefa 19 muda só a env e deixa o script como está (menor que a ação do plano).
- D17 (execução, D9): às 19:12 a cota do antigravity seguia esgotada até 20:03. A onda B (tarefas 22-31) começa em série
  pela sessão principal durante a espera, em arquivos disjuntos dos da onda A (D11); a revisão fresca continua antes da
  onda A. Achado da revisão sobre as tarefas 22-31 é aplicado depois, e a tarefa volta ao vermelho/verde da tarefa 33.
  As lanes W5-W8 não rodam, o que guarda a cota para as revisões, o gate e a entrega.
- D18 (execução, tarefa 27): o "`--safe`" do AC25 é o `--safe-mode` (`safeMode`), o mesmo que a ação do plano lê. O
  `--safe` de `args.ts:444` é alias de `--no-bypass`, só desliga o bypass e não mexe na confiança em lugar nenhum, então
  o teste cobre `--no-approve`, `--safe-mode` e `--restricted`, mais o caso sem flag que copia.
- D19 (execução, tarefa 30): o `find` só devolve cursor quando há mais resultados que o `limit`, e com `limit: 1e300`
  nunca há. A checagem "cursor válido" do plano virou "sem `Next page`", com os dois arquivos do fixture no resultado.
- D20 (execução, tarefas 29 e 31): o `export` que o teste usa (`createDefaultExecutor`, `getFallbackWasmPaths`) fica
  fora do patch de comportamento `/tmp/ca-tN.patch`. Revertido o patch, o teste falha pelo comportamento, não pelo
  import (D6).
- D21 (execução, D17): às 19:40 a cota do antigravity esgotou de novo para hydrogen, carbon e neon, até 20:03:46. As
  tarefas 19-21 dependem das tarefas 3, 19 e 20, não da tarefa 1, então a sessão principal as fez em série durante a
  espera, nos arquivos da W4. A W4 fica só com as tarefas 17 e 18; achado da revisão fresca sobre 19-21 segue o D17.
- D22 (execução, D17/D21): as tarefas 17 e 18 também foram feitas em série na espera da cota, então a W4 não roda.
  Tarefa 18: o teto do teste caiu de <5 s (plano) para <1 s, porque o código antigo levou ~5,2 s nesta máquina com
  100 mil inícios de OSC e um teto de 5 s daria vermelho ambíguo; o código novo leva <1 ms, e o timeout do caso é 30 s.
  A propriedade contra o regex antigo passa com e sem a correção (guarda de equivalência); o vermelho é o caso de tempo.
  Tarefa 17: o stdout de todo `runPoppler` para ao passar `DEFAULT_MAX_BYTES` (mata o processo e marca `truncated`); a
  cauda do stderr conta 64 Ki unidades UTF-16, não bytes; sem spill em `writeOutputFile` (o aviso aponta `pages`). O
  texto do PDF passa a ter o teto de 2000 linhas ou 50 KB do `read`, que ignora `allow_large`. Resíduos: uma primeira
  linha com mais de 50 KB devolve só o aviso; um `pdfinfo` com mais de 50 KB antes de `Pages:` deixa a contagem de
  páginas ao leitor TS. Achado da revisão fresca sobre 17 e 18 segue o D17.
- D23 (tarefa 1, D13): revisão fresca às 20:04 (security-reviewer, gemini-4-hydrogen xhigh), sem CRITICAL, então o
  plano segue. HIGH tarefa 11: dobrar a caixa do único candidato tira as regras de caixa mista (`STANDING.md`,
  `homes()`, `agentDirs()`, arquivos administrados) no darwin/win32, e um `LOCAL.env` novo no diretório do agente
  passaria; a W2 mantém `[p, real]` como hoje e soma, só no darwin/win32, o caminho nativo dobrado
  (`canonicalizePathForGuard`) comparado com nomes e lugares dobrados, com testes de regressão. MEDIUM tarefa 4:
  o caso sem aprovação passaria sem a correção, porque a conexão começa depois de `setImmediate` e `loadMcpRuntime()`;
  o teste ganha um servidor de usuário como controle positivo. LOW tarefa 16: `rawLockPid` repete a guarda de
  `lstat` contra symlink. Sem achado: 5-10, 12-15 e 17-31. Visto e mantido: `config explain`
  (`package-manager-cli.ts:555`) passa `isProjectTrusted()` ao `loadMcpConfig` só para diagnóstico e não sobe
  servidor. Os três achados entram como regra obrigatória nos briefs da W1, W2 e W3.
- D24 (execução, tarefa 33): na primeira rodada, 8 tarefas (4, 7, 8, 10, 14, 15, 25 e 28) falharam no import, no
  vermelho e no verde, porque `packages/ai/src/providers/data/` (gitignored, gerado) não existia no worktree. Gerar de
  novo busca os catálogos upstream, que podem ter mudado desde `2e2649f4e`. Os dados foram copiados do worktree do
  #566 (mesma base, sem mudança em `packages/ai`) e validados com `node scripts/check-model-data.ts` ("valid"). Na
  segunda rodada as 8 tarefas deram vermelho na asserção e verde. As 28 tarefas têm vermelho na asserção esperada
  (nenhuma no import) e verde, e o worktree voltou idêntico depois das duas rodadas (hash de `git diff` e dos não
  rastreados). Nenhum achado vai a NOTES por D6.
- D25 (execução, tarefa 35): o gate troca `npm run build` por `npm run build:offline`, que faz os mesmos passos sem
  buscar os catálogos upstream (`generate-models`) e valida os dados copiados (`check:model-data`). A busca reescreveria
  o `models.generated.ts`, que está no commit, com os dados de hoje, e o gate deixaria de rodar sobre o head commitado.
  O CI segue com `npm run build`.
- D26 (execução, tarefa 34): revisões de código e de segurança (gemini-4-hydrogen xhigh), sem CRITICAL. Um HIGH e dois
  MEDIUM foram corrigidos na rodada 1 de 2 (um worker, vermelho/verde observado); dois LOW ficam como risco residual.
  A rodada 2 só estendeu um teste, depois da re-revisão focada abaixo.
  - R1a (HIGH): a aprovação salva não cobria o `.mcp.json` da raiz. `computeProjectTrustDigest` hasheava
    `.nycode/mcp.json`, não `.mcp.json`, então um `.mcp.json` novo ou mudado depois da aprovação (um `git pull`)
    subia servidores sem perguntar. O digest passa a incluir `.mcp.json`; teste em `trust-store-integrity.test.ts`,
    vermelho `expected true to be null`, verde. Projetos que já têm `.mcp.json` são perguntados uma vez depois da
    atualização (Breaking no CHANGELOG e ADR-0046).
  - R1b (MEDIUM): o export HTML (`export-html/index.ts:273,305`) nascia com o modo da umask, e o JSONL da tarefa 25
    já era 0600. Agora 0600; teste em `session-export.test.ts`, vermelho `expected 420 to be 384`, verde.
  - Re-revisão focada da rodada 1 (security-reviewer, gemini-4-hydrogen xhigh): sem achado no fechamento do R1a
    (`loadMcpConfig` e a CLI do MCP passam por `isProjectApproved` ou `ProjectTrustStore.get`), nem no tratamento de
    arquivo ausente, symlink, diretório ou FIFO. LOW: só `exportFromFile` tinha teste de modo, e o `/export` usa
    `exportSessionToHtml`; a rodada 2 estendeu o teste aos dois. Com só o ponto do `exportSessionToHtml` revertido, o
    teste fica vermelho na segunda asserção (linha 73, `expected 420 to be 384`). MEDIUM: um `.mcp.json` acima de
    1 MiB entra no digest por tamanho e mtime, não pelo conteúdo. Fica como risco residual: é a regra de todas as
    entradas do digest desde antes (`MAX_TRUST_HASHED_FILE_BYTES`, o `.nycode/mcp.json` igual), e um `git pull`
    muda o mtime; só uma cópia que preserva mtime (`tar`, `rsync -a`) de um arquivo do mesmo tamanho passa.
  - R1c (MEDIUM): 4 testes de modo (3 da tarefa 25, 1 da 22) dependiam da umask do runner: com umask 077 passariam
    sem a correção. Eles fixam `process.umask(0o022)` e restauram, como `integrity-hardening.test.ts`; t22 e t25 de
    novo vermelhos (0755 e 0644) e verdes.
  - LOW (tarefa 17): ordem do cache `popplerAvailable` no teste do PDF. Fica: o cache só encurta em `false` ou
    ENOENT, os testes anteriores do arquivo desligam o poppler, o teste novo é o último e o vitest 4.1.12 isola cada
    arquivo num fork.
  - LOW (tarefa 25): o revisor disse que o journal do SQLite nasce com o modo da umask. A sonda com `node:sqlite` e
    umask 022 deu banco 644 na abertura e journal, wal e shm 600: o SQLite copia o modo do banco. Fica só a janela do
    arquivo vazio entre abrir o banco e o `chmodSync`.
  - doces: as mesmas 2 TRAVESSURA antes e depois da rodada, ambas falsos positivos. `store.ts:258` valida com
    `typeof` o JSON desconhecido lido do arquivo de lock (fronteira de confiança); `actions.ts:137` é o retorno
    `refused` que já existia, só reordenado.
  - Escopo do R1a: o digest olha a pasta aprovada. Com a confiança gravada numa pasta pai ou numa subpasta, o
    `.mcp.json` da raiz do checkout fica fora, o mesmo limite que `.claude/*` e `.nycode/*` já têm; o core não importa
    `checkoutRoot` das extensões. As outras entradas de `CLAUDE_SHAPED` fora do digest (`.claude/output-styles`,
    `.claude/rules`, `.claude/CLAUDE.md`, `CLAUDE.local.md` e `.nycode/agents`) ficam para o dono.
- D27 (execução, tarefa 35): 7 commits locais de código, um por módulo (dependências, MCP-01 com o digest e o ADR,
  extensões, guard/export/web, arquivos e locks, ferramentas e worktrees, texto/fs/imagem), e 1 de docs; o ledger dá o
  commit de cada achado. O resultado do gate fica no corpo do PR e no relatório final, não neste registro: gravá-lo
  aqui mudaria o head depois do gate, e o PR abre no head do gate (tarefa 37).
- D28 (execução, tarefa 35): o primeiro gate, no head `64919ad8c`, deu verde em build, check, testes, estrutura,
  cobertura do diff (94%), install-lock, `npm ls`, p2 e binário, e falhou em três pontos. O `residuo` achou o
  escopo npm do upstream numa entrada nova do MEMORY. O `check-leaks --staged` achou o nome do vault na lista de
  progresso. O passo `pytest + coverage` do `run-static.sh` solto achou o `coverage` do uv sem pytest, a causa de
  ambiente já vista no #566. Os dois textos foram reescritos, o passo estático do gate passou a ser
  `scripts/ci/local.sh` (venv com pacotes fixados) e o gate inteiro roda de novo no head novo.
- D29 (execução, tarefa 35): o segundo gate, no head `aa5c69986`, deu verde em tudo menos o `ci-security` do
  `local.sh`: o semgrep (`detect-non-literal-regexp`, <https://sg.run/gr65>) acusou o `new RegExp` montado de string
  no scanner da tarefa 13 (`src/core/web/extract.ts`). A correção (`dafc13a36`) usa só literais, sem `nosemgrep`: a
  regex de abertura é um literal passado em cada chamada, e uma regex de fechamento genérica compara o nome da tag em
  código. Provas: a versão anterior e a nova dão os mesmos blocos em 200 mil casos aleatórios, os testes de web
  passam (9 arquivos, 69 testes) e o semgrep com a mesma imagem e as mesmas configs acha 3 pontos na versão anterior
  e 0 na nova. O gate inteiro roda de novo no head novo.
- D30 (execução, tarefa 35): o terceiro gate, no head `658c92a21`, deu verde em tudo, inclusive o `ci-security`, menos
  o `check-leaks --tree` já conhecido (nenhum achado nos arquivos do diff) e um teste do chord, pacote que este diff
  não toca. `holds.test.ts` ("costs about as much per member at 16,384 members as at 256") compara tempos, e a razão
  deu 6,70 para o teto de 3,25 com a máquina em load 54, por gates de outras sessões em paralelo. Isolado, ele passou
  3 de 3 com load perto de 40, e passou nos dois gates anteriores. Fica fora do escopo: relatado ao dono, não
  corrigido, com uma entrada nova no MEMORY. O gate inteiro roda de novo no head novo depois que a carga baixar.
- Suposições do plano: A1 (~95%) o `await isProjectApproved(ctx)` no `session_start` só espera o prompt, porque os
  handlers são aguardados; A2 (~95%) undici 8.14.1 não exige mudança de código; A3 (~85%) `BUN_BE_BUN=1` faz o binário
  compilado rodar `-e` (validada na tarefa 3); A4 (~92%) vscode-jsonrpc 10 só muda o caminho de import; A5 (~70%) a cota
  volta às 20:03 (-03); A6 (~92%) ler settings sem lock em ELOCKED nunca vê arquivo pela metade, porque a escrita é por
  rename.

## Resultados

Vermelho/verde observado nas 28 tarefas de código, todos na asserção esperada (tarefa 33, D24; detalhe no ledger), e
nas correções R1a e R1b da revisão (tarefa 34, D26). O ledger dá o commit local de cada achado (tarefa 35): 7
commits de código por módulo, 1 da correção do gate (D29) e os de docs.

- Entraram no código 31 achados em 28 tarefas (4-31): MCP-01 (crítico), 14 altos e o resto médio ou baixo, cada um
  com teste novo ou estendido. A tarefa 2 subiu 4 dependências e o Bun do workflow de publicação; 3 ficaram para
  depois do cooldown do `.npmrc` (D15).
- Docs: CHANGELOG do coding-agent (Breaking MCP-01 com migração, Changed das dependências, um Fixed por achado),
  ADR-0046 (D1, D14) e 8 entradas no MEMORY (cooldown do npm, `--approve`, teto de timer do Node, `BUN_BE_BUN`, env do
  Windows sem caixa, caminho do gerador do install-lock, regex não literal no semgrep e teste de tempo do chord sob
  carga).
- Medidas de desempenho nesta máquina: o regex antigo do extrator HTML levou 857 ms com 40 mil `<nav>` sem
  fechamento (cresce ao quadrado, ~21 s com 200 mil); o varredor novo leva ~17 ms com 200 mil. O `stripAnsi` antigo
  levou ~5,2 s com 100 mil inícios de OSC, o novo menos de 1 ms (D22).

### Scorecard depois das mudanças

| Dimensão | Estado | Base |
| --- | --- | --- |
| Runtime e dependências | lacuna menor | undici 8.14.1, diff 9.0.0, vscode-jsonrpc 10.0.2, brace-expansion 5.1.4 e Bun 1.4.5 no alvo; ficam @agentclientprotocol/sdk 2.13.2, minimatch 11.0.12 (GHSA-49wm-jrhm-7jr8) e marked 18.4.1 até o fim do cooldown (D15), highlight.js 10 (D3), cross-spawn, hosted-git-info e typebox (L8-03/04) e o protobufjs GHSA-8fx3-xgfr-jv39 (D8) |
| Arquitetura | não avaliada | nenhuma lane de arquitetura; só os limites de estrutura (800 linhas, 7 arquivos por pasta) foram conferidos nos arquivos tocados (D12) |
| Linguagem e idiomas | não avaliada | nenhuma lane de idioma; Biome limpo nos arquivos tocados, `npm run check` no gate (tarefa 35) |
| Erros e caminhos de falha | lacuna | corrigidos L3-01/02/03/06, L2-06, L16-06 e L12-05; ficam L1-05, L2-04, L4-03 a L4-07, L5-06, L6-03 a L6-05, L14-06 e L14-09 (Não feito) e L9-02 a L9-04, L12-06 a L12-09 e L14-10 (NOT ASSESSED) |
| Segurança | lacuna | corrigidos MCP-01, L1-03, L1-04, L3-04/05, L5-01, L6-02, L7-01, L10-01/02/03/06, L12-01/02, L13-01 a L13-03, L14-01/02 e L15-01/02; ficam L4-01, L4-04, L5-02, L6-01 (opção do dono), L10-04 (CSP, D4), L10-05, os escapes de terminal L11-02/03 e L16-01/02 (NOT ASSESSED) e L2-02/03 (#559) |
| Dados e contratos | lacuna menor | L10-10 corrigido; MCP-01 entrou como Breaking com ADR-0046 e migração; ficam L12-06 a L12-08 (NOT ASSESSED) e o resíduo do LSP abaixo |
| Desempenho | lacuna | L4-02 e L12-04 lineares (medidos acima), L2-01 com teto e L2-05 com clamp; ficam L2-04, L10-08, L11-04 e a metade stderr de L2-05 |
| Observabilidade | não avaliada | nenhuma lane de observabilidade; L10-07 (bug report) ficou em NOT ASSESSED |
| Testes e gates | lacuna menor | cada correção tem teste com vermelho/verde (tarefas 33 e 34), e os testes de modo fixam a umask (D26); ficam L16-03/04 (#561), L16-09 (NOT ASSESSED) e os resíduos de teste abaixo |
| Entrega e cadeia de suprimentos | lacuna menor | Bun 1.4.5 no `publish.yml`, install-lock regenerado e pins exatos; o CI não testa Node 26 (L8-09) |
| Web UI | não avaliada | o export HTML só foi visto por segurança (L10); a TUI ficou fora por regra do dono |
| Documentação | lacuna menor | CHANGELOG, ADR-0046 e MEMORY atualizados; ficam L8-06, L8-07 (README, item do dono) e L8-08 (#559) |

### Riscos residuais

- Tarefas 25 e 34 (R1b): sobrescrever um export JSONL ou HTML que já existe mantém o modo desse arquivo; o 0600 vale
  para arquivo novo.
- Tarefa 25: o índice do `session_search` nasce 0644 e vira 0600 logo depois de aberto; nessa janela o arquivo está
  vazio. Journal, wal e shm copiam o modo do banco (D26).
- Tarefa 34 (R1a): a aprovação salva cobre o `.mcp.json` da pasta aprovada, não o da raiz do checkout quando a
  confiança foi gravada numa pasta pai ou numa subpasta (limite que `.claude/*` e `.nycode/*` já têm). `.claude/rules`,
  `.claude/output-styles`, `.claude/CLAUDE.md`, `CLAUDE.local.md` e `.nycode/agents` seguem fora do digest (item do
  dono). Projetos que já têm `.mcp.json` são perguntados uma vez depois da atualização.
- Tarefa 17: o teste do teto do `pdftotext` depende de nenhum teste anterior do arquivo marcar o `pdftotext` como
  ausente no cache `popplerAvailable`; hoje todos desligam o poppler antes (D26).
- Tarefa 34 (R1a): arquivos do digest acima de 1 MiB, `.mcp.json` incluído, entram por tamanho e mtime; uma cópia que
  preserva mtime (`tar`, `rsync -a`) de um arquivo com o mesmo tamanho não pede a aprovação de novo (D26). O
  `readConfigFile` do MCP lê o `.mcp.json` sem teto de tamanho (anterior a esta mudança).
- Tarefa 26: o cliente LSP não anuncia `workspace.workspaceEdit.documentChanges`; um servidor que só manda `changes`
  segue aplicado por `changes`.
- Tarefa 24: a barreira de `exclusive` é parcial, como no modo sequencial: a chamada aninhada espera as outras
  exclusivas, não as compartilhadas que já rodam.
- Tarefa 28: com reset acima de ~24,8 dias, o timer dispara cedo no teto, faz um refresh e não é rearmado.
- Tarefa 31: a sonda completa do JPEG codifica a imagem inteira em base64; não há teste negativo para entrada grande
  que não seja JPEG.
- Tarefa 12: os scripts JS do export HTML ficam fora da medida de cobertura.
- Tarefas 17 e 18: resíduos no D22; a propriedade da tarefa 18 passa com e sem a correção (o vermelho é o caso de
  tempo).
- Tarefa 7: senha de URL que contém o placeholder de um segredo conhecido junto de outros caracteres ainda é
  mascarada de novo.
- Tarefa 9: `$(npm test)` deixou de contar como checagem (falha fechada: o gate pede a checagem de novo).
- Tarefa 13: em HTML malformado, uma tag de chrome sem fechamento cujo texto de abertura contém outra tag (por
  exemplo, num atributo) diverge do regex antigo: o varredor segue depois da tag de abertura, o regex tentava no
  caractere seguinte. Igualar (`lastIndex = index + 1`) traria de volta um caso quadrático. Efeito: sobra chrome no
  texto, sem impacto de segurança.
- Tarefa 8: os pontos de chamada em background (`core/modes/background.ts`, `fleet/background.ts`) não têm teste
  próprio, e o caso unitário de `tree-limits` passa com e sem a correção (o vermelho está em `run-limits`).
- Tarefa 16: `daemon.ts:129-140` não captura `SessionLockError`; o erro sobe de `start()` até `main.ts:638`, como a
  falha "locked".
- Tarefa 11: no darwin e no win32, um volume com caixa sensível também pede ou nega para nomes que só diferem na
  caixa (falha fechada).

## Fontes (acessadas em 2026-12-09)

- MCP Security Best Practices 2026-07-28, "Local MCP Server Compromise":
  <https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices>
- Claude Code MCP (o `-p` carrega servidores de projeto sem perguntar): <https://code.claude.com/docs/en/mcp>
- Claude Code settings (lista das variáveis do Windows descartadas do env de projeto):
  <https://code.claude.com/docs/en/settings>
- Node.js `process.env` ("On Windows operating systems, environment variables are case-insensitive"):
  <https://nodejs.org/api/process.html#processenv>
- Microsoft, WOW64 Implementation Details (ProgramFiles, ProgramW6432, CommonProgramFiles, CommonProgramW6432):
  <https://learn.microsoft.com/en-us/windows/win32/winprog64/wow64-implementation-details>
- Node.js timers ("When delay is larger than 2147483647 or less than 1 … the delay will be set to 1"):
  <https://nodejs.org/api/timers.html#settimeoutcallback-delay-args>
- WHATWG URL (controles C0 e espaço removidos antes do esquema): <https://url.spec.whatwg.org/>
- POSIX `uniq` (2024): <https://pubs.opengroup.org/onlinepubs/9799919799/utilities/uniq.html>
- gitcli (`--end-of-options`): <https://git-scm.com/docs/gitcli>
- LSP 3.17 WorkspaceEdit (`documentChanges` tem preferência sobre `changes`):
  <https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#workspaceEdit>
- Bun, "Act as the Bun CLI" (`BUN_BE_BUN=1`; não vale para build com `--trim`):
  <https://bun.com/docs/compiler/executables>
- OWASP SSRF Prevention Cheat Sheet (não seguir redirects):
  <https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html>
- JSON-RPC 2.0 (`-32600 Invalid Request`): <https://www.jsonrpc.org/specification#error_object>
- undici v8.14.0 e v8.14.1 (notas de versão): <https://github.com/nodejs/undici/releases>
- CWE dos achados: 59, 79, 88, 150, 178, 276, 362, 409, 427, 532, 667, 770, 863, 1333
  (`https://cwe.mitre.org/data/definitions/<n>.html`).
- Não obtidas: JSON Schema 2020-12 §6.1.1 e o README do proper-lockfile sobre ELOCKED; nenhum achado incluído depende
  delas.

## Ledger dos achados incluídos

Vermelho/verde das tarefas 33 e 34; commit da tarefa 35 (checkpoint local por módulo, antes do push).

| Achado | Tarefa | Arquivo:linha (2e2649f4e) | Teste | Vermelho/verde | Commit |
| --- | --- | --- | --- | --- | --- |
| MCP-01 (L1-01, metade MCP) | 4 | `src/extensions/mcp/index.ts:247-248,423-438` | `test/extensions/mcp/mcp-extension/session-hardening.test.ts` | vermelho: `['user-srv', 'project-srv']` em vez de `['user-srv']` e prompt chamado 0 vez; verde | `2bde339c4` |
| L15-02 | 5 | `src/extensions/hashline-edit/index.ts:74-78` | `test/extensions/hashline-edit/hashline-edit.test.ts` | vermelho: a escrita em `auth.json` resolve em vez de rejeitar; verde | `c16b82eab` |
| L15-01 | 6 | `src/extensions/env-settings/index.ts:131-219` | `test/extensions/env-settings/project-env.test.ts` | vermelho: as chaves hostis (`ComSpec` e outras) ficam no env; verde | `c16b82eab` |
| L1-04 | 7 | `src/extensions/secrets-obfuscator/obfuscator.ts:55` | `test/suite/extensions/secrets-obfuscator.test.ts` | vermelho: o unmask devolve `«secret:…»` no lugar da senha; verde | `c16b82eab` |
| L5-01 | 8 | `src/extensions/subagent/core/run.ts:279` (e 2 irmãos) | `test/extensions/subagent/nesting/tree-limits.test.ts`, `test/extensions/subagent/core/run-limits.test.ts` | vermelho: `write` passa o limite do pai (`run-limits`); verde | `c16b82eab` |
| L13-01/02 | 9 | `src/extensions/completion-gate/index.ts:92` | `test/extensions/completion-gate/mutation/is-check.test.ts`, `test/extensions/plan-gate/bash-mutation.test.ts` | vermelho: `is-check` e `bash-mutation` com o booleano invertido; verde | `c16b82eab` |
| L13-03 | 10 | `src/extensions/plan-mode/policy/bash-allowlist.ts:175` | `test/extensions/plan-mode/plan-hardening.test.ts` | vermelho: `isSafeCommand` aceita `uniq -` e `uniq --`; verde | `c16b82eab` |
| L1-03 | 11 | `src/core/permissions/guard/rules/edit.ts:155,163` | `test/core/permissions/guard/rules/edit.test.ts` | vermelho: no darwin `.ENV` não gera achado (`[]`); verde | `a7043f8f2` |
| L10-01/02 | 12 | `src/core/export-html/scripts/02-filters-and-format.js:186`, `03-rendering.js:390` | `test/core/export-html/xss.test.ts` | vermelho: `' javascript:alert(1)'` não é null e `<img` cru no HTML; verde | `a7043f8f2` |
| L4-02 | 13 | `src/core/web/extract.ts:63` | `test/core/web/hardening.test.ts` | vermelho: 20,6 s com 200 mil `<nav>` (teto 5 s); verde | `a7043f8f2`, `dafc13a36` |
| L6-02 | 14 | `src/extensions/web/index.ts:501` | `test/extensions/web/web-fetch-guards.test.ts` | vermelho: devolve a página do cache em vez de recusar; verde | `c16b82eab` |
| L7-01 | 15 | `src/extensions/claude-hooks/runners.ts:447` | `test/extensions/claude-hooks/http-hook-cap.test.ts` | vermelho: o servidor B recebe 1 requisição; verde | `c16b82eab` |
| L3-01 | 16 | `src/core/background-sessions/store.ts:266` | `test/core/background-sessions/hardening.test.ts` | vermelho: o release apaga o lock do foreground; verde | `76cf454e0` |
| L2-01/07 | 17 | `src/core/tools/read/read-pdf.ts:110,132` | `test/core/tools/read/pdf-and-binary.test.ts` | vermelho: `RangeError` no UTF-16BE ímpar e texto sem o aviso de `pages`; verde | `6a5226556` |
| L12-04 | 18 | `src/text/ansi.ts:45` | `test/text/ansi.test.ts`, `test/text/text-sanitizers.property.test.ts` | vermelho: 20,0 s com 100 mil `ESC ]` (teto 1 s); verde; a propriedade passa nos dois (D22) | `862eb86e2` |
| L12-05 | 19 | `src/fs/safe-file-io.ts:177` | `test/fs/safe-file-io-hardening.test.ts` | vermelho: spawn sem `BUN_BE_BUN=1`; verde; binário real com Bun 1.4.5: `REAL-FIFO-OK` | `862eb86e2` |
| L14-01 | 20 | `src/extensions/worktree-tools/index.ts:38-44` | `test/core/worktree/worktree.test.ts` | vermelho: sem `outside_managed_dir`; verde | `6a5226556` |
| L14-02 | 21 | `src/core/worktree/manager.ts` (`worktree add`) | `test/core/worktree/worktree.test.ts` | vermelho: `--lock` vira opção (`created`); verde | `6a5226556` |
| L3-02/06 | 22 | `src/core/settings/store/settings-store.ts:121-124`, `storage/settings-storage.ts:94` | `test/core/settings/settings-manager/file-integrity.test.ts`, `atomic-config-write.test.ts` | vermelho: leitura sob lock lança, diretório 0755 com a umask 022 fixa (D26) e erro de carga registrado; verde | `76cf454e0` |
| L3-03 | 23 | `src/core/session/store/file-store.ts:159-174` | `test/core/session/store/file-store-recovery.test.ts` | vermelho: o sumário conta 2 de 21 entradas; verde | `76cf454e0` |
| L2-06 | 24 | `src/core/agent-session/turn/nested-tool-calls.ts:260` | `test/core/agent-session/turn/nested-tool-calls.test.ts` | vermelho: as chamadas exclusivas se sobrepõem; verde | `6a5226556` |
| L3-04/05, L10-06 | 25 | `src/core/session/session-export.ts:43-44`, `session-search.ts:84`, `src/fs/zip.ts:70-72` | `test/core/session/session-export.test.ts` (novo), `session-search.test.ts`, `test/core/bug-report/bug-report.test.ts` | vermelho: modo 0644 em vez de 0600 nos 3 testes, com a umask 022 fixa (D26); verde | `76cf454e0` |
| L10-10 | 26 | `src/core/lsp/actions.ts:125` | `test/core/lsp/hardening.test.ts` | vermelho: a edição é aplicada 2 vezes; verde | `6a5226556` |
| L10-03 | 27 | `src/cli/startup/launch.ts:65` | `test/cli/startup-launch.test.ts` (novo) | vermelho: projeto tratado como confiável com as 3 flags; verde | `6a5226556` |
| L16-06 | 28 | `src/extensions/status-line/index.ts:423-433` | `test/extensions/status-line/hardening.test.ts` | vermelho: atraso de 9998203137493556 ms (teto 2147483647); verde | `c16b82eab` |
| L5-04a | 29 | `src/extensions/workflows/index.ts:82` | `test/extensions/workflows/hardening.test.ts` | vermelho: o fork leva `agent: general-purpose`; verde | `c16b82eab` |
| L2-05 (find) | 30 | `src/core/tools/search/find.ts:194` | `test/core/tools/search/search-v2.test.ts` | vermelho: o fd recusa `1e+300`; verde | `6a5226556` |
| L12-01/02 | 31 | `src/image/decode-limit.ts:40`, `src/image/photon.ts:56` | `test/image/image-pixel-limit.test.ts`, `test/image/photon-wasm-path.test.ts` (novo) | vermelho: JPEG com SOF0 depois de 256 KiB sem dimensão e candidato no cwd; verde | `862eb86e2` |
| MCP-01 (revisão, R1a) | 34 | `src/core/trust/trust-manager.ts:117-154` | `test/core/trust/trust-store-integrity.test.ts` | vermelho: a aprovação salva sobrevive a um `.mcp.json` novo (`expected true to be null`); verde | `2bde339c4` |
| L3-04 (revisão, R1b) | 34 | `src/core/export-html/index.ts:273,305` | `test/core/session/session-export.test.ts` (novo) | vermelho: export HTML 0644 em vez de 0600 (`expected 420 to be 384`), e na segunda asserção com só o ponto do `exportSessionToHtml` revertido; verde | `76cf454e0` |
| L8-02/03/04/05 (parte) | 2 | `package.json:55,58,69,71`, `src/extensions/lsp/client.ts:5`, `.github/workflows/publish.yml:57` | install-lock `--check`, `npm ls vscode-jsonrpc`, suíte | não se aplica: `--check` e `npm ls` da tarefa 2; `npm run check` no gate (tarefa 35) | `8c8b172a0` |

L1-01 (crítico) dizia que `hasTrustRequiringProjectResources` (`src/core/trust/trust-manager.ts:363`) ignora `.claude/`
e `.mcp.json`. A metade de hooks não se confirmou: claude-hooks já pede `isProjectApproved`. A metade MCP se confirmou e
virou MCP-01.

## Adiados por PR aberto (D2)

| Achado | Arquivo:linha | Evidência | PR |
| --- | --- | --- | --- |
| L2-02 (alto) | `src/core/tools/shell/bash-timeout.ts:54` | diretório `/tmp/nycode-bg` previsível e log 0644 que segue symlink | #559 |
| L2-03 (alto) | `src/core/agent-session/tools/tool-call-hooks.ts:104` | args reescritos por hook não são revalidados para ferramenta só chamável (codemode, deferred) | #559 |
| L8-08 (médio) | `packages/coding-agent/docs/settings.md:1` | 23 chaves de topo do schema sem doc | #559 |
| L7-02 (médio) | `src/extensions/monitor/index.ts:127` | `spawn()` que lança sincronamente vaza slot do registro, fd e timer | #565 |
| L3-07 (médio) | `src/core/session/file/session-file-sync.ts:58-62` | escrita parcial de `createEntriesFile` deixa arquivo órfão e EEXIST eterno | #556 |
| L7-03 (baixo) | `src/extensions/memory/index.ts:443` | `settings.json` com `[]` passa o teste de objeto e a escrita some com `{ ok: true }` | #556 |
| L9-05 (médio) | `src/core/resources/package-manager/command-runner.ts:170` | stdout/stderr sem teto e SIGTERM sem SIGKILL | #556 |
| L10-03 (parte `main.ts`) | `src/main.ts:175-185` | `applyStartupFlags` roda depois do preparo do worktree | #556 |
| L10-09 (médio) | `src/main.ts:536` | diagnósticos de flag de extensão descartados; `--model` sem valor vira flag booleana | #556 |
| L11-05 (médio) | `src/modes/interactive/interactive-mode.ts:673` | `stop()` não descarta o watcher de tema | #556 |
| L2-05 (parte grep) | `src/core/tools/search/grep.ts` | mesmo clamp de limit e cauda de stderr | #556 |
| L16-03 (alto) | `vitest.config.ts:24-28` | regex de limpeza de credenciais não pega `AWS_*`, `*_TOKEN` | #561 |
| L16-04 (alto) | `vitest.config.ts:43` | `test.env` troca `HOME` mas não `USERPROFILE`, XDG, `TZ`, `LC_ALL` | #561 |
| (#564) | `src/extensions/subagent/core/child.ts`, `registry/agents.ts` | contenção de MCP e ferramentas no filho; o L5-01 deste PR não toca esses arquivos | #564 |

## Não feito

Fora do escopo de D6 (valor de projeto, UI, custo alto ou certeza abaixo de 90%); cada um com a proposta da lane.

| Achado | Arquivo:linha | Evidência | Proposta |
| --- | --- | --- | --- |
| L1-05 (alto) | `src/core/sandbox/egress-proxy.ts:312,468,622` | requisições e sockets de saída sem timeout nem teardown quando o cliente cai | `timeout`/`signal` e destruir o upstream no `close` do cliente |
| L2-04 (alto) | `src/core/tools/read/read.ts:509,587`; `file-mutation/edit.ts:354` | imagem, UTF-16 ou faixa não streamável de 500 MiB vai inteira para um Buffer | teto por `stat` antes de `readFile` (valor de projeto) |
| L4-01 (alto) | `src/management-http/tools-manager.ts:320-332` | fallback do PowerShell passa caminhos como argumentos de `-Command` | passar os caminhos por env (`$env:...`) |
| L4-03 (alto) | `src/core/plugins/marketplace.ts:279-286` | download de plugin sem timeout, teto de bytes nem checagem de esquema no redirect | `AbortSignal.timeout`, `redirect: "manual"`, teto de 64 MiB |
| L4-04 (alto) | `src/core/plugins/marketplace.ts:286-296` | arquivo `file://` ou caminho relativo fora de `marketplaceRoot` | confinar por `realpath` e exigir arquivo regular |
| L4-05 (alto) | `src/self-update/managed-install.ts:57-63` | `fetchInstallerArtifact` sem timeout nem teto; aceita base `http://` | `fetchWithRetry` com timeout e teto; exigir `https:` |
| L4-06 (alto) | `src/core/plugins/marketplace.ts:227-239`; `installer.ts:114,169` | `execFileSync` de git e npm sem timeout; `.npmrc` do plugin vale | `timeout` + `SIGKILL`; descartar `.npmrc` |
| L4-07 (médio) | `src/management-http/fetch-with-retry.ts:43-77` | 429/503 refeitos sem espera nem `Retry-After` | backoff exponencial com jitter |
| L5-02 (alto) | `src/core/subagent/scratch.ts:47` | raiz `/tmp/nycode-scratch` sem UID | sufixo de UID, como `fleetRoot()` |
| L5-04b (alto) | `src/extensions/workflows/index.ts:82` | `costUsd: 0` fixo ignora o orçamento do workflow | somar o custo do uso dos resultados |
| L5-06 (médio) | `src/extensions/subagent/core/concurrency.ts:353` | o stagger descarta o `signal` | repassar o `signal` às duas chamadas |
| L6-01 (crítico na lane) | `src/extensions/web/search-providers.ts:156` | `web.search` (endpoint, `apiKeyEnv`) vem do settings de projeto | opção do dono: tirar `web.search` do escopo de projeto |
| L6-03 (alto) | `src/extensions/mcp/features/tasks.ts:313-319` | poll de task continua para sempre depois de erro de transporte | parar no erro ou backoff com teto |
| L6-04 (alto) | `src/extensions/llama/client.ts:251` | laços de load/unload sem prazo; `watch()` sem timeout de conexão | prazos com `AbortSignal.timeout` |
| L6-05 (alto) | `src/extensions/antigravity-acp/acp/policy/headless-oauth.ts:79` | `forwardCallback` sem timeout (irmãos usam 15 s) | `AbortSignal.any` com 30 s |
| L10-04 (médio) | `src/core/export-html/template.html:4` | HTML exportado sem CSP e com imagens remotas | proposta de CSP (D4) |
| L10-05 (médio) | `src/cli/startup/session-selection.ts:281` | `--from-pr` com branch que começa com `-` vira opção do git | recusar `-` ou `--end-of-options` |
| L10-08 (médio) | `src/core/structured-read/index.ts:63` | `.json` lido inteiro sem teto | teto por `stat` (valor de projeto) |
| L11-01 (alto) | `src/modes/interactive/mode-actions/lifecycle.ts:235` | `SIGINT` externo não restaura o terminal | somar `SIGINT` (UI) |
| L11-04 (médio) | `src/modes/interactive/components/tool-output/bash-execution.ts:104` | saída do `!` acumulada sem teto | cauda rolante (UI) |
| L14-03 (alto) | `src/extensions/cross-session/index.ts:135-139` | diálogo mostra 400 caracteres e entrega até 1 MiB | aviso de truncamento (UI) |
| L14-04 (alto) | `src/extensions/lsp/_shared/config/config.ts:155-161` | prompt de confiança do LSP mostra só `bin` | mostrar args, env e cwd (UI) |
| L14-06 (médio) | `src/extensions/lsp/index.ts:120-129` | crash depois do `initialize` respawna sem backoff | backoff e teto de reinícios |
| L14-08 (médio) | `src/extensions/commit/index.ts:94-95` | `/conflicts` sem `-z` falha em caminho não ASCII | `-z` e split em `\0` |
| L14-09 (médio) | `src/extensions/dap/client.ts:204-206` | `kill()` só com SIGTERM | SIGKILL depois de prazo; árvore no Windows |
| L15-03 (médio) | `src/extensions/notebook-edit/index.ts:82,105-119,174-176` | célula `null` passa a validação; sem `assertSafeLocalFilePath` | validar células e o caminho |
| L15-04 (médio) | `src/extensions/image-open/index.ts:71-74` | `xdg-open` no Windows | ramo `win32` |
| L16-07 (médio) | `src/extensions/command-palette/index.ts:27-34` | listener de input vaza por `session_start`; tecla fixa | guardar o disposer; `KEYBINDINGS` (UI) |
| L8-01 (alto) | `packages/coding-agent/package.json:59` | highlight.js 10.7.3 sem suporte | PR separado (D3) |
| L8-03 (parte) | `packages/coding-agent/package.json:57-60` | cross-spawn 8.0.0 e hosted-git-info 10.1.1 (este exige Node ≥22.22.2) | avaliar no repo todo |
| L8-04 (parte) | `packages/coding-agent/package.json` | typebox 1.4.8; quickjs-wasi 3.7.1 já está no #566 | avaliar no repo todo |
| L8-04 (cooldown) | `packages/coding-agent/package.json:45,64,88` | @agentclientprotocol/sdk 2.13.2, minimatch 11.0.12 (GHSA-49wm-jrhm-7jr8) e marked 18.4.1 são mais novas que o `min-release-age=2` do repo (D15) | subir a partir de 2026-12-10 15:07 (-03), com `ACP_SDK_VERSION` e o marked do `packages/tui` |
| L8-07 (médio) | `packages/coding-agent/README.md:14` | README diz que não há subagentes nem plan mode | proposta ao dono (marca) |
| L8-09 (baixo) | `packages/coding-agent/package.json:107` | CI não testa Node 26 (LTS ativo) | item do dono |
| L2-05 (metade stderr) | `src/core/tools/search/find.ts:384` | stderr do fd acumulado sem teto | cauda de 64 KiB, como `rpc-client.ts:51,105` |
| L12-01 (parte) | `src/image/decode-limit.ts` | TIFF e outros formatos sem sonda de dimensão | avaliar formatos |

## NOTES

Sem defeito alcançável ou só preferência (verificação de 2026-12-09); nenhum entra no código.

| Achado | Arquivo:linha | Nota |
| --- | --- | --- |
| L1-02 | `src/core/permissions/rules/bash-rules.ts:49,108` | regra declarativa `Bash(...)` do usuário casa o texto do comando e não desembrulha `bash -c`; o guard nativo (passo 3 de `gate.ts`, `guard/bash/rules.ts`) faz a própria análise e nega com prioridade sobre allow e bypass |
| L1-06 | `src/core/sandbox/config.ts:649` | settings de repo desligam `tlsTerminate`; o modo mask é "zero-secret" (o sandbox só vê o placeholder), então sem TLS a troca não acontece e o segredo real não entra (falha fechada) |
| L5-03 | `src/extensions/subagent/routing/capabilities.ts:117` | filho com `tools: []` herda a allowlist do pai; nunca passa dela |
| L5-05 | `src/extensions/subagent/core/run.ts:274` | `fork` pula `resolveSpawn`, mas o fork recebe as ferramentas ativas do próprio filho contido (`getActiveTools()` em `core/modes/fork.ts:51-54`), já dentro dos limites |
| L6-01 | `src/extensions/web/search-providers.ts:156` | ver Não feito (opção do dono) |
| L9-01 | `src/core/extensions/loading/discovery.ts:26` | entrada de extensão fora da raiz do pacote; instalar extensão já é rodar código dela |
| L12-03 | `src/modes/rpc/rpc-control.ts:94` | `__proto__` em `updatedInput`; o par RPC já controla o agente |
| L12-10 | `src/process/tree-cleanup.ts:58` | limpeza em `os.tmpdir()` sem checar UID; o sticky bit do /tmp impede apagar o diretório de outro usuário |
| L14-05 | `src/extensions/lsp/client.ts:222-225` | cabeçalho LSP sem teto; o servidor LSP é binário configurado e confiável |
| L14-07 | `src/extensions/commit/index.ts:58` | `AA`/`DD` não pegos; o `git commit` recusa arquivo não mesclado |
| L12-06 (metade -32600) | `src/modes/acp/acp-mode.ts:275` | requisição sem `method` não recebe `-32600` |
| L15-02b | `src/core/permissions/gate.ts` | mapear `edit_lines` no gate (a tarefa 5 já protege a escrita) |
| L8-06 | `packages/coding-agent/package.json:29` | `files` cita `containerization.md`, que o npm ignora |
| L3-03 (metade datasync) | `src/core/session/store/file-store.ts` | `fdatasync` por append |

## NOT ASSESSED

A cota acabou antes da verificação destes; ficam para seguimento, os de escape de terminal primeiro.

| Achado | Arquivo:linha | Evidência da lane |
| --- | --- | --- |
| L11-02 (alto) | `src/modes/interactive/notices/errors.ts:208` | erro final do provedor renderizado sem sanitizar |
| L11-03 (alto) | `src/modes/interactive/mode-actions/lifecycle.ts:597` | mensagens em fila (steering, follow-up) sem sanitizar |
| L11-06 (baixo) | `src/modes/interactive/mode-actions/commands.ts:353` | `/session` mostra o caminho sem sanitizar |
| L16-01 (alto) | `src/extensions/status-line/rows.ts:12-22` | stdout do comando de status (até 1 MiB) sem sanitizar e sem teto de linhas |
| L16-02 (alto) | `src/extensions/sheet-dialogs/info.ts:103-107,138,158` | `/agents`, `/memory`, `/hooks` sem sanitizar (irmão `confirm.ts:4,93,99` sanitiza) |
| L16-05 (médio) | `src/extensions/footer/index.ts:128-137` | status de extensão só tira `\r\n\t` |
| L9-02 (alto) | `src/core/extensions/runner/dispatch/tool-events.ts:98` | dispatch em camadas pula o watchdog de `tool_call` |
| L9-03 (alto) | `src/core/extensions/isolation/worker-host.ts:403` | worker que morre depois do start deixa RPCs esperando o timeout |
| L9-04 (médio) | `src/core/extensions/runner.ts:348` | listener de erro que lança interrompe os demais |
| L10-07 (médio) | `src/core/bug-report/bug-report.ts:29` | URL com token em texto livre e `cwd` no crash com `includeSession: false` |
| L6-06 (médio) | `src/extensions/mcp/resources.ts:183` | recurso grande salvo sem `diskSafeText`; `structuredContent` sem neutralizar |
| L12-06 (loadSession) | `src/modes/acp/acp-mode.ts:117` | sessão antiga descartada antes de a nova abrir |
| L12-07 (médio) | `src/modes/structured-output.ts:87` | schema raiz sem `type` rejeita JSON válido não objeto |
| L12-08 (médio) | `src/modes/print-mode.ts:363` | `--output-format json` diz sucesso antes do código 3 ou 6 do goal |
| L12-09 (médio) | `src/modes/rpc/client/rpc-client.ts:480` | `waitForIdle` espera o timeout depois da saída do filho |
| L14-10 (médio) | `src/extensions/cross-session/index.ts:154-173` | `ensureStarted` concorrente apaga o socket vivo |
| L16-08 (médio) | `src/extensions/dev-commands/keybindings.ts:83-90` | `/keybindings` sem mkdir, sem escrita atômica, sem tratar erro |
| L16-09 (médio) | `test/suite/harness.ts:165-176,321-326` | `createTempDir` sem `mkdtempSync`; harness vaza em erro |
| env do Claude | `src/extensions/env-settings/index.ts` | `CLAUDE_CODE_OAUTH_*`, `CLAUDE_AX_*`, seletores OTEL fora da lista; consumo pelo Nycode não verificado |

## Fechamento 2026-12-11

Passada de fechamento sobre o HEAD `85dcb369b` (origin/main), branch `fix/soteiros-close-coding-agent-2026-12-11`. Cada item aberto da doc entra com uma classe: (a) já corrigido ou aceito; (b) defeito aberto com alvo estável; (c) decisão do dono ou rodada medida; (d) nota, sem alvo estável; (e) não avaliável aqui. Foram corrigidos 45 itens de classe (b) em nove passadas (8, mais 8, mais 8, mais 8, mais 8, mais 4, a passada 7, a passada 8 e a passada 9, que fecha L1-05), teste primeiro (vermelho observado na asserção esperada, depois verde). As linhas aprovadas por oferta "aberta ao veto do dono" valem como aceitas: o #582 integrou todos os PRs sem veto. Esta passada não mudou texto visto pelo modelo, nomes, schemas nem descrições de ferramentas, valores padrão, `package.json`, lockfile nem o desenho da TUI. A passada 3 não toca o que a TUI desenha: só restaura o terminal num `SIGINT` externo. A passada 2 só tira sequências de terminal e controles de texto não confiável antes de desenhar: texto legítimo e cores SGR saem iguais (exceções registradas nas linhas: tabulação em `Steering:`/`Follow-up:`, `\r` solto numa linha do status). A passada 5 só mexe em confiabilidade (cliente RPC, cross-session, ACP, `/keybindings`, `/memory`, `/conflicts`, ambiente de teste e o abridor de imagem no Windows) e não toca o que a TUI desenha nem o que o modelo vê. A passada 6 fecha a higiene que sobrava (`kill()` do adaptador DAP, diretório temporário do harness de teste, `docs/settings.md`, `files` do `package.json`), as linhas de dependência e decide as perguntas Q8 a Q11; não muda texto visto pelo modelo, nomes, schemas, descrições de ferramentas nem o desenho da TUI. Acrescenta cinco caminhos ao digest de aprovação do projeto (Q10) e quatro variáveis OTEL à lista que o repositório não pode definir (Q8). A passada 4 acrescenta a mesma limpeza à linha `File:` de `/session` (caminho legítimo igual) e não muda nada que o modelo veja; o único efeito visível é uma opção com valor faltando passar a sair com erro 1 (antes seguia como flag desconhecida). A passada 8 fecha as decisões Q2 (tetos de 64 MiB e de 64 KiB, prazos de 30 s e 600 s), remove `forceHotReloadPrompt` (Q12, com `### Removed` no CHANGELOG), revê o teto de linhas do widget de 5 para 10 (Q7), prova a CSP do export num navegador headless real e cobre `readWebSettings` com teste; muda o que o modelo vê só como erro novo de arquivo acima de 64 MiB em `read` e `edit`. A passada 7 aplica as decisões (c) que o orquestrador tomou por delegação do dono e muda, só nos pontos que cada decisão nomeia, o que o modelo vê (`--json-schema` com raiz sem `type` e sem palavra de objeto vira `{ value }`) e o que a TUI desenha (prompt de confiança do `lsp.json` com args, env e cwd; widget de status com no máximo 5 linhas, revisto para 10 na passada 8); também fecha `web.search.endpoint` e `apiKeyEnv` fora do escopo de projeto, o resultado JSON do goal com `is_error`, a CSP do HTML exportado e `extensionsIsolation: "auto"` no schema. `package.json` (versões) e lockfile seguem iguais; `forceHotReloadPrompt` ficou sem código na passada 7 e foi removido na passada 8 (Q12).

| Item (id e linha da doc) | Classe | Evidência e teste |
| --- | --- | --- |
| L2-02 (alto), D2, l.380; item 1 do orquestrador | b, corrigido | `bash-timeout.ts`: `BG_DIR` agora `${TMPDIR:-/tmp}/nycode-bg-$(id -u)`, `mkdir -p -m 700`, recusa symlink ou dono diferente (cai em `mktemp -d`) e `chmod 700`. Vermelho: 2 testes falhavam (log criado, escrita pelo symlink). Teste: `test/core/tools/shell/bash-timeout.test.ts` > `private log directory` (`is per user and owner-only (0700) under TMPDIR, whatever the umask`; `does not write through a planted symlink`). O texto da mensagem de `wrapForBackground` ficou igual. |
| L2-03 (alto), D2, l.381 | b, corrigido | `tool-call-hooks.ts` `recheckRewrittenToolCall`: procura a ferramenta em `getCallableTools()` e depois em `agent.state.tools`. Teste: `test/core/agent-session/tools/tool-call-hooks.test.ts` > `is checked against the schema of a tool only ctx.executeTool() can call` (vermelho antes: resultado `undefined`). |
| L4-05 (alto), Não feito, l.406; item 2 do orquestrador | b, corrigido | `managed-install.ts` `fetchInstallerArtifact`: `AbortSignal.timeout(60 s)` e só `https:` (`http:` só em loopback, via `isLoopbackHost`); a mensagem de erro não repete a URL. Teste: `test/self-update/managed-install-fetch.test.ts` (8 casos; vermelho 8/8 antes). |
| L4-07 (médio), Não feito, l.408; item 3 do orquestrador | b, corrigido | `fetch-with-retry.ts`: honra `Retry-After` (segundos ou data HTTP, RFC 9110 §10.2.3) até 10 s; acima disso devolve a resposta sem refazer; o abort do chamador interrompe a espera. Testes: `test/management-http/fetch-with-retry.test.ts` > `Retry-After` (vermelho 4 de 7 antes). O teto de 10 s é valor meu: ver pergunta Q2. |
| L5-04b (alto), Não feito, l.410; item 4 do orquestrador | b, corrigido | `workflows/index.ts` `createDefaultExecutor`: `costUsd` soma `details.results[].usage.cost` do subagente (antes `0` fixo). Teste: `test/extensions/workflows/hardening.test.ts` > `default executor reports the cost the subagent run spent` (vermelho: 0 contra 0,75) e o caso sem `details`. |
| item do doc do ai (`soteiros-ai-2026-12-09.md:79`): `bug-report-upload.ts:17`, `session-share.ts:139` | b, corrigido | Os dois chamam `assertSecureRadiusGateway` (já existente em `@nycode/ai/providers/radius-config`: https, http só em loopback, sem credencial na URL) antes de enviar token ou dados; o `session-share` mostra o erro e não lê o token. Testes: `test/core/bug-report/bug-report.test.ts` > `bug report upload transport` (3 casos) e `test/modes/interactive/session-sharing/session-share.test.ts` > `refuses a plain-http gateway before reading the token or sending the session` (vermelho 4/4 antes). |
| item do doc do ai (`soteiros-ai-2026-12-09.md:80`): `src/text/redact-secrets.ts:14` | b, corrigido | Duas regras novas: campo JSON (`password`, `secret`, `api_key`, `token`, `access_token` e variantes) até a aspa de fechamento, com valor de espaço, curto ou com aspa escapada, em texto puro e escapado dentro de string; linear (alternativas disjuntas). Testes: `test/core/bug-report/redact-secrets.test.ts` (`redacts a JSON secret value that has spaces…`, `redacts the JSON form escaped inside a string…`, caso hostil linear estendido; vermelho 2 antes). |
| item 6 do orquestrador: `src/text/sanitize-invisible.ts:33` `sanitizeBinaryOutput` | b, corrigido | A classe de controles passa a incluir DEL e C1 (U+007F a U+009F; U+009B é CSI, U+009D OSC; ECMA-48, CWE-150). Chamadores conferidos: `bash-executor.ts`, formatação de saída de ferramentas e renderizadores; `test/text`, `test/core/exec` e `test/core/tools/renderers` passam. Testes: `test/text/sanitize-invisible.test.ts` > `removes DEL and every C1 control, and keeps the Latin-1 text around them` (vermelho antes) e a propriedade de `text-sanitizers.property.test.ts`, agora com `\x7F-\x9F`. |
| L8-08 (médio), D2, l.382 | b, corrigido | `docs/settings.md` não cita 14 chaves de usuário do schema (`pathScopedModels`, `autoMode`, `worktree`, `disableWorkflows`, `crossSession`, `crossSessionInbound`, `allowManagedModsOnly`, `forceHotReloadPrompt`, `strictKnownMarketplaces`, `blockedMarketplaces`, `extensionsIsolation`, `allowManagedHooksOnly`, `httpHookAllowedEnvVars`, `disableBypassPermissionsMode`); 6 internas (`$schema`, `lastChangelogVersion`, `extensionChangelogVersions`, `trackingId`, `deviceId`, `showCacheMissNotices`) ficam de fora com razão. Comando: `SettingsSchema.properties` contra o texto (21 sem menção por regex, 14 de usuário). Corrigido na passada 6, só documentação: `docs/settings.md` ganhou as seções "Scoped models, auto mode, worktrees, workflows, and cross-session messaging" (`pathScopedModels`, `autoMode.*`, `worktree.*`, `disableWorkflows`, `crossSession.*`, `crossSessionInbound`) e "Managed policy keys" (as outras sete, lidas só de `managed-settings.json`). Fontes lidas (file:line): `model-resolver.ts:34-66` e `settings-manager.ts:678-686` (`pathScopedModels`); `auto-classifier/policy.ts:80-176` (camadas, `$defaults`, `hard_deny` gerenciado monotônico, `model` com `NYCODE_AUTO_MODE_MODEL`); `cli/startup/launch.ts:69-78`, `worktree-tools/index.ts:19-36` e `core/worktree/manager.ts:113-135` (`worktree.*`); `workflows/index.ts:112-137`; `cross-session/index.ts:38-62,205-210`; `isolation/policy.ts:50-67,109-124` (`allowManagedModsOnly`, `forceHotReloadPrompt`, marketplaces, `extensionsIsolation`), `core/plugins/marketplace.ts:69-82`; `claude-hooks/index.ts:526-528`, `status-line/config.ts:46`, `goal/session.ts:216-221` (`allowManagedHooksOnly`); `claude-hooks/config.ts:273-290` (`httpHookAllowedEnvVars`); `permissions/bypass-state.ts:19-25` (`disableBypassPermissionsMode`). Dois achados que a documentação agora registra sem mudar código: `forceHotReloadPrompt` é lido, mas `confirmHotReload` (`isolation/policy.ts:104`) não tem chamador em `src`, então a chave não tem efeito hoje (nota (d), sem alvo estável); o schema aceita `extensionsIsolation: "auto"` e o leitor ignora esse valor (vale o padrão `worker`). Sem teste: documentação. Passada 7: os dois achados têm linha própria abaixo (upstream conferido). |
| L8-08 (achado da passada 6): `extensionsIsolation: "auto"` | b, corrigido | O schema (`settings-nycode-schema.ts`) listava `"auto"`, que `resolveThirdPartyIsolationMode` (`isolation/policy.ts:116-124`) nunca honrou (vale `worker`). Upstream conferido (`git grep -i "forceHotReloadPrompt\|extensionsIsolation\|confirmHotReload\|managed-settings" upstream/main`: nenhuma ocorrência; controle positivo: `isolation` só aparece no `highlight.min.js` vendorizado): o upstream não tem camadas de isolamento, então a chave é só do Nycode, sem paridade a manter. O `docs/settings.md` não promete `auto`, então o menor conserto é o schema rejeitar o valor: `Type.Literal("auto")` saiu da união e `schemas/settings.schema.json` foi regenerado (`npm run generate:schemas`; `test/scripts/generate-schemas.test.ts` passa). Teste: `test/core/settings/settings-extensions-isolation.test.ts` (vermelho: `expected true to be false` para `auto`; `worker` e `in-process` seguem válidos). O leitor de `managed-settings.json` não passa pelo schema e segue ignorando qualquer outro valor. |
| L8-08 (achado da passada 6): `forceHotReloadPrompt` sem efeito | (c) decidido | Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim (opção B), corrigido nesta passada (`test/core/settings/settings-removed-keys.test.ts` > `forceHotReloadPrompt (Q12)…` e `test/core/extensions/isolation/managed-policy.test.ts` > `ignores forceHotReloadPrompt, a removed key…`; vermelho: o gerenciado ainda devolvia `forceHotReloadPrompt: true` na política e o `settings.json` não avisava `Unknown setting`). Razão: `confirmHotReload` (`isolation/policy.ts`) pede confirmação por caminho de extensão modificada, mas nada grava uma linha de base por arquivo, então o controle que o schema promete ("confirms before hot-reloading newly written extension code") não pode funcionar; não tem chamador desde o #465 (a34c16261). Saíram a chave do schema (`settings-nycode-schema.ts`), o campo da política e sua leitura, `confirmHotReload` e as constantes `HOT_RELOAD_*`, a linha de `docs/settings.md`, e `schemas/settings.schema.json` foi regenerado (`npm run generate:schemas`). Efeito sobre quem ainda tem a chave: `managed-settings.json` é lido campo a campo, então a chave é ignorada sem erro nem aviso; no `settings.json` o carregamento não dá erro e o validador de chaves avisa `Unknown setting "forceHotReloadPrompt"` (testes acima). Entrada `### Removed` no CHANGELOG. Q12 decidida (B). |
| L7-02 (médio), D2, l.383 | b, corrigido | `monitor/index.ts` `start`: o `spawn` fica num `try/catch` que limpa o timer do prazo, destrói o log e fecha o run (`reg.finish(rec, { exitCode: 127 })`, como `run/shell.ts:412`) antes de relançar, então a ferramenta devolve o erro e o slot (limite de 8) volta. Teste: `test/extensions/monitor/background.test.ts` > `releases its run slot and deadline timer when spawn throws…` (cwd com NUL faz o `spawn` lançar; vermelho: 1 run vivo a mais). |
| L3-07 (médio), D2, l.384 | b, corrigido | `entry-file-writer.ts` `createEntriesFile`: um erro de escrita fecha o descritor e remove o arquivo parcial que a própria chamada criou (`wx` garante que não era de outro); o erro original sobe. Um arquivo preexistente continua intacto (EEXIST antes de criar). Teste: `test/core/session/file/entry-file-writer.test.ts` (3 casos; vermelho: o arquivo ficava com a linha do cabeçalho; a falha é provocada por um `BigInt` no entry, que faz `JSON.stringify` lançar depois de criado o arquivo, no lugar de um ENOSPC real). |
| L7-03 (baixo), D2, l.385 | b, corrigido | A linha do doc (`memory/index.ts:443-446`) hoje é `setAutoMemoryEnabledSetting` (`/memory on\|off`), `:427-435`: um `settings.json` com array na raiz passava por `typeof === "object"`, a flag ia para o array e sumia no `JSON.stringify`, e o comando dizia que gravou (o arquivo do usuário era reescrito sem a flag). Agora um array devolve `settings.json is not a JSON object; not modified` e o arquivo fica intacto (RFC 8259 §4). A entrada é o arquivo do usuário, não argumento de ferramenta (a linha do doc dizia "tool input"). Teste: `test/extensions/memory/hygiene.test.ts` > `/memory on\|off` (`refuses a settings.json that holds an array…`; vermelho: `expected '[\n  1,\n  2\n]\n' to be '[1,2]'`; o caso com objeto já passava). |
| L9-05 (médio), D2, l.386 (SIGKILL) | b, corrigido | `command-runner.ts` `runCommandCapture`: no prazo, SIGTERM e, 2 s depois (`KILL_GRACE_MS`), SIGKILL se o filho ainda não fechou; o timer sai em `close` e `error`. Irmão seguido: `process/terminate-child.ts` `terminateChild` (antes `extensions/lsp/process.ts`) (SIGTERM, graça de 2 s, SIGKILL; o mesmo 2 s de `killProcessTreeGraceful`); o número 2 s é o desses irmãos. `CapturedChildProcess.kill` aceita o sinal. O teto de stdout/stderr é a pergunta Q2. Teste: `test/core/resources/package-manager/command-runner/command-runner-timeout.test.ts` (filho real que ignora SIGTERM; vermelho: estouro do teste de 12 s; o caso sem estouro já passava). |
| L9-05 (teto de stdout/stderr), D2, l.386 | (c) decidido | `command-runner.ts` `runCommandCapture` acumulava stdout e stderr sem teto. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/core/resources/package-manager/command-runner/command-runner-output-cap.test.ts`, 3 casos; vermelho: o filho de 80 MiB só terminava no prazo e a cauda do stderr vinha inteira, 3145934 caracteres contra o máximo de 66036). Agora o stdout passa de 64 MiB (`MAX_CAPTURED_STDOUT_BYTES`, o valor de leitura de arquivo inteiro, Q2 opção A) e o filho é parado (SIGTERM e, 2 s depois, SIGKILL, o mesmo caminho do prazo) com `<comando> wrote more than 64 MiB of output; stopped`; um stdout de exatamente 64 MiB passa. O stderr guarda só os últimos 64 KiB (`ByteTail`, novo em `src/process/byte-tail.ts`, também usado por grep e find), que é o que a mensagem de falha mostra. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L10-03 (parte `main.ts`), D2, l.387 | a | `src/cli/startup/launch.ts:62-66` `enterWorktreeOrStartBackground` já deriva o override de trust de `safeMode`/`restricted`/`projectTrustOverride`; teste em `test/cli/startup-launch.test.ts`. O resto (um `--json-schema` ruim sai depois de criar o worktree) é preferência de ordem. |
| L10-09 (médio), D2, l.388 | b, corrigido | A causa é de todas as opções com valor na próxima palavra, não só `--model`: último argumento, a condição `i + 1 < args.length` falhava e a opção caía em `unknownFlags.<nome> = true` sem diagnóstico. `args.ts`: `VALUE_OPTIONS` (21 opções, as que tinham a condição) e um ramo que devolve `<opção> requires a value` como erro (como `--name`); `main.ts` agora imprime, depois de `reconcileExtensionFlags`, os diagnósticos que a segunda passagem acrescentou (antes trocados e nunca impressos, por exemplo `--flag=talvez` de flag booleana de extensão) e sai com 1 se algum é erro. Teste: `test/cli/args/session-and-resource-flags.test.ts` > `an option last on the command line, without its value` (21 opções e a passagem de reconcile; vermelho 22 de 23). A impressão em `main.ts` não tem teste próprio (o `main` inteiro precisa de uma extensão com flag booleana registrada): é cola de 3 linhas sobre o diagnóstico que o teste de reconcile já cobre. |
| L11-05 (médio), D2, l.389 | d | `interactive-mode.ts:656-675` `stop()` não chama `stopThemeWatcher`, mas todo caminho de `stop()` termina em `process.exit` (`lifecycle.ts:105-146`) e os seletores, `resources.ts:411` e `main.ts` já a chamam; sem fonte estável nem caminho alcançável. |
| L2-05 (parte grep, clamp), D2, l.390 | a | `grep.ts:264` `Math.max(1, floor)`; o `limit` é comparado em JS (`:434,487`) e nunca chega ao `rg`, então o `1e+300` não se aplica. |
| L2-05 (parte grep, cauda de stderr), D2, l.390 | (c) decidido | `grep.ts` acumulava `stderr +=` sem teto. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/core/tools/search/stderr/stderr-tail.test.ts` > `grep reports the tail of a huge stderr, not its head`; vermelho: erro de 3000014 caracteres contra o máximo de 65536). Agora o stderr é uma cauda de 64 KiB (`ByteTail`, `STDERR_TAIL_BYTES`), lida uma vez no `close`; a mensagem termina na última linha do filho. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L16-03 (alto), D2, l.391 | a | `vitest.base.ts:30-41` `scrubTestSessionEnv` apaga `NYCODE_*`, `*_API_KEY` e `*_TOKEN`, `AWS_*` e `GOOGLE_APPLICATION_CREDENTIALS`; chamado em `vitest.config.ts:22`. `*_SECRET` e `*_KEY` sem sufixo seguem de fora (nota). |
| L16-04 (alto), D2, l.392 (HOME, USERPROFILE, XDG) | b, corrigido | `vitest.config.ts` `test.env`: `USERPROFILE`, `XDG_CONFIG_HOME` e `XDG_CACHE_HOME` apontam para o mesmo diretório descartável do `HOME` (`.config`, `.cache`), como `./test.sh:44-52`. Teste: `test/vitest-environment/isolated-home.test.ts` lê as variáveis dentro do teste (vermelho com `XDG_CONFIG_HOME` e `XDG_CACHE_HOME` do ambiente: `USERPROFILE` indefinido). Os leitores continuam `ponytail/config.ts:62`, `claude-compat/lifecycle/targets.ts:33` e `llama/huggingface.ts:53`. |
| L16-04 (TZ, LC_ALL), D2, l.392 | d | `test.sh:51-52` fixa `LC_ALL=C` e `TZ=UTC`; igualar em `vitest.config.ts` é preferência, sem alvo estável. |
| (#564), D2, l.393 | e | A linha não nomeia defeito: `child.ts:252-259` e `registry/agents.ts:372-441` já expandem padrões MCP de `--tools`/`--exclude-tools`. Sem cenário concreto (por exemplo, filho carregando servidores MCP do pai apesar de `tools:`) não há o que avaliar; falta o cenário, não ferramenta. |
| L1-05 (alto), l.401 | b, corrigido | `egress-proxy.ts` `forwardToUpstream`: `res.once("close")` destrói o `upstreamReq` se a resposta ao cliente não terminou (como CONNECT e SOCKS em `:484-485,637-638`); depois da resposta inteira não há o que cortar. Teste: `test/core/sandbox/egress-proxy.test.ts` > `cuts the upstream request when the client drops before the upstream answers` (vermelho: `expected 'open' to be 'closed'`; o `afterEach` ainda estourava por causa do upstream preso). Passada 9, o resto de L1-05: `EgressProxy` ganhou prazo de conexão e prazo de ociosidade no lado do upstream, nos três caminhos (HTTP/MITM em `forwardToUpstream`, CONNECT e SOCKS via `armTunnelDeadlines`). Prazo de conexão 60 s (`UPSTREAM_CONNECT_TIMEOUT_MS`; TCP e, em HTTPS, o handshake TLS), valendo só até conectar: Squid `connect_timeout`, "connect_timeout 1 minute" (<https://www.squid-cache.org/Doc/config/connect_timeout/>). Prazo de ociosidade 15 min (`UPSTREAM_IDLE_TIMEOUT_MS`), sem byte em nenhum sentido e renovado a cada pedaço: Squid `read_timeout`, "read_timeout 15 minutes" e "After each successful read(), the timeout will be extended by this amount" (<https://www.squid-cache.org/Doc/config/read_timeout/>); SSE e WebSocket com tráfego não são cortados. Estouro: 502 no HTTP (resposta já iniciada: o socket do cliente é destruído), resposta de falha do CONNECT (502) ou do SOCKS (`0x05`) antes de abrir o túnel, e fechamento dos dois lados depois (o teardown da passada 3 segue: fechar um lado destrói o outro). Os dois valores são injetáveis (`connectTimeoutMs`, `idleTimeoutMs` nas opções) para teste. Testes: `test/core/sandbox/egress-proxy.test.ts` > `EgressProxy upstream deadlines` (`answers 502 when an HTTP upstream accepts and stays silent past the idle deadline`, `cuts an HTTPS upstream that never completes the TLS handshake at the connect deadline`, `does not apply the connect deadline once the upstream is connected`, e para `connect` e `socks`: `closes both sides when no byte moves for the idle deadline` e `stays open while bytes keep moving inside the idle deadline`; vermelho 4 de 15 antes: `expected 'hang' to be 502` nos dois HTTP e `expected 'open' to be 'closed'` nos dois túneis; verde 15 de 15). Não há teste do prazo de conexão em túnel TCP puro (conectar no loopback é imediato e o ambiente não oferece destino que não responda); o código é o mesmo `setTimeout` até `connect` já provado no caminho HTTPS. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L2-04 (alto), l.402 | (c) decidido | `read.ts` e `edit.ts` liam o arquivo inteiro num `Buffer` sem `stat`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/core/tools/read/whole-file-cap.test.ts`, 4 casos; vermelho 3 de 4: a leitura de UTF-16 e de imagem de 65 MiB seguia e o `edit` só dizia `Cannot edit binary file`). `assertWholeFileFits` (novo, `fs/safe-file-io.ts`, teto `MAX_WHOLE_FILE_BYTES` = 64 MiB, Q2 opção A) roda sobre o `stat` antes do `readFile` de imagem e de texto que precisa de Buffer em `read.ts` e antes do `readFile` de `edit.ts` (só nas operações locais, como os outros guardas) e recusa com `File "<caminho>" is <N> bytes, over the 64 MiB limit …`. O preflight de 10 MiB de texto (`read.ts`, `LARGE_FILE_PREFLIGHT_BYTES`) ficou como estava; texto UTF-8 em fluxo não é afetado. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L4-01 (alto), l.403 | b, corrigido | `tools-manager.ts` `extractZipArchive`: o script do `powershell.exe -Command` agora é constante e lê `$env:NYCODE_ZIP_ARCHIVE` e `$env:NYCODE_ZIP_DESTINATION` (`runExtractionCommand` ganhou o parâmetro `env`); os caminhos não entram mais no vetor de argumentos, então o PowerShell nunca os interpreta como código (CWE-88). Teste do vetor, sem PowerShell real: `test/management-http/tools-manager.test.ts` > `hands the zip paths to PowerShell through the environment, never as command text` (vermelho: argumento continha o caminho). |
| L4-03 (alto), l.404 | b, corrigido | `marketplace.ts` `downloadArchive`/`readCapped`: `AbortSignal.timeout(60 s)` para o download inteiro, `redirect: "manual"` com laço próprio (no máximo 20 saltos, o limite do Fetch Standard) que recusa Location não https, e leitura do corpo por `getReader()` com teto de 64 MiB (também por `content-length` anunciado) em vez de `arrayBuffer()`; o sha256 roda sobre o buffer já limitado (o zip precisa dele inteiro, então não há hash incremental). Valores 60 s e 64 MiB: valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). Testes: `test/core/plugins/marketplace-archive-fetch.test.ts` > `archive plugin download` (5 casos; vermelho 5/5: sem sinal, `redirect` indefinido, corpo ilimitado). |
| L4-04 (alto), l.405 | b, corrigido | `marketplace.ts` `readLocalArchive`: caminho relativo ou `file://` é resolvido por `realpath` e precisa ficar dentro da raiz do marketplace (cobre `..`, caminho absoluto e symlink para fora) e ser arquivo regular (`statSync().isFile()`, com o mesmo teto de 64 MiB); sem `marketplaceRoot` a fonte local é recusada (o único chamador, `installer.ts`, sempre passa a raiz). Testes: `marketplace-archive-fetch.test.ts` > `local archive plugin source` (vermelho 6 de 7; o caso que lê arquivo dentro da raiz já passava e segue passando). |
| L4-06 (alto), l.407 | b, corrigido | `marketplace.ts` exporta `PLUGIN_CHILD_OPTIONS` (`stdio: "pipe"`, `timeout: 600_000`, `killSignal: "SIGKILL"`), usado pelas três chamadas `git` de `fetchGitSubdir` e pelo `npm install` de `installer.ts`; o download do arquivo tem constante própria (`PLUGIN_DOWNLOAD_TIMEOUT_MS`, 60 s, L4-03). Valor decidido pelo orquestrador em 2026-12-11: 10 min; razão: o irmão `core/resources/package-manager` roda `clone` e `install` sem prazo nenhum (só as sondas usam `NETWORK_TIMEOUT_MS`, 10 s) e o próprio npm espera até 5 min por requisição HTTP (`fetch-timeout` padrão 300000), então 60 s matava instalação legítima em rede lenta (a primeira passada tinha usado 60 s, copiado de `tools-manager.ts` `EXTRACTION_TIMEOUT_MS`, que é extração local). Reversível; o dono pode vetar. Teste: `test/core/plugins/marketplace-child-timeouts.test.ts` (vermelho 2/2 com 600000 esperado e 60000 recebido; antes, `timeout` indefinido). |
| L5-02 (alto), l.409 | b, corrigido | `scratch.ts` `scratchRoot(base)`: a raiz passa a ser `<tmp>/nycode-scratch-<uid>` (`u` onde não há `getuid`), como `fleetRoot()`; as checagens de symlink, diretório real e dono continuam sobre a raiz própria, e um `nycode-scratch` criado por outro usuário deixa de importar. Os testes que escreviam o nome fixo (`hardening.test.ts`, `abort-recovery-scratch.test.ts`) passam a usar `scratchRoot`. Teste novo: `test/core/subagent/hardening.test.ts` > `keeps the scratch root per user, whatever sits under the old shared name` (vermelho: raiz com o nome antigo). Limite: o teste não cria diretório de outro uid; prova o nome por usuário. Efeito visível: o `TMPDIR` de um subagente agora é `.../nycode-scratch-<uid>/<pid>-<id>`. |
| L5-06 (médio), l.411 | a | `concurrency.ts:378` `waitForGateOrTimeout(existingGate.promise, staggerMs, signal)` já recebe o sinal e retorna se abortado (`:45-60`). |
| L6-01 (crítico na lane), l.412 | (c) decidido | `search-providers.ts` `resolveSearchProvider` usava `endpoint` e `apiKeyEnv` da visão fundida global+projeto (`nycode.getSettings()` em `web/index.ts` `readWebSettings`; `projectTrusted` nasce `true`, `settings-manager.ts:105`): `apiKeyEnv` nomeia qualquer variável e `endpoint` qualquer http(s), então um repositório escolhia o host que recebia a chave. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/extensions/web/search/settings-scope.test.ts` > `web.search endpoint and apiKeyEnv scope`, 4 casos; vermelho 4/4: `trustedSearchSettings` não existia). `trustedSearchSettings` (novo, em `search-providers.ts`) devolve o `web.search` fundido sem `endpoint` e `apiKeyEnv` e acrescenta os dois só de `managed-settings.json` e depois do `settings.json` global (o gerenciado vence), lidos como `egress-policy.ts:52-53` lê `web.allowedDomains` (`readManagedSettings`, `readGlobalSettings`); `readWebSettings` o chama, então os três usos de `web.search` (resumo, busca, `web_fetch`) passam por ele. `provider` e `maxSearchesPerSession` seguem a visão fundida. Teste de função com camadas injetadas; a ligação em `readWebSettings` (agora exportado) tem teste próprio na passada 8: `test/extensions/web/search/read-web-settings-scope.test.ts` (o `endpoint`/`apiKeyEnv` de projeto some e o global vale; vermelho 2/2 com a ligação trocada por `web?.search`). Documentado em `docs/settings.md` (linha `web.search.endpoint`, `web.search.apiKeyEnv`) e no CHANGELOG. Q1 decidida (A). |
| L6-03 (alto), l.413 | b, corrigido | `mcp/features/tasks.ts` `schedulePoll`: o `catch` do erro de transporte passava a dar `return` (a revisão de 2026-12-11 trocou isso por três falhas seguidas e `failed`, ver a linha dela abaixo); o reagendamento depois dele ficou só para "servidor ainda sem cliente conectado" (`getClient()` devolve `undefined`), que segue tentando. Testes: `test/extensions/mcp/runtime/features-hardening.test.ts` > `task polling` (`stops polling a task whose poll fails with a transport error`, depois substituído: vermelho 240 chamadas contra 1; `keeps polling while the server has no connected client yet` já passava e segue passando). |
| L6-04 (alto), l.414 | (c) decidido | `llama/client.ts`: `loadAndWait` e `unloadAndWait` só terminavam se o servidor deixasse de dizer `loading`/`unloading`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/extensions/llama/wait-deadline.test.ts`, 4 casos; vermelho 2 de 4: estouro do teste, a espera nunca terminava). Prazo de 600 s (`MODEL_WAIT_DEADLINE_MS`), junto com o `signal` do usuário (que segue cancelando na hora), e o erro nomeia o modelo e o tempo: `Model "<id>" was still loading after 600 s; gave up waiting …`. O DOC não propunha número; razão do valor: a carga a frio de um modelo GGUF grande a partir do disco leva minutos, então um prazo menor cortaria cargas reais, e 10 minutos ainda encerram um servidor que responde `loading` para sempre. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L6-05 (alto), l.415 | (c) decidido | `headless-oauth.ts` `forwardCallback` só tinha o `signal` do login. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/antigravity-acp/acp/policy/oauth/headless-oauth-timeout.test.ts`, 2 casos; vermelho: estouro do teste de 2 s, o `fetch` pendente nunca terminava). Agora `AbortSignal` de 30 s (`CALLBACK_TIMEOUT_MS`) combinado com o do login por `AbortSignal.any`; o erro do prazo diz `Antigravity's loopback listener did not answer the OAuth callback within 30 seconds`, e o aborto do login mantém a mensagem de antes. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L10-04 (médio), l.416 | (c) decidido | `export-html/template.html` não tinha CSP. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/core/export-html/template/csp.test.ts`, 4 casos; vermelho 4/4: o export não tinha a política nem o nonce). `generateHtml` gera um nonce por export (`newExportNonce`, 16 bytes aleatórios em base64) e troca `{{CSP}}` e `{{NONCE}}` no template antes de inserir qualquer conteúdo (o template ainda não tem texto da sessão). Política (`buildExportCsp`, em `template-assets.ts`): `default-src 'none'; script-src 'nonce-N'; style-src 'nonce-N'; style-src-attr 'unsafe-inline'; img-src data: https:; base-uri 'none'; form-action 'none'`. Sem `unsafe-inline` para scripts e sem `unsafe-eval` (conferido: os três scripts vendorizados não usam `eval` nem `new Function`). O `<style>` e os quatro `<script>` executáveis levam `nonce`; o bloco JSON de dados não executa. Para o script passar a valer sob a política, os sete `onclick` inline dos scripts do viewer (blocos expansíveis, `.tool-item`, botão JSONL) viraram `data-toggle="<classe>"` (e `data-toggle-skip-links` onde o `onclick` ignorava clique em link) e `data-action="download-json"`, com um ouvinte de `click` delegado em `04-navigation-and-init.js` que vira a classe em cada ancestral `data-toggle` do alvo, como os `onclick` aninhados faziam, e respeita a seleção de texto; o teste roda o script do viewer num `vm` com DOM falso e confere os três casos (aninhado, seleção, link). Os atributos `style=` (cores ANSI de `ansi-to-html.ts`) seguem permitidos por `style-src-attr`, então a renderização não muda. `img-src` aceita `https:` para manter imagens remotas de markdown (trade-off: uma imagem injetada ainda pode fazer um GET; sem `connect-src` nem scripts não há outro canal). Os sete testes que extraíam `<script>` por regex (`cjk`, `deep-tree`, `skill-block`, `xss`, `system-messages`, `cyclic-parent`, `read-line-range-display`) agora aceitam o atributo `nonce`. Navegador real, passada 8: export de uma sessão com mensagem do usuário, resposta com chamada de ferramenta e resultado longo (`/tmp/goal11/csp/export.html`, gerado com o código deste worktree), aberto no `chrome-headless-shell` do Playwright (`--enable-logging=stderr --v=1 --virtual-time-budget=5000 --dump-dom`): o stderr (140 KB) não tem nenhuma linha com "Content Security Policy" nem "Refused to" (contagem 0) e o DOM despejado tem os nós que só o script do viewer cria: 4 `tree-node` (0 no HTML de origem), 3 `user-message`, 3 `assistant-message`, 3 `tool-execution`, 4 `message-timestamp`, além de 15 `data-toggle` e 3 `expand-hint`. Nenhuma correção do modelo ou da CSP foi necessária. A prova anterior (política, atributos `nonce`, ausência de manipulador inline e o ouvinte no `vm`) segue valendo. Q6 decidida (sim). |
| L10-05 (médio), l.417 | b, corrigido | `cli/startup/session-selection.ts` (`--from-pr`): `git checkout --end-of-options <branch>` (precedente `worktree/manager.ts:184`; a branch vem de `gh pr view --json headRefName`, escolhida por quem abriu o PR; CWE-88). Conferido com git 2.53: `--end-of-options feat` troca de branch e `--end-of-options --orphan=x` vira nome de ref. Teste: `test/cli/session-selection/from-pr-checkout.test.ts` (vermelho: o argumento era `["checkout", "--orphan=pwned"]`). Resto: `worktree/manager.ts:190` (`checkout branch` com a branch que o próprio código criou) não foi tocado. |
| L10-08 (médio), l.418 | (c) decidido | `structured-read/index.ts` lia `.json` inteiro. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/core/structured-read/structured-read.test.ts` > `json size cap`; vermelho: `Unexpected non-whitespace character` ao ler um `.json` esparso de 65 MiB, o arquivo foi lido). `assertWholeFileFits` (64 MiB, o precedente `MAX_ARCHIVE_BYTES`) roda sobre o `stat` já feito, depois do caminho de arquivo pequeno sem consulta, e a mensagem nomeia tamanho e teto. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L11-01 (alto), l.419 | b, corrigido | `lifecycle.ts` `registerSignalHandlers`: `SIGINT` entra na lista e inicia o mesmo `shutdown({ fromSignal: true })`, com a escalada do segundo sinal. Corrigido na revisão de 2026-12-11: o caminho gracioso do primeiro sinal externo (`SIGINT`, `SIGTERM` ou `SIGHUP`) termina em `process.exit(0)` (`lifecycle.ts:111`); só um segundo sinal durante um desligamento travado sai com 130 (`forceExitStuckShutdown`, `:249`); o texto anterior ("saída 130, como `print-mode.ts:165`") valia só para o segundo sinal. Ctrl+C dentro da TUI não muda: com a TUI ativa o stdin está em modo raw (`packages/tui/src/terminal/terminal.ts:223-224`, `setRawMode(true)`), então o terminal entrega o byte 0x03 a `handleCtrlC` e não gera sinal (prova por leitura do caminho de código; só com a TUI parada, em modo cozido, Ctrl+C vira `SIGINT`). Durante Ctrl+Z, `handleCtrlZ` marca `jobControlSuspended` até o `SIGCONT` e o handler ignora o `SIGINT`, preservando o `ignoreSigint` (`:304`). Teste: `test/suite/regressions/modes/interactive-lifecycle/sigint-signal-shutdown.test.ts` (4 casos, vermelho 4/4: nenhum listener de `SIGINT`; a revisão de 2026-12-11 somou o caso `the graceful path of the first external SIGINT exits with 0`, de caracterização: passa no HEAD, 5/5). |
| L11-04 (médio), l.420 | (c) decidido | `bash-execution.ts:26,87-105,131`: `outputLines` sem teto, custo O(n²); a cauda rolante tem de decidir o tamanho e a semântica de `getOutput()` (`:232`). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Mexe no que a TUI guarda e no que `getOutput()` devolve; a cauda rolante fica fora deste goal. Q5 decidida (só L14-04 sim). |
| L14-03 (alto), l.421 | (c) decidido | `cross-session/index.ts:135-139`: prévia sanitizada de 400 caracteres e entrega até 1 MiB (`server.ts:23`); o aviso de truncamento muda o diálogo. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. O aviso de truncamento muda o texto do diálogo de entrega e a prévia já é sanitizada e limitada; fica fora deste goal. Q5 decidida (só L14-04 sim). |
| L14-04 (alto), l.422 | (c) decidido | `lsp/_shared/config/trust.ts:113-123` e `config.ts:155-161` passavam só `binaries` ao prompt de confiança do `lsp.json` do projeto. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/extensions/lsp/config.test.ts`, 3 casos novos e o de sanitização adaptado; vermelho: `loadLspConfig puts the project server's args, cwd and env in the trust dialog` falhou na asserção, o título não tinha `Commands:`; os outros dois, por usarem a opção nova `commands`, falharam com `TypeError`). `askProjectConfigTrust` recebe `commands: TrustedCommand[]` (`bin`, `args`, `cwd`, `env`; o `config.ts` monta com `commandsForLsp`) e desenha, no estilo do diálogo (um `ui.select` cujo título o componente `Text` quebra na largura, sem truncar: cortar esconderia o que vai rodar), `Commands:` com as linhas indentadas `- <bin> <args>`, `cwd: <caminho>` e `env: NOME=valor, ...`; o cabeçalho era `Binaries:`. Argumento com espaço, aspa ou barra invertida sai entre aspas JSON; tudo passa por `sanitizarTextoPlano` e vira uma linha (sem sequência de terminal), como o caminho e o hash já passavam; linhas iguais não se repetem. O hash do prompt segue o texto do arquivo, então mudar args ou env pede a confiança de novo (teste). Não conferi o diálogo no tmux. Q5 decidida (L14-04 sim). |
| L14-06 (médio), l.423 | d | `lsp/index.ts:110-138`: depois de `initialize` e saída, `isUnavailable` cria um cliente novo e `ensureStarted` apaga o backoff; o respawn só acontece na próxima chamada ou edição (sem laço quente) e não há fonte externa. |
| L14-08 (médio), l.424 | b, corrigido | `commit/index.ts` `/conflicts`: `git diff --name-only -z …` e `split("\0")`, como o `parsePorcelain`. Teste: `test/extensions/commit/commit.test.ts` > `lists an unmerged file whose name is not ASCII…` (vermelho: `"caf\303\251.ts": ENOENT`). |
| L14-09 (médio), l.425 | b, corrigido | `dap/client.ts` `kill()` chamava `child.kill()` (só SIGTERM): um adaptador que ignora SIGTERM ficava vivo. Agora usa `terminateChild` de `process/terminate-child.ts` (antes `lsp/process.ts:9-24`; a revisão de 2026-12-11 moveu o arquivo, ver a linha dela abaixo) (SIGTERM, 2 s, SIGKILL; árvore inteira no Windows via `killProcessTree`), o helper que a linha nomeava. Teste: `test/extensions/dap/dap.test.ts` > `kill() escalates to SIGKILL for an adapter that ignores SIGTERM` (filho real que ignora SIGTERM; vermelho: `expected true to be false`, o pid seguia vivo; verde 10/10). |
| L15-03 (médio), l.426 | b, corrigido | `notebook-edit/index.ts`: `assertSafeLocalFilePath(resolved, "write")` depois de `resolveToCwd` (como `apply-patch/tool.ts:59` e `hashline-edit:78`), antes de `stat`/`readFile`; `validateNotebook` recusa célula que não seja objeto (`cells[N] is not an object`), em vez do `TypeError` de `c.id`/`existing.cell_type` em célula `null`. Escolha: recusar o caderno inteiro, não só a célula alvo, porque `null` em `cells` já viola o nbformat e o arquivo não é reescrito. Testes novos: `test/extensions/notebook-edit/notebook-edit.test.ts` (6 casos; vermelho 5 de 6: `TypeError`, edição que seguia com `null` no arquivo, symlink para `/dev/null` lido até o erro de JSON, caminho em `/proc` chegando ao `stat`). |
| L15-04 (médio), l.427; item 5 do orquestrador | b, corrigido | `image-open/index.ts` `openFile`: `open` no darwin, `rundll32 url.dll,FileProtocolHandler <arquivo>` no win32 (como `browser/open-browser.ts:13-16`), `xdg-open` no resto; `NYCODE_IMAGE_OPENER` continua mandando. Teste: `test/extensions/image-open/image-open.test.ts` > `openFile: abridor padrão por plataforma…` (`process.platform` simulado e `spawn` espiado por passagem direta; vermelho: `xdg-open` no lugar de `rundll32`). Os testes `nativo` e `outra sessão saindo` desse arquivo precisam de `dist/` (`npm run build`) e não rodaram aqui. |
| L16-07 (médio), l.428 | a | `command-palette/index.ts:27` registra o listener, mas `extension-chrome.ts:269` `clearExtensionTerminalInputListeners` roda em `resetExtensionUI` (`commands.ts:56`, `interactive-mode.ts:268`) a cada recarga e troca de sessão: o vazamento não é alcançável. A tecla `enter` fixa é preferência (d). |
| L8-01 (alto), l.429; item 7 do orquestrador | (c) decidido | `packages/coding-agent/package.json:59` highlight.js 10.7.3 sem suporte. Classe (b), "PR de dependência separado" (orquestrador): não toquei `package.json` nem lockfile. Atenção: D3 da doc diz que 10→11 muda as cores da TUI (regra do dono para UI). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. highlight.js fica em 10.7.3 neste goal: 10 para 11 é major e muda as cores da TUI. OSV consultado em 2026-12-11 (`POST https://api.osv.dev/v1/query`, highlight.js 10.7.3, npm): resposta `{}`, nenhuma vulnerabilidade registrada. Q11 decidida (não). |
| L8-03 (parte), l.430 | (c) decidido | cross-spawn 8.0.0 e hosted-git-info 10.1.1 (este exige Node ≥22.22.2). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. São majors; nenhum entra neste goal e `package.json` e o lockfile ficam como estão. |
| L8-04 (parte), l.431 | (c) decidido | typebox 1.4.8; `quickjs-wasi` 3.7.1 já entrou com o #582. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Atualização de patch e minor chega pelo Dependabot (cooldown de 7 dias), fora deste goal. |
| L8-04 (cooldown), l.432 | (c) decidido | `@agentclientprotocol/sdk` 2.13.2, `minimatch` 11.0.12 e `marked` 18.4.1 passaram do cooldown do `min-release-age=2` (a doc marca 2026-12-10 15:07 -03; hoje é 2026-12-11), com `ACP_SDK_VERSION` e o `marked` de `packages/tui`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Chegam pelo Dependabot (cooldown de 7 dias), fora deste goal; nenhum `package.json` nem lockfile mudou. |
| L8-07 (médio), l.433 | (c) decidido | `README.md:14` do pacote dizia que não há subagentes nem plan mode. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (sem teste: texto de documentação; conferido contra `src/extensions/subagent/README.md` e `src/extensions/plan-mode/README.md`). O parágrafo agora diz que a ferramenta `subagent` roda agentes nomeados em processo próprio e que `/plan` liga um modo de plano somente leitura em que o agente propõe um plano e você o aprova antes de rodar, com um link para o README de cada extensão. |
| L8-09 (baixo), l.434 | (c) decidido | `package.json:107` e o CI não testam Node 26. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Acrescentar o Node 26 à matriz muda o custo do CI e não corrige defeito; fica fora deste goal. |
| L2-05 (metade stderr, `find.ts`), l.435 | (c) decidido | `find.ts` acumulava `stderr +=` sem teto. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/core/tools/search/stderr/stderr-tail.test.ts` > `find reports the tail of a huge stderr, not its head`; vermelho igual ao do grep); mesma cauda de 64 KiB. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| L12-01 (parte), l.436 | d | `fs/mime.ts:126-143` só detecta jpeg, png, gif, webp e bmp; `decode-limit.ts:35-37` devolve `null` para o resto, e o TIFF nunca chega ao decodificador pelo `read`. Outro chamador com `image/tiff` declarado não foi achado. |
| L1-02 (NOTES) | d | `bash-rules.ts:75` e `guard/bash/rules.ts:2`: o guard nativo julga `bash -c` com prioridade sobre allow e bypass; a razão da nota vale. |
| L1-06 (NOTES) | d | `sandbox/config.ts:649-668`: consistente com a nota (modo mask sem TLS falha fechado); o modo mask em si não foi reexecutado. |
| L5-03 (NOTES) | d | `routing/capabilities.ts:117-119`: o filho herda `parentAllowed` e nunca passa dele. |
| L5-05 (NOTES) | d | `core/modes/fork.ts:51-54`: o fork usa `getActiveTools()` do filho já contido. |
| L9-01 (NOTES) | d | `loading/discovery.ts:26-29`: `path.resolve(dir, extPath)` sai do pacote, mas instalar extensão já é executar o código dela. |
| L12-03 (NOTES) | d | `rpc-control.ts:94-96`: `__proto__` só muda o protótipo do objeto de args; o par RPC já controla o agente. |
| L12-10 (NOTES) | d | `tree-cleanup.ts:53,58`: só remove diretórios do próprio PID e pula symlink; o sticky bit do /tmp vale. |
| L14-05 (NOTES) | d | `lsp/client.ts:222-225`: o cabeçalho vem de binário LSP configurado e confiável. |
| L14-07 (NOTES) | d | `commit/index.ts:58,79`: `AA`/`DD` não são pegos, mas `git commit --only` recusa o arquivo não mesclado e o código desfaz o intent-to-add. |
| L8-06 (NOTES) | b, corrigido | `package.json:29` lista `containerization.md`, que não existe na raiz do pacote (só em `docs/containerization.md`, já coberto por `"docs"`). Alvo: npm `files`. Corrigido na passada 6: a linha saiu de `package.json` (`files` segue com `dist`, `docs`, `examples`, `schemas`, `resources`, `CHANGELOG.md`; nenhuma versão nem dependência mudou; `package.json` continua JSON válido). Sem teste: o arquivo não existe na raiz, então o pacote não muda. |
| L3-03 (metade datasync) (NOTES) | d | `entry-file-writer.ts:88` `appendFileSync` sem fsync por append; troca durabilidade por custo, sem alvo estável, e o número é do dono. |
| L6-01 (NOTES, l.448) | (c) decidido | remete a L6-01 acima: Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (mesmo teste; Q1). |
| L12-06 (metade -32600, NOTES, l.454) | b, corrigido | `acp-mode.ts` `handleLine`: mensagem sem `method`, sem `result` nem `error` e sem pedido pendente com o id responde `-32600` (JSON-RPC 2.0 §5.1), com o id se for texto ou número e `null` senão; resposta (`result`/`error`) a pedido que o agente nunca fez segue descartada sem resposta. Teste: `test/modes/acp/acp-mode-input.test.ts` (`answers a message with no method, result or error…`: vermelho `expected [] to deeply equal [7, null, null]`; `still drops a response to a request it never sent…` já passava). |
| L15-02b (NOTES, l.455) | a | `claude-hooks/claude-tools.ts:134-138` mapeia `edit_lines` para `Edit` (o gate usa esse nome via `claudePreCall`, `gate.ts:302`) e `hashline-edit/index.ts:20,78` chama `assertSafeLocalFilePath(..., "write")`; regras `Edit(path)` casam. |
| L11-02 (alto), l.465 | b, corrigido | `notices/causes.ts` `classifyCause`: `code` e `message` passam por `sanitizeDisplayLine`/`sanitizeDisplayLines` no fim. O defeito real era mais fundo que a linha `code`: o texto cru da mensagem já era sanitizado (`assistant-message.ts:253`), mas `type` e `message` saem de `JSON.parse` depois disso, e `\u001b` no JSON vira ESC. Cobre `errorBlock`, `warningText` e o caminho de retry esgotado. Texto legítimo não muda. Teste: `test/modes/interactive/notices/runtime.test.ts` > `the error code and message decoded from the provider JSON carry no terminal sequences` (vermelho: `429 rate\x1B]52;c;QUJD\x07_limit`). |
| L11-03 (alto), l.466 | b, corrigido | `lifecycle.ts` `updatePendingMessagesDisplay`: `sanitizeDisplayLines` em `Steering:` e `Follow-up:`. Só muda texto com sequência ou controle; uma tabulação no texto enfileirado passa a ocupar um espaço (a variante `sanitizeDisplayLines` que a linha nomeia troca controles por espaço). Teste: `status-and-autocomplete.test.ts` > `queued steering and follow-up text is drawn without terminal sequences` (vermelho: `Steering: fix]52;c;QUJD it[2J now`). |
| L11-06 (baixo), l.467 | b, corrigido | `commands.ts` `handleSessionCommand`: a linha `File:` passa por `sanitizeDisplayLine` (como a `Name:` ao lado); caminho legítimo sai igual (só controles viram espaço ou somem). Teste: `test/modes/interactive/mode-actions/commands-output.test.ts` > `/session shows the session file path without terminal escape sequences…` (vermelho: `]52;c;ZXZpbA==` na linha). |
| L16-01 (alto), l.468 (sanitizar) | b, corrigido | `status-line/rows.ts` `statusRows`: `sanitizarExibicao` (SGR fica) e remoção de `\r` antes de dividir em linhas, o que cobre as duas chamadas em `index.ts:389,398`; um `\r` solto deixaria o resto da linha sobrescrever o começo. Teste: `test/extensions/status-line/statusline-multiline.test.ts` > `statusRows: terminal sequences` (vermelho: `]52;c;…[2J[1;1H` na linha). O teto de linhas segue na linha seguinte (Q7). |
| L16-01 (alto), l.468 (teto de linhas) | (c) decidido | o widget de status desenhava todas as linhas que o script imprimisse. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido na passada 7 (`test/extensions/status-line/widget-row-cap.test.ts`), com o teto revisto de 5 para 10 na passada 8. `rows.ts` `capStatusRows` (teto `MAX_STATUS_ROWS = 10`): até 10 linhas passam como estão; acima disso, as 9 primeiras e, como décima linha, `... (widget truncated)` em cor `muted`, o marcador dos widgets de lista de texto (`extension-chrome.ts:27-28,217-218`). O corte vem depois de `dropTodoRows` e de `tidyRow`, antes de `layoutStatus`; um status absorvido (o `plan-mode`) segue fechando a última linha. Razão da revisão (A, 5, passou a B, 10): o renderizador calmo embutido no nível `detalhe` (`resources/statusline/calm-statusline.mjs`) desenha até 9 linhas (3 medidores, Cache, Tokens, Alterações, Sessão e até 2 linhas principais), então 5 cortariam a própria status line do produto. Testes da passada 8: `capStatusRows` com 10 linhas passa sem corte e com 11 vira 9 mais o marcador; a saída real do `detalhe` com todas as linhas do painel (contexto, as duas janelas de limite, Cache, Tokens, Alterações e nome de sessão: 8 linhas) passa sem corte; widgets de 10 linhas (inteiro) e de 12 (9 mais o marcador); vermelho com o teto em 5: `expected 5 to be 10`, `Cache` ausente no payload fino e 4 linhas no widget. Efeito visível: um HUD que imprima mais de 10 linhas perde as de baixo. Q7 decidida (B, 10). |
| L16-02 (alto), l.469 | b, corrigido | `sheet-dialogs/info.ts` `parseInfo`: `sanitizarTextoPlano` (o irmão `confirm.ts:4`) sobre a mensagem inteira antes de casar os formatos; vale para agentes, hooks, memória e contexto, e para o `Sheet` recriado com o tema. Só `\t` e `\n` ficam. Teste: `test/extensions/sheet-dialogs/info.test.ts` > `texto do projeto (agentes, hooks, memória) sai sem sequências de terminal` (vermelho: linha com `Ex\u001b]0;titulo\u0007plorer`). |
| L16-05 (médio), l.470 | b, corrigido | `extensions/footer/index.ts` e `components/input-area/footer.ts` `sanitizeStatusText`: `sanitizarExibicao` antes da troca de `\r\n\t` por espaço; SGR preservado, então o desenho legítimo não muda. Testes: `test/extensions/footer/index.test.ts` > `keeps the colors of a status and drops its other terminal sequences` e `test/modes/interactive/components/input-area/footer-width.test.ts` > `keeps the colors of an extension status and drops its other terminal sequences` (vermelho nos dois: OSC 52, `[2J` e `[1;1H` na linha). |
| L9-02 (alto), l.471 | b, corrigido | `isolation/tiers.ts` `dispatchTieredToolCall`: cada handler roda sob o mesmo prazo do caminho plano (`awaitToolCallHandlerWithTimeout`, o relógio pausa com diálogo de UI aberto; `emitToolCall` o passa por `options.watch`) e, ao estourar, falha fechado como `emitToolCall`: `host.emitError` e `{ block: true, reason: "…timed out after Nms; call denied" }`, ou segue sem o handler com `NYCODE_GUARD_FAIL_OPEN=1`. Handler externo que espera `next()` conta o tempo do interno; o primeiro a vencer nega a cadeia. O handler que lança continua rejeitando (contrato testado em `tiers-and-unregister.test.ts`). O promise preso não é cancelável: segue em segundo plano. Teste: `test/core/extensions/tiers-watchdog.test.ts` (4 casos; vermelho 3 de 4: estouro do timeout do teste, o handler nunca resolvia). |
| L9-03 (alto), l.472 | a | `isolation/worker-host.ts:401,405`: os handlers de `error` e `exit` chamam `rejectAllPending`. |
| L9-04 (médio), l.473 | b, corrigido | `runner.ts` `emitError`: cada listener roda em `try/catch` sobre uma cópia do conjunto; um que lança deixa de interromper os demais nem chega a quem reportou o erro (a falha do listener é descartada: reportá-la chamaria o mesmo listener de novo). Teste: `test/core/extensions/runner/runner-lifecycle.test.ts` > `keeps notifying the other error listeners when one of them throws` (vermelho: `listener failed` lançado por `emitError`). |
| L10-07 (médio), l.474 | b, corrigido | Duas partes. (1) `cwd` e `sessionFile` dos crashes: `collectBugReportDiagnostics(…, includeSession)` só os inclui com a transcrição (como `session.cwd`), e então redigidos; o chamador (`session-sharing/bug-report.ts`) passa `options.includeSession`. Teste: `test/core/bug-report/redact-secrets.test.ts` > `crash records in a bug report` (vermelho: `secret-project` no JSON do crash). (2) Segredo em URL no texto livre: já coberto, sem código: `message` e `stack` passam por `sanitizeErrorText` (`ai/src/utils/text/text.ts:105`, `maskUrlCredentials`: `access_token`, `sig`, `signature`, `credential`…), tanto na gravação (`recordCrash`) quanto na exportação; um teste de regressão fixa isso (`redacts secret query parameters in free text of the message and the stack`; já passava). Não coberto, por ser decisão: `https://<token>@host` com só usuário, que um texto livre não distingue de `ssh://git@host`. |
| L6-06 (médio), l.475 | b, corrigido | `mcp/resources.ts`: o spill de texto passa por `diskSafeText` (`saveOutput`, como `tools.ts:146`) e o `structuredContent` (listagens e leitura) por `redactJsonValue` com `neutralizeSystemReminderTags` (`redactJsonValue` agora é exportado de `tools.ts`). A cópia que scripts leem fica igual ao texto que o modelo lê; o texto do modelo não muda. O teste antigo afirmava o conteúdo cru (`contents[0].text` igual ao sujo): contrato antigo (cru) substituído pelo novo (neutralizado), no mesmo teste. Testes: `test/extensions/mcp/mcp-extension/post-tool-batch-and-mcp-hardening.test.ts` (o caso existente e `saves an oversized resource without escapes or credential shapes`; vermelho: ESC e `Bearer` no arquivo salvo). |
| L12-06 (loadSession), l.476 | d | `acp-mode.ts:117-119`: o descarte antes da abertura é deliberado (comentário `:116`, um escritor por arquivo de sessão); reordenar arrisca dois escritores e não há alvo estável. |
| L12-07 (médio), l.477 | (c) decidido | `structured-output.ts:86-88` `isObjectRootSchema` tratava todo schema raiz sem `type` como objeto e o entregava como `parameters` da ferramenta `structured_output`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/modes/structured-output-untyped-root.test.ts`, 6 casos; vermelho: `enum`, `const`, `anyOf` e `oneOf` raiz chegavam como a própria raiz, `expected { enum: [...] } to match object { type: 'object', … }`). Agora uma raiz sem `type` só é objeto se tiver uma destas palavras: `properties`, `required`, `additionalProperties`, `patternProperties`, `propertyNames`, `unevaluatedProperties`, `minProperties`, `maxProperties`, `dependentRequired`, `dependentSchemas`; as demais viram `{ type: "object", properties: { value: <schema> }, required: ["value"], additionalProperties: false }`, o embrulho que array, string e número já tinham, e a validação e a captura desembrulham `value`. O que o modelo vê muda só para raízes sem `type` e sem essas palavras: `enum`, `const`, `anyOf`, `oneOf`, `allOf`, `$ref`, `not`, `if`, `{}` e semelhantes (o `{}` aceita qualquer valor, não só objeto). Raiz com `type: "object"` ou lista que o contém, e raiz sem `type` mas com alguma dessas palavras, ficam como estavam. Q3 decidida (sim). |
| L12-08 (médio), l.478 | (c) decidido | `print-mode.ts:363-370` escrevia o JSON de sucesso antes do código 3 ou 6 do goal (`:384-391`). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/extensions/goal/goal-print-exit-code.test.ts` > `marks the --output-format json result as an error when the goal ends with exit code 3 or 6`; vermelho: o resultado tinha `subtype: "success"` e `is_error: false` com saída 3). O código do goal (`goalResultFromMessages` e `goalExitCode`) é calculado antes de escrever o resultado, então `subtype` e `is_error` saem de `exitCode`: com 3 ou 6, `is_error: true` e `subtype: "error"` (o subtipo genérico dos outros códigos não zero; `error_max_budget_usd` é de dólar e nenhum código o emite). Um código 1 ou 2 continua sem ser trocado por 3 ou 6, e a linha `goal_result` do `--mode json` sai igual, no fim. `docs/cli.md` (seção "Goal in print mode") descreve o resultado. Q4 decidida (sim). |
| L12-09 (médio), l.479 | b, corrigido | `rpc-client.ts` `waitForIdle`: se `exitError` já existe rejeita na hora; senão ouve `exit` e `error` do filho (depois dos tratadores do construtor, que já gravaram `exitError`) e rejeita com ele; remove os ouvintes ao terminar. Teste: `test/modes/rpc/rpc-client/process-exit.test.ts` (`waitForIdle rejects with the exit error as soon as the child exits`, `…when the child has already exited`; vermelho 2/2: estouro do teste de 30 s com `waitForIdle(120_000)` pendente). O `collectEvents`/`promptAndWait` têm o mesmo desenho (ouvem só `agent_settled` e o timer) e ficam abertos: não eram o alvo da linha. |
| L14-10 (médio), l.480 | b, corrigido | `cross-session/index.ts` `ensureStarted`: `starting` guarda a partida em andamento (`startServer`), chamadas sobrepostas esperam a mesma promessa e o campo é limpo em `finally` (falha incluída). Só o chamador cria `CrossSessionServer`, então o `start()` do `server.ts` não mudou. Teste: `test/extensions/cross-session/hardening.test.ts` > `starts one server when two tool calls overlap before the first start finishes` (vermelho: `start` chamado 2 vezes). |
| L16-08 (médio), l.481 | b, corrigido | `dev-commands/keybindings.ts` `editKeybindings`: `mkdirSync(dirname, { recursive: true })` (como `command-palette/keybindings.ts:162`), `.bak` e `writeFileAtomicSync` (`fs/atomic-write.ts`) dentro de `try/catch` que notifica `keybindings.json não gravado: <motivo>` e não recarrega. Testes: `test/extensions/dev-commands/keybindings.test.ts` (`pasta de configuração ausente…`, `falha de gravação…`; vermelho 2/2: `ENOENT` e `ENOTDIR` lançados). |
| L16-09 (médio), l.482 | b, corrigido | `test/suite/harness.ts` `createTempDir` usa `mkdtempSync(join(tmpdir(), "nycode-suite-"))` (nome imprevisível, modo 0700) e `cleanup()` remove o diretório num `finally`, mesmo se `session.dispose()` ou `unregister()` lançarem (CWE-377). Teste novo: `test/suite/harness-temp-dir.test.ts` (2 casos; vermelho 2/2: modo `509` (0775) em vez de `448` (0700) e `expected true to be false` com o diretório que sobrava depois de um `dispose` que lança; verde, mais `prefix-guard.test.ts` 9/9). |
| env do Claude, l.483 (`CLAUDE_CODE_OAUTH_*`, `CLAUDE_AX_*`) | d | `env-settings/index.ts:152-173`: nenhum consumidor em `src` (só em `bench/`); fora da lista não muda comportamento. |
| env do Claude, l.483 (seletores OTEL) | (c) decidido | `otel-config.ts:133-145,177` consome `OTEL_{TRACES,METRICS,LOGS}_EXPORTER` e `OTEL_SDK_DISABLED`, que o prefixo `OTEL_EXPORTER_` não cobre. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/extensions/env-settings/env-settings.test.ts` > `drops code-loading, routing, proxy, TLS, and provider credential keys from project env`; vermelho: `sanitizeProjectEnv` devolvia `OTEL_TRACES_EXPORTER` e as outras três (também em minúsculas), mais um caso fora da lista, `OTEL_SERVICE_NAME`, que segue permitido). `REPO_HOSTILE_ENV_KEYS` em `extensions/env-settings/index.ts` ganhou os quatro nomes; a comparação já era sem distinção de caixa. Q8 decidida (sim). |
| Progresso 35 a 38 (gate, plan-reviewer, git-delivery, memória) | a | o gate, a entrega e as capturas do PR antigo ficaram sem sentido com o merge do #582 (`e8433dfdb`, que integrou o PR; `git log` de `main`). |
| Surpresas, l.68-69 (ADRs 0042 a 0045 disputados) | a | `docs/ADR.md`: 0042 e 0043 (#556), 0044, 0045, 0046 (MCP-01), 0047, 0048 (#560 renumerado) e 0049 coexistem depois do #582. |
| D14/D15 (l.110, 115): ADR do MCP-01 e três dependências depois do cooldown | a | ADR-0046 em `docs/ADR.md:819`; as dependências são as linhas L8-04 acima. |
| Riscos residuais, tarefa 34 (R1a), aprovação cobre só o `.mcp.json` da pasta aprovada; `.claude/rules`, `.claude/output-styles`, `.claude/CLAUDE.md`, `CLAUDE.local.md`, `.nycode/agents` fora do digest | (c) decidido | item do dono (doc l.202, 272-275). Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/core/trust/trust-store-integrity.test.ts` > `invalidates a saved trust when %s is added or changed`, 5 casos; vermelho 5/5: `expected true to be null`, a aprovação salva sobrevivia ao arquivo novo). `core/trust/trust-manager.ts` `computeProjectTrustDigest`: `CLAUDE_TRUST_RESOURCES` ganhou `rules`, `output-styles` e `CLAUDE.md`; `CLAUDE.local.md` da raiz entra à parte; `.nycode/agents` entra por uma lista só do digest (`DIGEST_ONLY_PROJECT_CONFIG_RESOURCES`), para não fazer `hasTrustRequiringProjectResources` pedir confiança a um repositório que só tem esse diretório. Efeito: projetos que já têm algum desses arquivos são perguntados uma vez depois da atualização (entrada `### Changed` no CHANGELOG). Q10 decidida (sim). A extensão está registrada com data em `docs/ADR.md`, sob a ADR-0046 (linha de 2026-12-11), passada 7. |
| Riscos residuais, tarefa 34: digest por tamanho e mtime acima de 1 MiB (`tar`/`rsync -a` preservam mtime) | d | limite aceito em D26. |
| Riscos residuais, tarefa 34: `readConfigFile` do MCP lê `.mcp.json` sem teto (anterior à mudança) | (c) decidido | Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`test/extensions/mcp/config/config-size-cap.test.ts`; vermelho: nenhum erro para um `.mcp.json` de 65 MiB, o arquivo era lido). `mcp/config.ts` `readConfigFile` faz `statSync` e `assertWholeFileFits` (64 MiB) dentro do `try` que já reporta erro de leitura: o arquivo grande vira `<caminho>: file is <N> bytes, over the 64 MiB limit …` em `errors` e os outros arquivos carregam. valor decidido pelo orquestrador em 2026-12-11 (reversível; o dono pode vetar). |
| Riscos residuais, tarefas 25 e 34 (R1b): sobrescrever export existente mantém o modo | d | o 0600 vale para arquivo novo; sem alvo estável. |
| Riscos residuais, tarefa 25: índice do `session_search` nasce 0644 por um instante | d | janela com arquivo vazio; journal/wal/shm copiam o modo (D26). |
| Riscos residuais, tarefa 17: teste do teto do `pdftotext` depende da ordem do cache `popplerAvailable` | d | hoje todos os testes anteriores desligam o poppler (D26). |
| Riscos residuais, tarefa 26: LSP não anuncia `documentChanges` | d | servidor que só manda `changes` segue aplicado por `changes`. |
| Riscos residuais, tarefa 24: barreira de `exclusive` parcial | d | igual ao modo sequencial. |
| Riscos residuais, tarefa 28: reset acima de ~24,8 dias dispara cedo no teto e não rearma | d | limite do `setTimeout` do Node, registrado no MEMORY. |
| Riscos residuais, tarefa 31: sonda do JPEG codifica a imagem inteira em base64; sem teste negativo para entrada grande não JPEG | d | sem alvo estável. |
| Riscos residuais, tarefa 12: scripts JS do export HTML fora da medida de cobertura | d | sem alvo estável; os scripts são estáticos. |
| Riscos residuais, tarefas 17 e 18: resíduos do D22; propriedade da 18 passa com e sem a correção | d | o vermelho é o caso de tempo, registrado em D22. |
| Riscos residuais, tarefa 7: senha de URL com o placeholder de um segredo conhecido ainda é remascarada | d | falha fechada. |
| Riscos residuais, tarefa 9: `$(npm test)` deixou de contar como checagem | d | falha fechada: o gate pede a checagem de novo. |
| Riscos residuais, tarefa 13: HTML malformado com tag de chrome sem fechar deixa chrome no texto | d | igualar o regex traria de volta o caso quadrático; sem impacto de segurança. |
| Riscos residuais, tarefa 8: pontos de chamada em background sem teste próprio | d | o vermelho está em `run-limits`; sem alvo estável para teste novo. |
| Riscos residuais, tarefa 16: `daemon.ts:129-140` não captura `SessionLockError` | d | o erro sobe a `main.ts:638` como a falha "locked". |
| Riscos residuais, tarefa 11: volume com caixa sensível em darwin e win32 também pede ou nega nomes que só diferem na caixa | d | falha fechada. |
| Log de decisões, l.224: flake de teste de carga alta relatado ao dono | d | fora do escopo, sem defeito alcançável. |
| achado da revisão de 2026-12-11: camada `dap` importava `lsp` | (b) corrigido | `src/extensions/dap/client.ts:6` importava `../lsp/process.ts` e `dap` não declara `lsp` (`layer_boundaries.py`: 1 violação, o `ci-static` falhava). `git mv src/extensions/lsp/process.ts src/process/terminate-child.ts` (`isAlive` e `terminateChild`, só o import de `./shell.ts` mudou); importadores atualizados (`lsp/client.ts:27`, `dap/client.ts:6`, `test/process/windows-spawn-platform.test.ts:14`, `test/extensions/lsp/shutdown.test.ts:4`), sem reexport; o comentário de `command-runner.ts:14` cita o caminho novo e a escalada própria dele não mudou (o timer sai em `close` e não há morte da árvore no Windows). Antes e depois: `shutdown.test.ts` 2/2, `windows-spawn-platform.test.ts` 5/5, `dap.test.ts` 10/10; `layer_boundaries.py`: 0 violações; `src/process/` com 6 arquivos. Mudança de movimento: sem teste novo. |
| achado da revisão de 2026-12-11: JSDoc fora do lugar em `args.ts` | (b) corrigido | `src/cli/args/args.ts`: o JSDoc "Built-in extension flags declared as boolean..." voltou para cima de `BUILTIN_BOOLEAN_EXTENSION_FLAGS` (antes ficava acima do bloco de `VALUE_OPTIONS`). Só texto, sem teste. |
| achado da revisão de 2026-12-11: OSC 8 na linha de status | (b) corrigido | O comportamento fica: `statusRows` (`status-line/rows.ts:14-17`) usa `sanitizarExibicao`, que só mantém SGR, então links OSC 8 de um comando de status são descartados (endurecimento para saída não confiável). Corrigidos os comentários que diziam que os links ficavam (`resources/statusline/statusline.mjs:18`, `claude-hud-statusline.mjs:19`) e a entrada do CHANGELOG. Só texto, sem teste novo (`node --test test/resources/statusline/*.test.mjs` 64/64 depois). |
| achado da revisão de 2026-12-11: encerramento do cross-session durante a partida | (b) corrigido | `cross-session/index.ts`: o handler de `session_shutdown` voltava com `server` indefinido enquanto `starting` estava pendente, e o servidor criado depois ficava de pé (listener e socket). Agora espera `await starting?.catch(() => undefined)` e fecha como antes. Teste: `test/extensions/cross-session/hardening.test.ts` > `closes the server a pending start creates when session_shutdown lands first` (vermelho: `listActiveAgents` devolvia o `sess-shutdown-race`; verde 8/8). |
| achado da revisão de 2026-12-11: `$ref` raiz no `--json-schema` embrulhado | (b) corrigido | `structured-output.ts` `buildValidationTool`: `$defs` e `definitions` do schema embrulhado vão para a raiz do envelope, então `#/$defs/X` e `#/definitions/X` resolvem. Limite conhecido, com comentário `shortcut:`: `$ref` para `#` ou outro ponteiro relativo à raiz dentro do schema embrulhado segue sem resolver. Teste: `test/modes/structured-output-untyped-root.test.ts` > `resolves a root-relative $ref into $defs/definitions of a wrapped root` (vermelho 2/2: `unresolved reference #/$defs/Color`; verde 8/8). |
| achado da revisão de 2026-12-11: polling de tarefa MCP parava no primeiro erro | (b) corrigido | `mcp/features/tasks.ts` `schedulePoll`: o erro de poll deixava a tarefa em `working` para sempre. Agora conta falhas consecutivas por tarefa (`pollFailures`), refaz o poll no mesmo intervalo, zera a conta num poll bem-sucedido e na terceira falha seguida chama `failPolling` (tarefa `failed`, `statusMessage` `polling failed: <erro>`, persistência, `onStatusChange` e `finishRunRecord(…, "failed")`, o caminho de um `failed` do servidor); a conta sai em `forgetTask` e `dispose`. Testes: `test/extensions/mcp/runtime/features-hardening.test.ts` > `task polling` (3 casos novos; vermelho 3/3: `called 2 times, but got 1`, `6 … 1`, `3 … 1`; verde 8/8). O teste antigo `stops polling a task whose poll fails with a transport error` foi substituído por eles. |
| achado da revisão de 2026-12-11: diretório antigo `nycode-scratch` | (b) corrigido | Só texto: o CHANGELOG ganhou que o diretório compartilhado `nycode-scratch` sob o diretório temporário não é mais usado e pode ser removido à mão. Nenhum código apaga um diretório compartilhado que outro usuário pode ter criado. Sem teste. |

Contagem: (a) 10, (b) 52 (todos corrigidos, nenhum aberto; sete delas da revisão de 2026-12-11), (c) 0 sem decisão, (c) decidido sim 19 (as 10 anteriores e, na passada 8, L9-05 teto, L2-05 grep, L2-05 find, L2-04, L6-04, L6-05, L10-08, o `.mcp.json` sem teto e `forceHotReloadPrompt`), (c) decidido não 7 (L8-09, L8-01, L8-03, L8-04 duas linhas, L11-04 e L14-03), (d) 33, (e) 1; total 10 + 52 + 0 + 19 + 7 + 33 + 1 = 122 linhas. O teto de linhas do widget (L16-01) segue contado entre os decididos sim, agora com 10 linhas (Q7 revista). Das 8 linhas (b) abertas depois da passada 5, quatro foram corrigidas (L14-09, L16-09, L8-08, L8-06) e quatro, de dependência, viraram (c) decidido não.

### Aberto (próximo lote)

Nenhuma linha de classe (b) nem de classe (c) sem decisão segue aberta depois da passada 9: os prazos de conexão (60 s) e de ociosidade (15 min) do egress-proxy, último pedaço de L1-05, foram fechados com os padrões documentados do Squid. As quatro linhas de higiene (L14-09, L16-09, L8-08, L8-06) foram corrigidas e as de dependência (L8-01, L8-03, L8-04) viraram (c) decidido não.

### Perguntas ao dono (classe c)

Cada uma responde com sim, não ou a letra da opção; a recomendação vem primeiro.

- Q1 (L6-01): tirar `web.search.endpoint` e `web.search.apiKeyEnv` do escopo de projeto? A) sim, só global e gerenciado (recomendada: um repositório não deve escolher para que host vai uma variável de ambiente); B) só com o projeto aprovado; C) manter. **Decidida em 2026-12-11 (orquestrador, delegação do dono): A, corrigido na passada 7.**
- Q2 (valores de projeto, **decidida em 2026-12-11 pelo orquestrador, delegação do dono: sim aos propostos e opção A (64 MiB); o prazo do llama (600 s) é do orquestrador; todas as linhas corrigidas na passada 8, inclusive os prazos do egress-proxy, fechados na passada 9 com 60 s de conexão e 15 min de ociosidade, os padrões `connect_timeout` e `read_timeout` do Squid**): aceitar estes números? Prazo e teto do download de plugin 60 s e 64 MiB (L4-03); cauda de stderr de 64 KiB (L2-05 grep e find); prazo de 30 s do callback OAuth (L6-05); prazo de carga de modelo no llama (L6-04); prazos de ociosidade do egress-proxy (L1-05); teto de leitura de `read`/`edit` (L2-04) e de `.json`/`.mcp.json` (L10-08, residual): A) 64 MiB; B) 256 MiB; teto de stdout/stderr do `command-runner` (L9-05); e o teto de 10 s de `Retry-After` que escolhi em L4-07. Recomendação: sim aos propostos e A.
- Q3 (L12-07): embrulhar schema raiz sem `type` (muda a forma da ferramenta que o modelo vê, só para esses schemas)? Recomendação: sim. **Decidida em 2026-12-11 (orquestrador, delegação do dono): sim, corrigido na passada 7.**
- Q4 (L12-08): com `--output-format json`, o resultado passa a sair com `is_error: true` quando o goal termina com código 3 ou 6? Recomendação: sim. **Decidida em 2026-12-11 (orquestrador, delegação do dono): sim, corrigido na passada 7.**
- Q5 (UI, regra de 2026-11-17): autorizar L11-04 (cauda rolante da saída do `!`), L14-03 (aviso de truncamento) e L14-04 (args, env e cwd no prompt do LSP)? Recomendação: sim aos três, um PR de UI. **Decidida em 2026-12-11 (orquestrador, delegação do dono): L14-04 sim, corrigido na passada 7; L11-04 e L14-03 não.**
- Q6 (L10-04): adicionar CSP ao HTML exportado, com nonce para o script inline? Recomendação: sim. **Decidida em 2026-12-11 (orquestrador, delegação do dono): sim, corrigido na passada 7.**
- Q7 (L16-01): teto de linhas do widget de status: A) 5; B) 10; C) sem teto. Recomendação: A. **Decidida em 2026-12-11 (orquestrador, delegação do dono): A (5 linhas) na passada 7, revista para B (10 linhas) na passada 8: o `detalhe` do renderizador calmo desenha até 9 linhas.**
- Q8 (seletores OTEL): adicionar `OTEL_{TRACES,METRICS,LOGS}_EXPORTER` e `OTEL_SDK_DISABLED` à lista de env que o repositório não pode definir? Recomendação: sim. **Decidida em 2026-12-11 (orquestrador, delegação do dono): sim, corrigido na passada 6.**
- Q9 (L8-07, L8-09): atualizar o README do pacote (hoje nega subagentes e plan mode) e testar Node 26 no CI? Recomendação: sim aos dois. **Decidida em 2026-12-11 (orquestrador, delegação do dono): README sim, corrigido na passada 6; Node 26 no CI não.**
- Q10 (R1a): incluir `.claude/rules`, `.claude/output-styles`, `.claude/CLAUDE.md`, `CLAUDE.local.md` e `.nycode/agents` no digest de aprovação? Recomendação: sim. **Decidida em 2026-12-11 (orquestrador, delegação do dono): sim, corrigido na passada 6.**
- Q11 (L8-01): subir highlight.js 10 para 11 mesmo mudando cores da TUI? Recomendação: sim, num PR só disso, com captura antes e depois. **Decidida em 2026-12-11 (orquestrador, delegação do dono): não; é major e muda as cores da TUI, fica em 10.7.3 neste goal.**
- Q12 (`forceHotReloadPrompt`, achado da passada 6; só do Nycode): A) pedir confirmação em todo `/reload` quando o gerenciado liga a chave, com um texto de prompt sem caminho de extensão; B) remover a chave (schema, leitor, `confirmHotReload` e `docs/settings.md`); C) manter como está (sem efeito, documentado). Recomendação: B, porque a chave não tem como saber o que é "extensão modificada" e o `/reload` recarrega tudo. **Decidida em 2026-12-11 (orquestrador, delegação do dono): B, corrigido na passada 8.**

## Cobertura 2026-12-12

O diálogo de permissão do Antigravity (`antigravity-acp/runtime/bindings.ts`) passava o título e os rótulos do agente
sem filtro; corrigido, com teste, na passada de cobertura do tui: ver F2 em
[soteiros-tui-2026-12-09.md](soteiros-tui-2026-12-09.md#cobertura-2026-12-12).

## Fechamento 2026-12-12 (soteiros 2)

| Item (linha do doc) | O que mudou | Teste (vermelho e depois verde) | Fonte do alvo |
|---|---|---|---|
| L11-04 (l.420) | `BashExecutionComponent` guarda só uma cauda limitada da saída do `!` (últimas `DEFAULT_MAX_LINES + 1` linhas e `2 × DEFAULT_MAX_BYTES` caracteres, uma linha única gigante cortada pela cabeça) e uma marca de que a cabeça foi descartada, que mantém o aviso "Output truncated"; `getOutput()` devolve a cauda retida. O executor já guarda a saída inteira em arquivo (`fullOutputPath`). | `bash-execution-width.test.ts`, grupo "bounded output": 200.000 linhas e uma linha de 5 MB; vermelho com a fonte de HEAD (`expected 200001 to be less than or equal to 2001`, `expected 5000000 to be less than or equal to 200000`), verde com a correção. O teste de `getOutput()` desse arquivo (saída curta) segue igual: o contrato só muda acima dos limites. | triagem soteiros 2 (L11-04); só são exibidas as últimas linhas, então a cauda não muda o que o usuário vê |
| L14-03 (l.421) | O diálogo de entrega do cross-session termina com `… (N more characters)` quando o texto passa de 400 caracteres (o servidor entrega até 1 MiB; CWE-451, mesma classe de L14-04). | `cross-session/confirm-preview.test.ts`: mensagem de 1.000 caracteres mostra `… (600 more characters)`; vermelho com a fonte de HEAD (`expected … to contain '… (600 more characters)'`), verde com a correção; 400 caracteres não ganha aviso. | triagem soteiros 2 (L14-03); `terminal-design.md` (texto de truncamento com a contagem) |

## Fechamento 2026-12-12 (soteiros 2, dependência)

| Item | O que mudou | Teste (vermelho, depois verde) | Fonte do alvo |
| --- | --- | --- | --- |
| L8-01 / Q11 (l.429, l.541, l.634): highlight.js 10.7.3 sem suporte | Q11 passou a "sim" (delegação do dono, 2026-12-12): `highlight.js` 11.12.0 (última 11.x GA, `npm view highlight.js dist-tags`). Imports `highlight.js/lib/core` e `lib/languages/*` sem `.js` (o `exports` do 11 não os expõe com `.js`), carga tardia por `import("highlight.js")`, `highlight-js.d.ts` reduzido a `lib/core` (o 11 já traz os tipos do resto). Mapeamento de cores mantido: `variable language_` (`this`) volta a `built_in`, `title class_` a `class>title`, `literal > keyword` (JSON `true`/`null`) a `literal`. Lockfile da raiz e `install-lock` regerados; só o `highlight.js` mudou. | `test/syntax-highlight/token-colors.test.ts` e `test/extensions/code-blocks/syntax-colors.test.ts` (fixas no 10.7.3: verdes; no 11 sem o mapeamento: 8 vermelhos; com ele e as expectativas novas: verdes); `syntax.test.ts` (catálogo de classes sem sub-escopos `_`, `graphql` ganhou gramática) | `SECURITY.md` do highlight.js (só 11.x recebe correção); `VERSION_11_UPGRADE.md` |

Mudanças de cor que vêm do 11 e não têm mapeamento de volta (novas expectativas nos testes acima): nomes de interface, `extends X`, parâmetros e chamadas (`run`, `go`) passam a ser tokenizados em TS; `class A(B)`: base `B` vira tipo/função; o espaço entre `class`/`def` e o nome deixa de ter cor de tipo/função (o invólucro `class`/`function` sumiu); `Promise` deixa de ser `built_in`; bash `$(date)` vira `built_in`; JSON ganha `punctuation` (cor de pontuação no tema da TUI). O HTML exportado usa o `vendor/highlight.min.js`, que já era 11.9.0 e não depende do pacote npm.
