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
