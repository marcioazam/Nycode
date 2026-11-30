## GOAL: Auditoria Kimi Code vs nycode, terminar a Fase 1 (leitura do núcleo)

Repo `marcioazam/nycode`, worktree `~/source/nycode-audit-kimicode`, branch `docs/kimicode-vs-nycode-audit` (PR #461, só documentação). Antes de agir, leia em `docs/audits/kimicode-vs-nycode/` os arquivos `STATUS.md` (estado, bloqueio, ferramentas), `inventario.md` e `arquitetura.md`. Alvo: `~/source/kimi-code-ref` (`@moonshot-ai/kimi-code@2.8.1`, `62402f1`, índice codegraph pronto). Não instale nada e não rode teste, build nem script do alvo.

### Estado de partida

Todos os 6.505 arquivos estão no inventário: 5.679 em 87 tabelas de grupo e 826 excluídos com glob e motivo. Cada linha já tem papel mecânico e dono por regra de diretório. O `acp-server` está lido (47 arquivos). Faltam 2.792 arquivos do núcleo com status `parcial`: `agent-core-v2`, `apps/kimi-code`, `kap-server`, `core`, `node-sdk` e `oauth`.

### Passo 1: preparar

`mkdir -p /tmp/kinv && cp ~/.local/share/kimi-audit/* /tmp/kinv/`. Depois `python3 /tmp/kinv/check.py | tail -1`, que deve imprimir `erros=2792`.

### Passo 2: lanes de leitura

Rode lanes paralelas `swarm-worker` pela skill swarm-orchestration, com no máximo 4 escritoras e um ou mais grupos `inventario/<grupo>.md` por lane. Cada lane recebe `/tmp/kinv/BRIEF.md` e a lista dos seus grupos. Ela lê cada arquivo inteiro, reescreve as linhas com papel lido, dono conferido (`codegraph explore -p /home/marcio/source/nycode` e depois `ls` na worktree) e status `lido`, acrescenta "Notas da lane" com `arquivo:linha` dos dois lados e devolve `check.py <grupos>` com `erros=0`. O modelo é o padrão: `/tmp/kinv/acp_roles.py` e `inventario/acp-server.md`. Se o Devin recusar por cota ("Windsurf version is out of date"), pare as lanes e registre o bloqueio no STATUS. Não leia o núcleo inteiro na sessão principal.

### Passo 3: grupos de outros pacotes

Para `pi-tui`, `minidb`, `klient`, `testkit`, `migration-legacy`, `session-import`, `tree-sitter-bash`, `product`, `scripts`, `tests` e `diversos`, decida grupo a grupo entre ler (`lido`) e deixar `parcial: <motivo>`, e registre a decisão.

### Passo 4: fechar

Rode `python3 /tmp/kinv/index.py` e `python3 /tmp/kinv/check.py` (deve dar `erros=0`). Atualize `arquitetura.md` com o que a leitura corrigir e o `STATUS.md` com cada fase, sua evidência e as pendências. Copie as ferramentas alteradas de volta para `~/.local/share/kimi-audit/`.

### Entrega

Commits por unidade (`docs: ...`) com paths explícitos; nunca `git add -A`. `.husky/_/` é gerado e não entra. Faça push da branch para atualizar a PR #461 e não faça merge. A Fase 2 (matriz das 24 áreas) é o goal seguinte.

### Limites

Nada fora de `docs/audits/kimicode-vs-nycode/` no diff. Nunca altere código, teste, config ou prompt do nycode. Nunca rode bench. Nunca afirme equivalência sem `arquivo:linha`. O Markdown tem que passar no `markdownlint` de `scripts/ci/markdownlint.jsonc`.
