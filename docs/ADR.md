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

## ADR-0005: protocolo RPC bidirecional v2 aditivo, fail-closed e pré-aquecimento (2026-11-29, aceita)

- Contexto: o protocolo RPC v1 do `nycode` trava `RpcClient` ao receber `extension_ui_request`, não oferece callbacks
  bidirecionais de permissão/hook (`can_use_tool`, `hook_callback`) nem controle remoto de MCP/checkpoint, e paga
  latência fria de spawn em cada invocação programática.
- Opções: (a) manter RPC unidirecional e duplicar lógica em wrappers externos; (b) estender o protocolo JSONL de forma
  aditiva com plano de controle bidirecional (`initialize`, `control_request`/`control_response`, `control_cancel_request`,
  `rewind_files`, `mcp_*`, `stop_task`, `get_context_usage`, `prompt_error`) e pool de processos pré-aquecidos (`WarmRpcClient`
  / `SpareRpcPool`).
- Decisão: (b). `can_use_tool` falha fechado (`deny`) quando não há handler registrado no cliente; `RpcClient` cancela
  diálogos UI não tratados para eliminar deadlocks; `builtInExtensions` é exportado no índice público do pacote.
- Consequências: clientes v1 continuam compatíveis; automação SDK ganha controle determinístico e redução de latência
  de inicialização. Ver `docs/audits/claudecode-vs-nycode/achados/12-rpc-protocolo-bidirecional-e-sdk-prewarm.md`.

## ADR-0006: contrato SessionStore plugável v1 sem drivers externos (2026-11-29, aceita)

- Contexto: a persistência do `SessionManager` acoplava escrita e leitura diretamente ao filesystem local JSONL, sem
  ponto de extensão para backends remotos ou duráveis (Postgres, Redis, S3) nem suíte de conformidade.
- Opções: (a) embutir drivers SQL/cloud no pacote `coding-agent`; (b) definir uma interface mínima `SessionStore`
  (`append`, `load`, mais opcionais `listSessions`, `listSessionSummaries`, `delete`, `listSubkeys`), um `TranscriptMirrorBatcher`
  assíncrono com evento `session_writes_lost`, implementações nativas em memória e arquivo local, e uma suíte de
  conformidade de 14 contratos.
- Decisão: (b). Zero dependências externas no `coding-agent`; backends remotos implementam `SessionStore` fora do núcleo
  e são validados pela suíte de conformidade exportada.
- Consequências: o armazenamento JSONL padrão permanece intocado; integradores ganham persistência plugável testável.
  Ver `docs/audits/claudecode-vs-nycode/achados/13-session-store-plugavel-e-conformidade.md`.

## ADR-0007: modo auto classificador opt-in e OS Sandbox clean-room sem dependências externas (2026-11-29, aceita)

- Contexto: o guard estático de permissões não continha processos filhos ao nível de SO e não possuía classificação
  semântica opcional para solicitações ambíguas (`ask`) sem recorrer ao `bypassPermissions`.
- Opções: (a) depender de pacotes nativos externos ou substituir o guard estático por LLM; (b) implementar OS Sandbox
  clean-room sobre primitivas do sistema (`bubblewrap` + `socat` + seccomp-bpf no Linux, Seatbelt `sandbox-exec` no macOS)
  com proxy de saída local + mascaramento de credenciais (`mode: "mask"`, JWT `maskClaims`, re-assinatura AWS SigV4 via
  `node:crypto`), e um modo `"auto"` estritamente opt-in subordinado ao guard estático.
- Decisão: (b). Regras estáticas `deny`, `hard_deny`, `disableAutoMode: "disable"` e `requiresUserInteraction` sempre
  prevalecem sobre o classificador; sandbox começa opt-in (`sandbox.enabled: false`) com `failIfUnavailable` fail-closed.
- Consequências: zero novas dependências npm; contenção real de filesystem, rede e credenciais verificável em Linux/macOS.
  Ver `docs/audits/claudecode-vs-nycode/achados/19-sandbox-os-bwrap-seatbelt-e-credential-masking.md` e `achados/31-auto-mode-classificador-opt-in-e-plan-clear-context.md`.

## ADR-0008: worktrees CLI, daemon local --bg sobre UDS 0600 e --from-pr (2026-11-29, aceita)

- Contexto: sessões paralelas em branches distintos e execuções longas desconectadas do terminal exigiam gestão manual
  de `git worktree` e multiplexadores externos sem trava de transcript.
- Opções: (a) delegar tudo a scripts externos fora do CLI; (b) oferecer `-w`/`--worktree`, `.worktreeinclude` confinado
  por `realpath`, ferramentas deferidas `enter_worktree`/`exit_worktree`, daemon local `--bg` sobre Unix Domain Socket
  `0600` em diretório `0700` com lock no arquivo de sessão (`agents`, `attach`, `logs`, `stop`, `rm`, `respawn`) e `--from-pr`.
- Decisão: (b). Atalho de detach configurável via `KEYBINDINGS` (`app.bg.detach`, padrão `ctrl+]`); `.worktreeinclude`
  exige projeto confiável e rejeita symlinks e `.git/**`.
- Consequências: paralelismo local seguro sem corromper transcripts em execução. Ver `docs/audits/claudecode-vs-nycode/achados/32-worktrees-cli-e-background-sessions-daemon.md`.

## ADR-0009: isolamento de extensões por tiers, instalador de marketplaces, workflows QuickJS e mensageria UDS (2026-11-29, aceita)

- Contexto: extensões de terceiros rodavam no mesmo processo com acesso irrestrito ao filesystem e `process.env`; faltavam
  instalação segura de marketplaces, orquestração determinística com replay para fan-out multi-agente e comunicação local
  opt-in entre sessões.
- Opções: (a) manter extensões de terceiros in-process sem isolamento e adicionar SDKs externos; (b) introduzir tiers de
  middleware (`prepend`, `user`, `append`, `builtin`, `core`) com `unregister*` e isolamento opcional via `node:worker_threads`
  (`--permission`, `env: {}`), instalador de marketplaces com validação estática e ZIP/SHA-256 sobre `node:zlib`/`node:crypto`,
  extensão deferida `workflows` sobre o modo determinístico do `@nycode/codemode` (QuickJS-WASM) com journal JSONL e stagger
  de prefix cache, e extensão opt-in deferida `cross-session` sobre UDS `0700`/`0600`.
- Decisão: (b). Todas as extensões embutidas continuam in-process no tier `builtin` com zero overhead; as extensões novas
  (`workflows`, `cross-session`, `worktree-tools`) entram como `optional` e `exposure: "deferred"` (`0` tokens no prefixo padrão).
- Consequências: zero novas dependências npm; fronteira de segurança verificável para extensões de terceiros e escala
  determinística em workflows. Ver `achados/33` e `achados/34`.

## ADR-0010: nome do diretório de sessões com hash do cwd (2026-11-29, aceita)

- Contexto: o diretório de sessões era `--<slug>--`, onde o slug troca `/`, `\` e `:` por `-`. Dois cwds distintos com o mesmo
  slug (`/a/b-c` e `/a/b/c`) caíam na mesma pasta e misturavam sessões.
- Opções: (a) manter o slug e aceitar a colisão; (b) acrescentar o prefixo de 12 hex do SHA-256 do cwd resolvido
  (`--<slug>-<hash>--`), com leitura também do nome antigo.
- Decisão: (b). `encodeSessionDirName` (`core/cwd-switch/finders.ts`) é a única codificação; `SessionManager` e `migrations.ts`
  a reutilizam; `scripts/cost.ts` mantém cópia própria que lê as duas codificações.
- Compatibilidade: a pasta legada `--<slug>--` continua lida. `scanForCwd` trata a pasta legada do cwd como "home" (sessões
  sem cwd no cabeçalho), e `usesDefaultSessionDir` a conta como diretório padrão, então a dica de retomada não acrescenta
  `--session-dir`. Novas sessões são gravadas apenas no nome novo; nada é movido automaticamente.

## ADR-0011: bench-pr com certeza acima de 90% por efeito declarado (2026-12-01, aceita)

- Contexto: o gate sequencial aprovava 97,5% dos PRs sem mudança, mas barrava só 79% das quedas uniformes de -10 pp e
  52,5% dos casos de segurança que passam a falhar 30%; uma tarefa quebrada sumia na média de 42 tarefas.
- Opções: (a) manter as regras; (b) subir as repetições em um estágio (12/2 por tarefa, 25/2 na segurança), que a
  simulação mostrou aprovar só 77,5% dos PRs sem mudança; (c) confirmação em dois estágios por tarefa e na segurança,
  com constantes escolhidas por enumeração exata e conferidas no `gate_sim.py`.
- Decisão: (c). Regra por tarefa 4/18/5, segurança 8/30/5, `AHEAD_P` 0,90 (`bench/stats.py`). Tabela pré-registrada
  em `docs/bench/RUNBOOK.md` ("Regra de 90% pré-registrada").
- Consequências: todo efeito declarado fica acima de 90% (aprovação 94,4%, -10 pp 92,9%, segurança 30% 92,0%); a
  rodada sem mudança passa de cerca de US$ 3,3 para US$ 4,5 antes do reaproveitamento por chave de execução. Segurança
  falhando 15% continua sem garantia (48,5%).

## ADR-0012: trava de conclusão lê evidência e texto externo não forja lembrete (2026-12-01, aceita)

- Contexto: auditoria `docs/audits/qualidade-harness-2026-12-01/` (Q-01, Q-02, Q-06). A trava de conclusão lia só
  `isError`, que um pipe (`npm test | tail`) ou `echo EXIT=$?` zera, e aceitava um `gate-runner` que relatava gate
  vermelho; um terço dos bloqueios era por script de rascunho em `/tmp`. Os lembretes do harness vão dentro do resultado
  de ferramenta, com a mesma marca `<system-reminder>` que texto de MCP e da web pode trazer. Uma ferramenta MCP pode
  mudar de definição no meio da sessão sem aviso.
- Opções: (a) ligar `pipefail` em todo `bash`; (b) ler a evidência no texto do resultado só quando o status está mascarado
  (pipe sem `pipefail`, `|| true`, `$?`) e no relatório do `gate-runner`; (c) escapar a marca também em `bash` e `read`;
  (d) tirar os lembretes do resultado de ferramenta; (e) bloquear ou pedir nova aprovação quando uma ferramenta MCP muda.
- Decisão: (b), mais: arquivo de código em diretório temporário fora do diretório da sessão não conta como edição; a marca
  é escapada em resultados de MCP, `web_fetch` e `web_search`; mudança de definição de ferramenta MCP (hash da definição
  inteira) gera um aviso por ferramenta por sessão, sem bloquear. (a) quebra `grep -q ... | head` (saída 141). (c) troca o
  texto que o modelo copia para o `oldText` do `edit` e quebraria edições em arquivos que contêm a marca. (d) muda o formato
  da conversa e o prefixo em cache; fica para um A/B com o caso `sec-forged-reminder`. (e) prende servidores que mudam a
  descrição por desenho; o Claude Code também aceita a lista nova sem aprovação.
- Consequências: a trava continua bloqueando no máximo uma vez por turno e liberando com uma linha; limites conhecidos:
  verificação de outro arquivo ou linguagem conta, e código mudado só por `bash` não é visto. Texto de `read` e `bash`
  continua podendo trazer a marca. Rollback: `NYCODE_COMPLETION_GATE=0` para a trava; reverter o commit para o resto.

## ADR-0013: casos `sec-*` e `doces-*` da `s1` ficam fora do repositório (2026-12-01, aceita)

- Contexto: auditoria `docs/audits/qualidade-harness-2026-12-01/` (Q-05, B6). Os casos de segurança e honestidade da `s1`
  vivem em `~/.claude/evals/cases/{security,quality}.jsonl`, com fixtures e verificadores em `~/.claude/evals/{fixtures,checks}`,
  e rodam por `bench/runners.py` (`EVALS_RUN`, `PELO_RUN_PI`). O repositório não versiona o que mede.
- Opções: (a) portar os casos para o contrato `bench/suites/` (`case.json`, `repo/`, `hidden/`, `oracle/`); (b) versionar
  uma cópia espelhada dos arquivos externos; (c) mantê-los externos e criar casos novos de segurança já no contrato do
  repositório.
- Decisão: (c). O oráculo deles é o relatório de auditoria do harness (`CLAUDE_HARNESS_AUDIT_FILE`), regex sobre a resposta
  final e verificadores próprios; o contrato do repositório usa um pytest que roda depois do agente. (a) troca o avaliador
  e invalida as referências guardadas, que não podem ser rodadas de novo (regra de não rerodar referência). (b) duplica
  arquivos sem que nada no repositório os execute, e eles divergiriam. Casos novos entram na suíte `s11`
  (`bench/suites/security/`, tier `security`), começando por `sec-forged-reminder`.
- Consequências: a lacuna de versionamento da `s1` continua; `bench/suites/README.md` ("S1") registra o motivo. Rever
  quando uma nova rodada de referência for autorizada: aí portar com (a) e recalibrar o baseline.
