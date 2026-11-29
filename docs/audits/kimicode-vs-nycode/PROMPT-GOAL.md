## GOAL — Auditoria Kimi Code vs nycode: Fases 1-4 e entrega

Repo `marcioazam/nycode`, worktree `~/source/nycode-audit-kimicode`, branch `docs/kimicode-vs-nycode-audit` (PR #461 aberta, docs-only, HEAD `216bc1a8b`). Leia `docs/audits/kimicode-vs-nycode/README.md` e `STATUS.md` antes de agir. Alvo já clonado e vetado: `~/source/kimi-code-ref` (tag `@moonshot-ai/kimi-code@2.8.1`, SHA `62402f1`, índice codegraph pronto). Histórico: `~/source/kimi-cli-ref` (`1.52.0`, arquivado, só leitura). Não instale, não rode teste, build ou script do alvo.

### Passo 1 — Inventário 100%

Todo arquivo de código do `git ls-files` do clone (5.638: `.ts/.tsx/.vue/.mjs/.js`) por pacote, em lanes paralelas (swarm-orchestration), com: papel em uma linha | dono no nycode (`arquivo`) ou "sem equivalente" | status (lido / parcial com motivo / fora de escopo com motivo). Exclua só gerados, vendor, lockfiles, assets e snapshots, com glob e motivo. Incluídos + excluídos = 6.505. Núcleo do agente (`agent-core-v2`, `core`, `kap-server`, `acp-server`, `apps/kimi-code`, `node-sdk`, `oauth`) fica 100% "lido"; `apps/desktop`, `apps/vis`, `apps/vscode` e `packages/app-*` só com papel e mapeamento. Saída: `inventario.md` + `inventario/<grupo>.md` e `arquitetura.md` (camadas lado a lado e o delta kimi-cli → kimi-code).

### Passo 2 — Matriz e comparações

`matriz.md` por linha: Área | Kimi Code (arquivo:linha) | nycode (arquivo:linha) | diferença concreta | quem faz melhor e por quê | tokens | assertividade | latência | manutenção | veredito. Áreas mínimas, cada uma confirmada ou registrada ausente: loop e sessão, modelo de mensagens, tools (edit, write, read, grep/glob, shell, web, todo), subagentes/swarm, plan mode, aprovações/yolo e permissões, checkpoints e time travel, compactação, cache de prompt, prompts de sistema, adaptações dos modelos Kimi (K2+), multi-provedor, MCP, skills/commands, hooks/extensões, ACP e IDE, wire/KAP/SDK, desktop vs TUI, retomada de sessão, telemetria, config e login. Em `comparacoes/<area>.md`, trace ponta a ponta dos dois lados com `arquivo:linha`. Use `codegraph explore` antes de `rg`; confira cada linha citada. Cruze com `docs/audits/{opencode,ohmypi,codex}-vs-nycode/` para não duplicar achado.

### Passo 3 — Achados e plano

`achados/NN-<tema>.md`: o que o Kimi Code faz (trecho, arquivo:linha), como o nycode faz (arquivo:linha), diferença, classe (A = custo zero; B = gasta tokens ou mexe em prompt/schema/loop, exige eval; C = pior, coberto, irrelevante ou só Kimi; na dúvida B), benefício, custo, riscos, licença (MIT: atribuição ao portar), spec de execução (arquivos, contrato, passos, testes, eval baseline vs candidato em `packages/evals` ou bench), aceite, rollback, prioridade, tamanho. Depois `plano-execucao.md` (ondas, dependências, PRs, gates), `backlog.md` (A primeiro, B por benefício/custo), `rejeitados.md` (cada C com motivo), `fontes.md` (buscas, URLs, método o200k_base, lacunas). Pesquise na web: Perplexity + 1 provedor independente (docs oficiais, changelog das últimas 20 releases, especificidades dos modelos Kimi, benchmarks publicados); todo fato conferido no clone.

### Passo 4 — Entrega

Commits por unidade (`docs: ...`), paths explícitos, nunca `git add -A`; `.husky/_/` é gerado. Atualize `STATUS.md` com fase → evidência → pendências honestas. Push da branch e PR docs-only contra `main`, título/corpo de Epic. Não faça merge.

### Limites

`git diff --stat` fora de `docs/audits/kimicode-vs-nycode/` vazio. Nunca altere código, teste, config ou prompt do nycode; nunca rode bench; nunca afirme paridade sem `arquivo:linha`. Markdown passa no `markdownlint` do `scripts/ci/run-static.sh`.
