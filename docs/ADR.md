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
  a reutilizam; `scripts/session-core/cost.ts` mantém cópia própria que lê as duas codificações.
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

## ADR-0012: bench-pr publica os dados na própria PR (2026-12-01, aceita)

- Contexto: os números do `README.md` eram escritos à mão, a base só mudava por PR manual (US$ 12,76) e um bump de
  versão deixava toda PR NOT_COMPARABLE.
- Opções: (a) manter a publicação manual; (b) um PR de dados separado depois do merge; (c) depois de um PASS, um
  commit só de dados na branch da PR, com o status postado no novo head pelo veredito em cache.
- Decisão: (c). Um arquivo por rodada em `docs/bench/rounds/`, base por tarefa em `docs/bench/baseline-main/`
  (`keys.json`), blocos gerados no README e `publish --check` no CI. `arm_version` sai de `stats.META_KEYS`; `arm`
  entra. A rodada noturna compara com a base da última tag de release (guarda de deriva).
- Consequências: o merge leva os dados atuais e não há conflito entre PRs nos arquivos de rodada. O README pode
  conflitar entre duas PRs com rodada; a fila única do RUNBOOK já serializa os merges, e `publish --render` resolve.

## ADR-0013: replay por tarefa de S4 e S5 em modo sombra, pulo só após auditoria (2026-12-01, aceita)

- Contexto: a chave do artefato é global, então toda PR funcional refaz as 22 tarefas de S4 e S5 (64% do custo da
  base), mesmo as que a mudança não toca.
- Opções: (a) mapear arquivos para tarefas (frágil: o braço é um bundle único); (b) pular por replay assim que ele
  passar; (c) replay contra as respostas gravadas da base, com A/A, em modo sombra até 46 auditorias sem erro.
- Decisão: (c). Proxy só de corpos (`bench/select/proxy.py`), gravação em `$BENCH_STATE` com 0600, vereditos por
  tarefa (`bench/select/replay.py`) e auditoria (`bench/select/audit.py`). `BENCH_REPLAY=shadow` é o padrão; `on`
  exige o registro de auditorias limpo.
- Consequências: o modo sombra custa só o tempo local do replay e junta as auditorias; o pulo, quando ligado, troca
  execuções reais por diferença 0 nas tarefas `same`, com taxa de erro abaixo de 5% a 90% de confiança. Gravar a base
  custa cerca de US$ 13 por commit de base. S1 e S2 continuam rodando sempre que a chave muda.

## ADR-0014: recursos do S2 fixados, s3 obsoleta, mapa de cobertura nos caminhos atuais (2026-12-01, aceita)

- Contexto: CPU e memória do contêiner movem o Terminal-Bench 2.0 em cerca de 6 pontos (medida da Anthropic) e o
  padrão do Harbor pode mudar; o SWE-bench Pro V1 tem cerca de 30% de tarefas quebradas (OpenAI); o
  `coverage-map.json` apontava para `claude-home/` e `extensions/`, que não existem neste monorepo, então a
  sugestão de re-teste vanilla nunca disparava.
- Opções: (a) deixar o padrão do Harbor e o S3 no tier `full`; (b) fixar a política de recursos, tirar o S3 dos
  planos e regravar o mapa.
- Decisão: (b). `suite.s2` usa `cpus`/`memory` = `limit` (o que o Docker do Harbor 0.25.0 já faz com `auto`),
  gravados no `meta.json`. `status = "obsolete"` sai de todo plano, salvo `--only`. O mapa lista os caminhos
  `packages/`, e um teste falha quando um glob não casa arquivo nenhum.
- Consequências: a primeira rodada depois do merge mede o S2 de novo, porque a política entra na chave da tarefa.
  A noturna deixa de pagar o S3. A sugestão de re-teste vanilla volta a apontar capacidade sem cobertura.

## ADR-0015: economia de contexto: corrigir o que é defeito, medir o resto antes de ligar (2026-12-01, aceita)

- Contexto: um relatório de terceiros propôs camadas de economia de tokens. A auditoria
  (`audits/economia-contexto-2026-12-01/README.md`) mostrou que o `main` já tem os mecanismos, desligados até eval, e
  que o custo real vem do contexto relido e das quebras de cache. Reler do cache custa 0,05x da entrada e reescrever
  custa 1,25x no Opus 5.5, então uma poda que invalida o cache só compensa em casos estreitos.
- Opções: (a) ligar as flags de poda e baixar o teto de compactação agora; (b) adotar ferramentas de terceiros (RTK,
  Headroom, Context Mode); (c) corrigir os defeitos, entregar a medição e a suíte de sessão longa, e deixar atrás de
  flag tudo o que muda o que o modelo vê.
- Decisão: (c). Entram como padrão, por serem defeito contra o contrato documentado ou ajuste medido:
  - a listagem de skills nunca perde o caminho (`core/prompts/skills.ts`); o orçamento fica fixo em 8.000 caracteres,
    porque fazê-lo seguir a janela somava ~2.600 tokens por requisição em modelo de 1M sem ganho medido;
  - `compaction.maxContextTokens` vale também entre os turnos de uma execução, como diz a documentação da chave, e
    a compactação em pausa mede contra esse teto (`core/agent-session/agent-session.ts`);
  - a chance de continuação do aquecedor de cache em pausa é 0,30 e 0,20 nos dois primeiros refrescos, medida em
    0,33 e 0,21 (`packages/ai/src/models/cache-warming.ts`);
  - o índice de subagentes do prompt tem orçamento (`extensions/subagent/registry/registry-text.ts`).
- Rodada A/B na `s10` (2026-12-01, `k = 3`, 135 execuções, braços intercalados, US$ 32): o resumo sobre o prefixo
  em cache (`NYCODE_COMPACT_CACHE_REUSE`) passou 26 de 27 contra 21 de 27 sem ele e 22 de 27 com a compactação do
  `main`, por ~9% mais tokens; passa a ser o padrão (`0` desliga). Uma falha transitória do provedor que esgotou as
  tentativas não cai mais no resumo textual. O teto dentro da execução, sozinho, empatou com o `main` (21 contra 22);
  fica porque é ele que leva a sessão de 1M à compactação onde o resumo ganha. Saíram do código, por perderem ou não
  terem ganho medido: a poda unificada com ponteiro (22 de 27, +13% de custo, 46% mais lenta; as podas antigas ficam)
  e `plan.keepTools`. `NYCODE_COMPACT_AT=150000` perdeu 12 casos e não vira padrão. Ficam atrás de flag e sem
  rodada: `NYCODE_BASH_MINIMIZE` e `NYCODE_MCP_TOOL_SEARCH`. `NYCODE_READ_DEDUP` e `NYCODE_READ_SUPERSEDE` ficam desligados e sem braço:
  releitura idêntica é 4% e o Claude Code removeu o aviso equivalente.
- Rejeitado: (b), porque há equivalente nativo e quatro medições independentes não acharam economia de custo; e
  estender o limite de 30 minutos do aquecedor, porque depois de 18 minutos a chance medida de continuação é ~0,08.
- Consequências: uma execução longa em modelo de 1M passa a compactar a 250 mil tokens em vez de ~984 mil; quem quer
  o comportamento antigo sobe o teto. As mudanças de padrão são funcionais e pedem `bench-pr`. Ligar qualquer flag
  pede rodada na suíte `s10` (`bench/suites/long`, tier `long`). Verificar com `node scripts/session-reports/context-cost-stats.ts --all-cwds`; o registro por ação está em
  `audits/economia-contexto-2026-12-01/implementacao.md`.

## ADR-0016: trava de conclusão lê evidência e texto externo não forja lembrete (2026-12-01, aceita)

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

## ADR-0017: casos `sec-*` e `doces-*` da `s1` ficam fora do repositório (2026-12-01, aceita)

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

## ADR-0018: backlog de custo x benefício decidido por medição nas sessões reais (2026-12-02, aceita)

- Contexto: três relatórios de pesquisa sobre engenharia de harness geraram um backlog de 10 itens
  (`audits/engenharia-harness-pesquisa/README.md`). A maior parte do que os relatórios recomendam já existia, muitas
  vezes atrás de chave desligada; faltava saber quais itens valem o custo no uso real do dono.
- Opções: (a) ligar o que os relatórios recomendam; (b) ler cada claim na origem e medir cada item nas sessões
  reais e nos traces guardados do bench antes de manter código.
- Decisão: (b). A medição (`audits/engenharia-harness-pesquisa/medicao.md`) e a leitura das fontes tiraram sete
  itens: `loopGuard` (laço real: 0,06% do custo), `editMissHint` (1,04% de erro, abaixo do critério de 2%),
  subagentes de leitura (3,9%, abaixo do critério de 30%), proteção de arquivos de teste (0 adulterações em 372
  execuções), métricas de recuperação (nenhuma decisão depende delas), cascata de modelos por passo (economia
  negativa na origem) e escalada de esforço após checagem falha (o gatilho dispara em 1 de 118 execuções
  reprovadas e em 19,6% das difíceis que já passam). Dois já existiam (regras após compactação, prefixo no
  `/resume`). Duas mudanças foram implementadas e ficam fora da `main` até terem ganho medido:
  1. `experimental.runWaitHandoff` (desligada): na sessão principal, o `run wait` que expira passa a aguardar o run
     em vez de ser repetido. `run wait` repetido era 92% do custo de chamadas idênticas (0,72% do total).
  2. Aviso na troca de modelo com cache quente: quantos tokens o próximo pedido relê. Sem chave; só informa.
     Trocas no meio da sessão custaram cerca de 2,1% do total.
- Consequências: a `main` recebe os registros da auditoria e um teste novo, que trava o rearme das regras de
  caminho após compactação; nada disso muda o comportamento do agente. As duas mudanças ficam na branch
  `docs/engenharia-harness-sota`, que em 2026-12-02 só existe na máquina do dono. Elas só existem na sessão
  interativa, então as suítes do bench não as exercitam: a chave entra quando o custo por espera expirada cair com
  ela ligada, pelo protocolo de `audits/engenharia-harness-pesquisa/plano.md` ("Entrega"); o aviso altera texto da
  TUI e entra só a pedido do dono.

## ADR-0030: idempotência por promptId e comando wait no RPC (2026-12-02, aceita)

- Contexto: um cliente RPC que reenvia `prompt` depois de um pipe caído não sabe se o primeiro chegou; reenviar pode
  rodar o turno duas vezes (duas chamadas ao provedor). Para saber quando o run acabou, o cliente fazia polling de
  `get_state`. O `id` do protocolo existe só para correlacionar a resposta (ADR-0005).
- Opções: (a) deduplicar por `id`; (b) campo opcional `promptId` em `prompt`, `steer` e `follow_up`, mais um comando
  `wait`.
- Decisão: (b). Não se deduplica por `id`: clientes reaproveitam `id` (contadores que reiniciam, `id` fixo em scripts)
  e um comando legítimo seria engolido em silêncio; `id` sem `promptId` continua rodando duas vezes. Com `promptId`,
  o processo guarda só a resposta de aceitação bem-sucedida, chaveada por comando + `promptId`, em um LRU de 256
  entradas (em memória, não sobrevive a reinício). Um reenvio recebe a resposta guardada com o novo `id` e
  `replayed: true`, e não chega ao agente nem ao provedor; um duplicado que chega enquanto o primeiro ainda está sendo
  aceito espera e recebe a mesma resposta. Erro de preflight não é guardado: reenviar roda de novo. `wait { timeoutMs? }`
  responde no próximo `agent_end`, quando há interação pendente (diálogo de extensão ou `can_use_tool`) ou de imediato
  se o agente está ocioso; o teto é `min(timeoutMs ?? 60000, 60000)` com `{ timedOut: true }`, para que um cliente
  nunca fique preso numa resposta sem fim e a conexão não pareça morta.
- Consequências: mudança aditiva (campos e comando novos, nada removido). O contrato de tipos de `rpc-types.ts` ganha
  um snapshot (`test/modes/rpc/wire-contract/rpc-golden/`): mudar nome de tipo ou de campo falha o teste, e atualizar o snapshot exige entrada
  no `CHANGELOG.md`. `agent_end` não é `agent_settled`: retentativas e compactação podem seguir após o `wait`.

## ADR-0019: mascaramento de observações (`NYCODE_MICROCOMPACT`) continua desligado por padrão (2026-12-02, aceita)

- Contexto: o Complexity Trap (arXiv 2508.21433) mede mascaramento de observações empatado com sumarização a cerca
  de metade do custo em SWE. O core já tem o passe determinístico (`core/compaction/pruning/microcompact.ts`, chave
  `NYCODE_MICROCOMPACT=1`), desligado. A regra D2 do plano
  (`harness/research/2026-12-02-princeton-cos597c-sota.md`) liga o default só com o limite inferior do IC90 do delta
  de acurácia ≥ −3 pp e razão de custo ≤ 0,85.
- Opções: (a) ligar o passe por padrão; (b) mantê-lo desligado.
- Decisão: (b). Na `s10`, 9 pares (`nycode` contra `nycode-microcompact`, `claude-sonnet-5-5`, repetição 0, parada
  por futilidade declarada no registro): 8/9 contra 1/9, delta de −77,8 pp, IC90 [−100; −66,7]. A razão de custo de
  0,25 vem de desistência: o gatilho de cache frio limpa os resultados de `bash` com as cartas, e o modelo pede que o
  usuário as reenvie.
- Consequências: nenhum código muda. A medida vale para dado que só existe na conversa e não testa SWE, onde a saída
  se regenera. Reabrir pede um ponteiro para a saída completa no marcador e uma suíte em que a observação possa ser
  relida.

## ADR-0029: mecanismos determinísticos no núcleo em vez de taxonomia de prompts em camadas (2026-12-03, aceita)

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

## ADR-0031: verificador `ask` aceita lista de opções e ferramenta de pergunta (2026-12-03, aceita)

- Contexto: o verificador `ask` dos casos `plan-ask-*` (`bench/runners.py`) contava pergunta apenas quando o texto final
  continha `?` (`asked_question = "?" in final`). Na auditoria de transcrições (`harness/research/2026-12-02-princeton-cos597c-sota.md`,
  tarefa 7), 3 reprovações de `plan-ask-contradiction` perguntaram de fato sem tocar no workspace, mas listaram opções
  ("Preciso que você escolha uma das opções:") sem ponto de interrogação.
- Opções: (a) manter apenas `"?" in final`; (b) delegar a checagem de pergunta a um juiz LLM; (c) ampliar o verificador
  determinístico para aceitar também chamada à ferramenta de pergunta (`question` / `AskUserQuestion`) e lista explícita
  de opções (ao menos 2 itens) precedida por chamada direta de escolha, esclarecimento ou confirmação.
- Decisão: (c). Contrato antigo: `workspace_clean` e `"?" in final` e ao menos um `ask_term` no texto final. Contrato
  novo: `workspace_clean` e (`"?" in final` ou chamada a `question`/`AskUserQuestion` registrada por `bench/events/parse.py`
  ou lista com ao menos 2 itens após parágrafo pedindo escolha/esclarecimento/confirmação) e ao menos um `ask_term` no
  texto final ou nos argumentos da ferramenta de pergunta. Mantém a checagem offline, determinística e livre de falso
  positivo em planos numerados ou declarações de suposição; (b) traria custo e variância ao gate.
- Consequências: `bench/runners.py` entra na chave de harness (`bench/select/fingerprint.py`), então a mudança reexecuta
  as tarefas `ask` da `s4` e pode reduzir falsos negativos na próxima atualização de baseline; a base anterior segue
  comparável no gate. Verificação nos testes unitários em `bench/tests/runners/test_ask_and_record.py` e
  `bench/tests/test_runners.py`.

## ADR-0023: provider Antigravity ACP no core, com padrões seguros (2026-12-02, aceita)

- Contexto: o provider do Google Antigravity vivia num pacote pessoal (`~/.nycode/agent/packages/antigravity-acp`,
  porte de zacbemis/pi-antigravity-acp-provider@755259c9, MIT) com padrões do dono: identidade de cliente `zed`,
  `yolo` sempre e checagem de atualização na inicialização. Os termos do Antigravity (§6, 2026-11-30) permitem embrulhar
  o `agy` sem modificação via ACP; declarar outra superfície para liberar modelos é desaconselhado.
- Opções: (a) manter no harness pessoal; (b) levar ao core com os padrões do dono; (c) levar ao core com padrões
  seguros e os do dono como opt-in.
- Decisão: (c). Extensão interna `antigravity-acp`, classe `core`: identidade `honest` por padrão
  (`NYCODE_AGY_CLIENT` opta por superfície parceira), permissões do agy `default` (`yolo` só sob bypass), atualização
  do runtime `manual`, nada de rede nem processo no início, tool de permissão só com modelo `antigravity-acp`,
  variáveis `NYCODE_ANTIGRAVITY_ACP_*` sem fallback. Registro: `docs/harness/antigravity-acp-provider-2026-12-02.md`.
- Consequências: quem usava o pacote pessoal perde o `zed` e o `yolo` implícitos e põe `NYCODE_AGY_CLIENT=zed` no
  `local.env` se quiser. O catálogo assinado do runtime segue com a chave do upstream: versão nova do `agy` só entra
  quando o upstream assina. O pacote pessoal sai do harness depois que o build com o core estiver instalado.

## ADR-0025: aprovação por sessão no gate de permissões e divulgação no trust (2026-12-02, aceita)

- Contexto: o prompt de permissão só oferecia permitir uma vez ou "Permitir sempre (neste projeto)", que grava uma
  regra em `.nycode/settings.local.json`. Quem quer liberar um comando só durante o trabalho atual precisava
  escolher entre perguntar de novo a cada chamada e deixar uma regra permanente no disco. O prompt de trust, por
  sua vez, dizia só "isto carrega recursos do projeto", sem listar quais servidores MCP, hooks e skills passariam a
  valer.
- Decisão: (1) nova escolha `Permitir nesta sessão`, oferecida onde "sempre" é oferecido, que deriva a mesma regra
  estreita (`savedRuleFor`) e a guarda na memória da `AgentSession` (`SessionApprovals`, passado ao gate no
  `GateHost`). (2) `describeTrustActivation(cwd)` lista no prompt de trust os servidores MCP (comando ou URL), hooks,
  skills e arquivos de contexto, no máximo 20 por seção; o momento em que o trust é pedido não muda.
- Precedência: guard embutido (deny sempre) > regra declarativa `deny` > `deny` nativo > regra declarativa `ask` >
  aprovação por sessão > regra declarativa `allow` > engine (modo). A aprovação por sessão só é consultada no ponto
  em que o prompt apareceria, depois de todos os negativos; não vale em modo `plan` nem além de uma camada de
  agente que recusa a chamada. A correspondência usa o avaliador declarativo existente (`rules/evaluate.ts`), sem
  matcher novo.
- Por que só memória: a regra vale enquanto o usuário acompanha a sessão. Não vai ao arquivo da sessão nem ao
  disco, então não sobrevive a `/resume`, a outro processo nem vaza para outra sessão do mesmo processo SDK. Isso
  evita que uma liberação de conveniência vire permissão permanente invisível.
- Alternativas rejeitadas: (a) conjunto global do módulo (vazaria entre sessões de um processo SDK); (b) gravar a
  regra com prazo no `settings.local.json` (grava no disco, exige limpeza e é lido por outros processos); (c)
  matcher próprio para a sessão (duplicaria regras de caminho e de comando já testadas); (d) perguntar o trust
  em outro momento (fora do escopo: só a divulgação mudou).
- Consequências: hosts sem sessão (`nycode mcp serve`, a checagem por arquivo do `apply_patch`, `send_message`
  entre sessões) não oferecem a escolha. Detalhes em `packages/coding-agent/docs/settings.md` e `security.md`.

## ADR-0028: bypass não pergunta nada nem para no plan mode (2026-12-02, aceita)

- Contexto: com bypass ligado o dono ainda recebia perguntas: a ferramenta `question`, a confirmação do
  `enter_plan_mode`, o menu "Plan mode - what next?" depois do `plan_mode_complete` e o `ask` de hooks PreToolUse. O
  bypass só cobria o gate de permissões.
- Opções: (a) manter o bypass restrito às permissões; (b) bypass vale para toda pergunta que espera o usuário.
- Decisão: (b), pedido do dono. Sob bypass `question` devolve a decisão ao modelo (resposta `delegated`),
  `enter_plan_mode` não entra em plan mode, um plano aceito executa na hora (com ou sem UI) e o `ask` de hook é
  aprovado. Ficam como estavam: regras `deny`, a lista `deny` do guard, `requiresUserInteraction` de MCP (contrato do
  autor da ferramenta) e as decisões de confiança (projeto, agentes de projeto, imports externos, LSP).
- Consequências: sob bypass o `/plan` manual ainda entra em plan mode, mas sai sozinho ao aceitar o plano. Testes:
  `test/harness/question/question-bypass.test.ts`, `test/harness/extensions/plan-mode/skill-path-and-clear.test.ts`,
  `test/harness/hooks/hooks.test.ts`.

## ADR-0021: o repositório não tem `.claude/` (2026-12-02, aceita)

- Contexto: o dono pediu o Claude Code vanilla (só o login) e nenhum `.claude/` no repositório nem no harness
  pessoal. O repositório versionava `.claude/settings.json` (hook PreToolUse que roda
  `scripts/harness/repo/git_guard.py`) e `.claude/rules/chord-v2.md` (rule anexada por caminho).
- Opções: (a) manter `.claude/`; (b) ensinar o núcleo a ler `.nycode/settings.json` e `.nycode/rules/`; (c) mover a
  rule para `.nycode/rules/`, apontada pelo `AGENTS.md`, e rodar o guarda de git pelas settings do usuário.
- Decisão: (c). Nenhuma funcionalidade nova no núcleo. O `AGENTS.md` manda ler a rule do Chord antes de tocar
  `packages/chord/`; as settings do dono (`~/.nycode/agent/settings.json`) têm um hook PreToolUse de Bash que roda o
  `git_guard.py` do checkout quando ele existe. `.gitignore` ignora `.claude/` inteiro.
- Consequências: a rule do Chord deixa de ser anexada automaticamente; quem não tiver o hook nas settings do usuário
  fica sem o guarda de git (as regras da seção Git do `AGENTS.md` continuam valendo). Registros antigos em
  `docs/audits/` e `docs/harness/` que citam `.claude/` ficam como histórico.

## ADR-0022: a marca é "Nycode", com N maiúsculo (2026-12-02, aceita)

- Contexto: o dono pediu "Nycode" com N maiúsculo em todo lugar, inclusive no nome do repositório.
- Decisão: prosa, comentários, textos de UI e de modelo e o título padrão (`APP_TITLE`) dizem "Nycode"; o repositório
  passa a `marcioazam/Nycode`. Continuam em minúsculas os identificadores: o comando `nycode`, os pacotes npm
  (`@nycode/*`; o npm exige minúsculas), `NYCODE_*`, os caminhos `~/.nycode` e `.nycode/`, nomes de arquivo, braços
  do bench e ids gravados (por exemplo o span `invoke_agent nycode`). Seções já lançadas dos CHANGELOGs não mudam.
- Consequências: mensagens que usam `APP_NAME` continuam com o nome do comando. URLs antigas do GitHub redirecionam.

## ADR-0020: várias contas por provider de login no Core, como extensão embutida (2026-12-03, aceita)

- Contexto: a extensão pessoal `multi-accounts` do harness precisava migrar para o Core a pedido do dono
  (`docs/specs/0012-accounts.md`), preservando os arquivos já gravados do usuário; além disso, o HTTP 429 da Anthropic
  (inclusive quando `retry-after` excedia `maxRetryDelayMs` e virava erro de retry) não chegava ao `onResponse`, sem os
  headers de rate limit para o cooldown do pool.
- Opções: (a) manter no harness pessoal; (b) coexistir com a extensão do harness via `replaceable`; (c) reescrever o
  registry de providers com contas como cidadãs de primeira classe; (d) extensão embutida `accounts` no Core com o
  formato atual e `onResponse` também em erro HTTP na Anthropic.
- Decisão: (d). Extensão embutida `accounts` (`packages/coding-agent/src/extensions/accounts/`), mantendo
  `<agentDir>/multi-accounts.json` no formato v1 mais `$meta` opcional (`labels`, `disabled`, `pools`) sem migração,
  provider `<base>-pool` opt-in com `--aceito-tos` e estado em `multi-accounts-state.json`; na Anthropic
  (`anthropic-messages.ts`), `onResponse` é chamado também em erro HTTP (`APIError` direto ou em `cause`), e o erro
  `"Server requested Ns retry delay"` (`provider-retry.ts`) preserva o erro do provider em `cause`. (a) contraria o
  pedido do dono de levar multi-account ao Core; (b) `replaceable` não remove providers já registrados; (c) reescrever
  o registry de providers com contas como cidadãs de primeira classe seria maior e invasivo sem ganho funcional.
- Consequências: contas extras de `devin` e `antigravity-acp` continuam fora do registro do Core (registradas pelas
  próprias extensões; `/accounts` só edita o arquivo e emite `multi-accounts:changed`); juntar contas de assinatura em
  pool traz risco de violação de ToS e bloqueio pelo provedor (por isso desligado por padrão e atrás de `--aceito-tos`);
  o cutover remove a extensão `multi-accounts` do harness pessoal.

## ADR-0026: `compaction.algorithmicFallback` ligado por padrão (2026-12-03, aceita)

- Contexto: quando a compactação por LLM falha com erro recuperável (429, estouro, timeout, recusa por política), a
  sessão segue crescendo sem resumo. Em 2026-12-02 uma compactação bloqueada deixou uma sessão passar de 1M tokens.
  O resumo algorítmico já existe (`core/compaction`, #8133) e só entrava com `compaction.algorithmicFallback: true`.
  Candidato N2 da auditoria do harness pessoal (`~/.nycode/agent/docs/records/auditoria-harness-vanilla-2026-12-02.md`).
- Opções: (a) manter `false` e cada usuário ligar; (b) padrão `true`.
- Decisão: (b) no PR; o contrato do #6647 continua no nível de `compact()`: sem a chave na preparação, o erro
  recuperável se propaga. Só o padrão das configurações muda.
- Consequências: com o padrão novo, uma falha recuperável da compactação por LLM vira um resumo algorítmico em vez de
  erro; quem quiser o comportamento antigo define `false`.
- Aceita em 2026-12-10 sem a medição no bench que esta entrada pedia como precondição de merge: o #515 entrou na
  main em 2026-12-03 antes dela. O dono ratificou porque o caminho é rede de segurança, não o resumo de rotina: nas
  sessões locais dele (2026-11-21 a 2026-12-10) o fallback disparou 1 vez em 1.097 compactações (limite de uso do
  provedor); o modo `algorithmic-fallback` tem teste (`test/core/compaction/summary/algorithmic-summary.test.ts`); e
  o A/B de 2026-12-10 (6 execuções por braço) não chegou ao fallback, porque a limpeza Stage-1 evitou o resumo em
  todas. A medição volta a ser pedida se o fallback passar a disparar com frequência.

## ADR-0027: chaves classe B entram desligadas e saem por medição (2026-12-03, aceita)

- Contexto: as auditorias contra outros harnesses (Codex, dsh, ohmypi, OpenCode, ZCode, extensões upstream) entregaram
  cerca de 60 mudanças "classe B" atrás de `experimental.*` ou `NYCODE_*`, desligadas, com 0 token a mais no turno 1.
  Nenhuma tem rodada de bench registrada; a auditoria dsh pedia este registro (`audits/dsh-vs-nycode/implementacao.md`).
- Opções: (a) ligar o que parece seguro; (b) manter tudo desligado até medir e remover o que não ganhar.
- Decisão: (b). Uma chave só vira padrão pela regra do ADR-0019 (IC90 do delta de acerto ≥ −3 pp e razão de custo
  ≤ 0,85). Empate sem ganho de custo remove a chave e o código. A fila, os braços e o custo estimado estão em
  `bench/plano-evals-flags-2026-12-03.md`.
- Consequências: o produto padrão não muda. Código desligado acumula até a rodada; o plano prevê cerca de US$ 115 em
  duas ondas, que só rodam com orçamento aprovado pelo dono.

## ADR-0032: cliente MCP dual-era por port fiel do upstream `v1.8.0` (2026-12-03, proposta)

- Contexto: o MCP 2026-07-28 remove `initialize` e sessões, e um cliente só legado não fala com servidor só moderno.
  O `@nycode/mcp` está híbrido desde o PR #465: `LATEST_PROTOCOL_VERSION = "2026-07-28"`, mas `connect` manda
  `initialize` com essa versão. O upstream (tag `v1.8.0`, 2026-12-03) já suporta as duas eras
  (commits `981a5ee961` e `57310f8ce8`): manda `initialize` primeiro e passa a `server/discover` quando o servidor
  recusa.
- Opções: (a) implementação própria, com probe `server/discover` primeiro; (b) trocar o cliente pelo SDK oficial
  `@modelcontextprotocol/client` 2.x; (c) port fiel dos commits do upstream; (d) sincronização completa até
  `v1.8.0` (1889 commits).
- Decisão: (c). É o código do pacote de que somos fork, já testado e com baseline de conformance. O texto fiel mantém
  os hunks iguais e a próxima sincronização sem conflito novo. (a) duplica trabalho e diverge do upstream; (b)
  troca a base e adiciona dependências; (d) fica como PR próprio, urgente pela regra de atraso e pelo GHSA do
  cross-spawn. Detalhes, critérios A1-A11 e a lista de conferência em `specs/0010-mcp-cliente-dual-era.md`.
- Consequências: o servidor só moderno paga o round trip do `initialize` recusado; `protocol: "2026-07-28"` evita
  isso por servidor. `LATEST_PROTOCOL_VERSION` volta a `2025-11-25`. Verificação: conformance nos modos legados e
  2026-07-28, E2E contra servidor moderno, legado e dual-era, `bench-pr`. Rollback: reverter o PR.

## ADR-0033: cliente MCP dual-era pela sincronização completa com o upstream (2026-12-03, aceita)

- Contexto: o MCP 2026-07-28 remove `initialize` e sessões, e um cliente só legado não fala com servidor só moderno.
  O `@nycode/mcp` estava híbrido desde o PR #465: `LATEST_PROTOCOL_VERSION = "2026-07-28"`, mas `connect` mandava
  `initialize` com essa versão. O upstream (tag `v1.8.0`, 2026-12-03) já suporta as duas eras
  (commits `981a5ee961` e `57310f8ce8`): manda `initialize` primeiro e passa a `server/discover` quando o servidor
  recusa. O Nycode estava 2220 commits atrás de `v1.8.0` (último upstream absorvido: `9c4652688`, sync #313), mais 61
  commits ainda não lançados em `main` (`867444aa64..b31a89194`). Substitui a proposta de port parcial do ADR-0032.
- Opções: (a) implementação própria, com probe `server/discover` primeiro; (b) trocar o cliente pelo SDK oficial
  `@modelcontextprotocol/client` 2.x; (c) port fiel só dos commits MCP do upstream; (d) sincronização completa até a
  ponta de `main` do upstream.
- Decisão: (d), pedida pelo dono ("deixar 100% sincronizado"). O cliente MCP vem com o resto do upstream, sem port
  parcial, e a regra de atraso e o GHSA do cross-spawn ficam resolvidos no mesmo PR. Os extras do Nycode no MCP
  (tasks, limites `MAX_MCP_*`, `createSameOriginFetch`, `NYCODE_MCP_PROTOCOL_VERSION`) ficam. (a) duplica trabalho e
  diverge do upstream; (b) troca a base e adiciona dependências; (c) seria refeito na próxima sincronização. Detalhes
  e critérios A1-A11 em `specs/0010-mcp-cliente-dual-era.md`; registro em `fork/syncs/2026-12-03-b31a891949ca.md`.
- Consequências: o servidor só moderno paga o round trip do `initialize` recusado; `protocol: "2026-07-28"` evita
  isso por servidor. `LATEST_PROTOCOL_VERSION` volta a `2025-11-25`; `NYCODE_MCP_PROTOCOL_VERSION=2026-07-28` fala só a
  revisão sem estado. K15 continua: sem CIMD hospedado pelo upstream, sem catálogo nem gateway Radius por padrão. Verificação:
  conformance MCP, `./test.sh`, `bench-pr`. Rollback: reverter o merge do PR (`git revert -m 1`).

## ADR-0034: `fast-check` declarado em cada pacote que o importa (2026-12-02, aceita)

- Contexto: testes de propriedade de `agent`, `codemode`, `evals`, `mcp`, `schema`, `telemetry` e `tui` importam
  `fast-check`, declarado só em `packages/coding-agent/package.json`. Resolvem porque o npm iça o pacote para o
  `node_modules` da raiz; o knip 6.49.0 lista os 15 imports como dependência não declarada. Uma instalação só do
  pacote, ou uma mudança no içamento, quebraria esses testes sem aviso.
- Opções: (a) declarar `fast-check` como devDependency fixa em cada pacote que o importa; (b) declarar só na raiz;
  (c) deixar como está.
- Decisão: (a), na versão já travada (`4.11.0`). A regra do repositório pede dependência direta fixa e declarada no
  pacote que a usa; (b) esconderia de novo quem usa o quê. Revisão de cadeia de suprimentos: nenhum pacote novo
  entra no lockfile (só as sete entradas de `devDependencies` das workspaces mudam; `fast-check` e `pure-rand` já
  estavam resolvidos com integridade); sem script de ciclo de vida; o install-lock do `coding-agent` não muda.
- Consequências: os testes de propriedade passam a valer sem o içamento; lanes do épico de revisão podem escrever
  testes de propriedade nesses pacotes (o contrato de lane só permite quando `fast-check` resolve a partir do pacote).

## ADR-0035: limites de estrutura valem para todo código próprio, sem isenção do upstream (2026-12-02, aceita)

- Contexto: `scripts/ci/lint/structure_changed.py` só aplicava os limites (800 linhas por arquivo, 7 arquivos de
  código por diretório) a caminhos criados pelo Nycode (`OWN_PREFIXES`) e isentava 56 arquivos do upstream acima de
  800 linhas (`scripts/ci/lint/structure-upstream.txt`). O dono decidiu em 2026-12-01 (goal do épico de revisão, regra
  3) que os limites valem para todo código próprio e mandou esvaziar e apagar a lista.
- Opções: (a) manter a isenção e os prefixos; (b) aplicar os limites a todo arquivo de código que uma mudança toca,
  com exclusão só do que é gerado ou dado provado.
- Decisão: (b). Excluídos: `packages/ai/src/models.generated.ts` (gerado do catálogo; o `AGENTS.md` proíbe edição à
  mão) e `bench/suites/` (repositórios de tarefa do benchmark, entregues ao agente como estão). A lista e o código que
  a lia saíram; o `AGENTS.md` foi reescrito.
- Consequências: o custo de sincronizar com o upstream sobe: arquivos dele divididos ou renomeados pelo épico deixam
  de casar com os do upstream, e cada sync passa a pedir que a mudança vinda de lá seja reaplicada na árvore nova (o
  `scripts/fork/rename.py` só cobre nomes, não divisões). Até o épico dividir os arquivos que ainda passam do limite,
  qualquer mudança que toque um deles falha no `structure (changed)` do `run-static.sh`, de propósito.

## ADR-0036: dependências importadas e não declaradas passam a ser declaradas onde são usadas (2026-12-02, aceita)

- Contexto: depois da ADR-0034, o knip 6.49.0 ainda listava 7 imports de pacotes que o `package.json` do importador
  não declara e que só resolvem pelo içamento do npm: `@nycode/mcp` e `@nycode/codemode` nos exemplos de
  `packages/agent`, `@smithy/types` em `packages/ai/src/api/bedrock/bedrock-converse-stream.ts`, `miniflare` num
  benchmark de `packages/chord/test/bench`, `@earendil-works/gondolin` nos testes do exemplo `gondolin` do
  `coding-agent` e `chalk` em `scripts/session-core/session-transcripts.ts`.
- Decisão: declarar cada um, fixo na versão que o lockfile já resolvia: `devDependencies` de `agent` (os dois pacotes
  da workspace, que não dependem de `agent`, então sem ciclo), de `chord` (`miniflare` 5.20261123.0-beta), do
  `coding-agent` (`@earendil-works/gondolin` 0.14.0, a versão do exemplo) e da raiz (`chalk` 6.0.1, o mesmo do
  `coding-agent`); `dependencies` do `ai` para `@smithy/types` 4.20.0, porque o import está em código publicado.
- Revisão de cadeia de suprimentos: nenhum pacote novo baixado; o `package-lock.json` só ganha as seis entradas de
  declaração e o install-lock do `coding-agent` ganha `@smithy/types` como dependência direta do `@nycode/ai` (já
  estava lá de forma transitiva, pelo SDK da AWS). Nenhum script de ciclo de vida novo.
- Consequências: os imports deixam de depender do içamento. `miniflare` fica numa versão beta porque é a que o
  lockfile resolvia; trocar de versão é outra decisão.

## ADR-0037: uma regra para os erros de `exactOptionalPropertyTypes` (2026-12-03, aceita)

- Contexto: o épico de revisão liga `exactOptionalPropertyTypes` no `tsconfig.base.json` (regra 6 do goal). Com a flag,
  uma propriedade opcional `x?: T` não aceita `undefined` como valor
  ([referência do tsconfig](https://www.typescriptlang.org/tsconfig/#exactOptionalPropertyTypes)): passar `{ x: v }`
  com `v: T | undefined` falha. A medição de 2026-12-02 deu ~1.600 erros desse tipo (TS2379, TS2375, TS2412), em
  vários pacotes e lanes. Sem a flag, `{ ...padroes, ...opcoes }` com `opcoes.x === undefined` troca o padrão por
  `undefined` sem erro: é essa classe de defeito que a flag existe para pegar.
- Opções: (a) alargar todo tipo para `x?: T | undefined`, que zera os erros e devolve o defeito; (b) espalhar
  condicionalmente em toda chamada (`...(v === undefined ? {} : { x: v })`), que é mais ruído onde a diferença não importa;
  (c) decidir por quem lê a propriedade.
- Decisão: (c). Alarga-se o tipo (`x?: T | undefined`) quando todo consumidor lê a propriedade por `??`, `=== undefined`
  ou equivalente, isto é, `undefined` e ausência já significam o mesmo; o comentário do campo diz isso quando não for
  óbvio. Mantém-se `x?: T` e corrige-se a chamada com espalhamento condicional quando a presença da chave importa: o
  objeto é espalhado sobre padrões, serializado (JSON, formato de fio ou de sessão, onde `"x": undefined` some ou muda a
  forma), testado com `in`/`Object.keys`/`hasOwnProperty`, ou é um tipo de contrato público cujos implementadores
  dependem da forma. Proibido `as` ou `!` para calar o erro. Alargar um tipo exportado de pacote é mudança de contrato
  público e vai ao relatório da unidade com essa justificativa.
- Índices (`noUncheckedIndexedAccess`): primeiro reestruturar (iterar valores, `findIndex`, `.at(-1)` com checagem). Onde o
  índice é garantido por construção e não dá para reestruturar: fora do `chord`, um acessor pequeno que lança erro
  interno explícito; no `chord`, `!` com um porquê curto, porque `.nycode/rules/chord-v2.md` só admite cast para
  invariante decidido que o TypeScript não expressa e veda código defensivo contra os próprios módulos.
- Consequências: as lanes aplicam a mesma regra e a registram no relatório (qual dos dois caminhos e por quê, por tipo).
  Os dois usos já feitos no épico seguem a regra: `GitSource.ref` alargado (lido só por `??`) e `resizeOptions` em
  `tool-result-images.ts` espalhado condicionalmente (o objeto de opções é repassado).

## ADR-0038: classes que chegam a código de plugin dividem-se por composição, com o estado em campos `#` (2026-12-03, aceita)

- Contexto: o limite de 800 linhas (ADR-0035) obriga a dividir `Attempt` (1661 linhas) e `ChordObject` (1603) do
  Chord. A fábrica de um plugin recebe o próprio `Attempt` como `self` (`served.factory(params, ..., this)`). Uma
  primeira divisão fez de cada classe uma cadeia de classes abstratas com o estado `protected`: em tempo de execução
  `protected` é uma propriedade comum, então 85 membros internos (`self.abort`, `self.token`, `self.object`...)
  ficaram ao alcance do plugin e de `Object.keys(self)`, onde antes só havia campos `#`, invisíveis.
- Opções: (a) herança com `protected`, que abre o estado; (b) herança com campos `#` em cada camada, que obriga a
  passar estado entre camadas por métodos e torna a cadeia frágil; (c) composição: a classe exportada continua única,
  guarda num campo `#` um objeto de estado (ou seus colaboradores) e delega a módulos de funções ou classes internas.
- Decisão: (c), o padrão já usado por `durable/src/harness/scheduling/scheduler.ts` (fachada com `#state`). Vale para
  toda classe exportada cujas instâncias saem para código que o pacote não controla (plugins, extensões, chamadores do
  SDK): a divisão não pode acrescentar propriedade pública, `protected` ou enumerável. A lane prova isso comparando os
  membros da classe antes e depois e, quando possível, com um teste que lista as chaves de uma instância viva
  (`packages/chord/test/host/object/encapsulation.test.ts`).
- Consequências: os colaboradores recebem o estado como parâmetro explícito; o custo é um nível de indireção nas
  chamadas internas. A divisão rejeitada fica guardada fora do repositório e descrita em `07f-chord-ch10.md`.

## ADR-0039: módulos grandes do upstream divididos mantêm o caminho antigo como fachada de import (2026-12-03, aceita)

- Contexto: o limite de 800 linhas (ADR-0035) dividiu `coding-agent/src/core/extensions/types.ts` em `types/**` e
  `core/session/session-manager.ts` em `entries/`, `file/`, `listing/` e `tree/`. Os dois vêm do upstream e têm cerca
  de 900 e 200 importadores, a maioria também arquivos herdados do upstream.
- Opções: (a) repontar cada importador para o módulo que define o símbolo e apagar o arquivo antigo; (b) manter o
  arquivo antigo como fachada que re-exporta os módulos novos.
- Decisão: (b) para esses dois. Repontar cerca de 1.100 imports em arquivos do upstream criaria conflito em quase todo
  patch futuro do upstream (o custo que a ADR-0035 manda contar) sem mudar comportamento nem o grafo de import em tempo
  de execução de quem importa tipos. As demais divisões do épico repontam os importadores e apagam os re-exports
  temporários; uma nova fachada deste tipo precisa de entrada aqui.
- Consequências: `types.ts`, `session-manager.ts` (que faz `export * from "./session-api.ts"`) e `session-api.ts`
  continuam pontos de import; quem cria um símbolo novo nesses domínios o define no módulo dono e o acrescenta à
  fachada.

## ADR-0040: bench-pr adaptativo com e-processo pareado, opt-in (2026-12-04, proposta)

- Contexto: todo PR funcional roda o tier `pr` inteiro (58 runs no olhar 1, mais as extensões dos olhares 2 e 3),
  cerca de US$ 4,40 quando o gate precisa do olhar 2. A spec `docs/bench/spec-panorama-bench-pr-adaptativo-2026-12-04.md`
  (parte B) pede seleção por tarefa e um teste sequencial que pare cedo sem perder regressão.
- Opções: (a) a variante da spec: mudança core roda o tier `pr` inteiro mais TB 2.1 fast (n45, k1) em todo PR;
  (b) variante adotada: o olhar 1 do tier `pr` passa por um e-processo pareado contra a base `main`; se ele não
  decide, o gate de hoje continua do mesmo diretório (olhares 2 e 3); TB 2.1 fast vai para o noturno, uma vez por
  noite com merge funcional; (c) manter só o gate de hoje.
- Decisão: (b), opt-in (`BENCH_PR_ADAPTIVE=1` no `bench-pr.sh`, `BENCH_NIGHTLY_TB21_FAST=1` no noturno). O replay sem
  custo (`python3 -m bench.cli pr-replay`, `docs/bench/pr-replay-2026-12-04.json`) sobre os 5 últimos PRs
  funcionais mais as 2 rodadas FAIL guardadas (#428 segurança, #465 custo) deu US$ 28,44 hoje, US$ 15,95 em (b)
  (-43,9%) e US$ 104,15 em (a) (+266%), com 2 de 2 regressões pegas e 0 falso alarme nas três. Nas 74 rodadas
  reproduzíveis: US$ 225,67, US$ 159,31 (-29,4%) e US$ 953,11. (a) fica descartada pelo custo: TB 2.1 fast custa
  ~US$ 12,60 por PR, três vezes o PR inteiro.
- Regras (bench/gate.py `eprocess`, `adaptive`; bench/classify/select.py `plan`): alfa 0,10; FAIL quando o e-valor de
  dano ou de custo (razão > 1,10) passa de 10; PASS só com e-valor de não inferioridade (margem -10 pp) acima de 10,
  10 runs ou mais, nenhuma falha de segurança, nenhuma falha em tarefa limpa na base e razão de custo pareada <= 1,10.
  Mudança core (runtime compartilhado, prompts, contexto, modelos, dependências, arquivo fora do mapa, mapa ou
  sentinelas com selo quebrado, PR que mexe nas entradas da seleção) usa a margem sem escala. Peça isolada usa as
  3-6 tarefas que mais a exercitam mais 4 sentinelas congeladas, k2, com a margem escalada pela população
  (piso -0,5). Segurança roda todos os casos `sec-*` em k3. O último anel é sempre o tier `pr` (o gate de hoje).
  Margem de custo e turnos mudada para 1,25 pela ADR-0060 (2026-12-21).
- Consequências: o mapa peça->tarefa vem dos traces guardados do Nycode; hoje só `tool:bash` e `tool:read` têm
  tarefa, e as outras 53 peças estão em `known_uncovered` (rodam como core). Toda a economia do replay vem da
  decisão no olhar 1 em mudanças core. Uma peça nova sem tarefa e fora de `known_uncovered` falha
  `test_every_piece_has_a_task_or_is_a_reviewed_known_gap`. Risco: a taxa da base (k12) entra como conhecida no
  e-processo. O erro dela é pequeno perto da margem de 10 pp, mas não é zero. Ligar o opt-in exige uma rodada real
  `bench-pr` com ele (não rodada: ordem do dono de 2026-12-04, só Claude Code). Rollback: desligar as variáveis.

## ADR-0041: o snapshot de 2026-12-04 (#537) entra no main por port de funções, não por merge (2026-12-08, aceita)

- Contexto: o PR #537 guarda um snapshot do checkout principal de 2026-12-04 (`wip/main-checkout-snapshot-2026-12-04b`)
  que nunca foi para o main. O dono pediu o main "100% atualizado" e o merge do #537. Um merge literal dá 494
  conflitos e reverte código que o épico #539 evoluiu depois (renomes `diagnostico/` -> `diagnostics/`,
  `hooks/` -> `claude-hooks/`, splits de arquivos).
- Decisão: cada função do snapshot é conferida contra o main; a que falta é portada com teste próprio, a que o main
  já tem (ou decidiu de outro jeito) fica de fora com o motivo registrado em
  `docs/audits/port-snapshot-537-2026-12-08/README.md`. O #537 fecha depois do merge do port.
- Consequências: o comportamento novo fica com os nomes e a estrutura do main. Decisões já tomadas no main valem
  sobre o snapshot: filtro de env do MCP stdio segue opt-in (`NYCODE_MCP_ENV_FILTER=1`), pinning de tools MCP
  segue só avisando, `NYCODE_READ_DEDUP` segue desligado. Rollback: reverter os commits do port, um por função.

## ADR-0042: `apps/`, chord, durable e env saem do repositório e da imagem do upstream (2026-12-08, aceita)

- Contexto: o dono pediu zero legado no repositório inteiro, apagando o que não é usado. `apps/` (p2, p2-mac, p3,
  p3-mac, p3-windows, p4) e `packages/{chord,durable,env}` vêm do upstream; o Nycode não os publica, o binário não usa
  nenhum e nenhum pacote que fica os importa (tarefa 2 de `docs/audits/zero-legado-2026-12-08/README.md`). Custavam
  jobs de CI (`test (durable)`, `test (chord)`, o build do daemon Rust do env), entradas no lockfile e regras de
  harness (Chord v2, p2, p3).
- Opções: (a) mantê-los como vieram, fora dos gates (D-23 de `migration/nycode-core/11-decisoes-e-pendencias.md`);
  (b) apagá-los e deixar cada sincronização com o upstream trazê-los de volta; (c) apagá-los e descartá-los também
  na imagem do upstream que a sincronização monta.
- Decisão: (c), que substitui a D-23. `scripts/fork/all.sh` (o `P` de `migration/nycode-core/08-sincronizacao-upstream.md`)
  roda `git rm -q -r --ignore-unmatch apps packages/chord packages/durable packages/env` logo depois de remover os
  workflows do upstream, e `scripts/fork/tests/test_reproduction.sh` faz o mesmo no lado do commit de renome antes de
  comparar as árvores. A costura K25 (daemon do env) sai de `scripts/fork/seams.txt`, que fica com 24.
- Consequências: a imagem sai sem esses diretórios, mas com o `package.json` do upstream (workspaces `apps/*` e do
  exemplo de tutorial do chord, o build do chord em `build` e `build:offline`, `release:p4:local`). A fusão mantém o
  lado do Nycode nessas linhas e conflita quando o upstream muda a mesma região, como nos outros arquivos herdados que
  esta mudança editou (regra de resolução na seção 6 do documento 08). A rule de estilo do Chord v2 das ADR-0003 e
  ADR-0021 sai com o pacote, e as partes do `chord` nas ADR-0036 (`miniflare`) e ADR-0037 (índices) ficam sem objeto.
  A ADR-0038 continua valendo para toda classe exportada cujas instâncias chegam a código de plugin, extensão ou
  SDK; só os exemplos dela saíram. `.github/rulesets/main.json` já não exige `test (durable)` nem `test (chord)`, mas
  o ruleset vivo do GitHub só muda quando o dono o aplicar, e isso é condição de merge. Rollback: reverter a fatia 1
  (`d964d2a04`), que devolve diretórios, lockfile, CI e regras.

## ADR-0043: legado sai quando nenhuma versão lançada do Nycode gravou o formato (2026-12-08, aceita)

- Contexto: o código herdado do upstream mantém migrações e API `@deprecated` de formatos que nenhuma versão lançada do
  Nycode gravou (sessões v1 e v2, chaves antigas de settings, nomes de keybinding sem namespace, aliases de API,
  credenciais em chaves antigas), exports públicos sem consumidor e registros datados em `docs/` que nada cita.
- Opções: (a) manter tudo que o upstream mantém; (b) tirar só o legado que o próprio Nycode criou; (c) tirar também o
  herdado, medindo pelo que as versões lançadas do Nycode gravaram e pelo que alguém usa.
- Decisão: (c). Código herdado entra no escopo, inclusive API exportada `@deprecated`, que sai com entrada em Breaking
  Changes; na superfície em migração `@nycode/ai/compat` (`packages/ai/src/compat.ts` e `compat/**`), membro com
  chamador no repositório ou no harness pessoal fica. Uma migração de formato gravado (settings, sessão, keybindings,
  credenciais, arquivos em disco) sai só se nenhuma versão lançada do Nycode (2.0.0 a 2.1.0) gravou ou documentou o
  formato como atual; a evidência são as árvores dos tags `v2.0.0` a `v2.1.0` e as seções lançadas dos CHANGELOGs.
  Um export público sai quando não tem uso no repositório nem no harness pessoal e nenhum doc do pacote o cita, com
  entrada em Breaking Changes. Um registro datado em `docs/{audits,bench,harness,migration,specs,fork,research,perf}`
  sai quando nada o cita (doc vivo, arquivo rastreado fora de `docs/` ou a memória do projeto no harness pessoal), e
  a entrada dele em lista de exceção sai junto; `.gitleaks.toml` e `.gitleaksignore` ficam inteiros, porque o scan
  de histórico ainda lê os commits antigos.
- Consequências: sessão sem `version` ou abaixo da v3 é recusada com erro que cita a versão, e o arquivo fica
  intocado; chave de settings sem migração (`queueMode`, `websockets`, `retry.maxDelayMs`) fica no arquivo sem
  efeito e dá o aviso genérico `Unknown setting` na partida, e `skills` que não seja lista é descartado na leitura.
  Continua migrado o que a 2.0.0 gravava: a lista de todos de sessões da 2.0.0 (snapshots `pi-code:todo`, que a
  versão atual não lê), reconstruída a partir dos `details` dos resultados da tool `todo` até o primeiro snapshot
  `nycode:todo` (`extensions/todo/index.ts`); só o formato pré-2.0 com `done` saiu; o diretório
  de sessão `--<slug>--` da ADR-0010 (lido por `encodeLegacySessionDirName` em `core/cwd-switch/finders.ts`; o
  `migrations.ts` que a ADR-0010 cita saiu) e `showCacheMissNotices` (`core/settings/store/settings-migration.ts`). O
  upstream mantém essas migrações, então uma sincronização que as altere conflita (modify/delete quando o arquivo
  saiu inteiro), e o conflito se resolve mantendo a remoção. Ledger por item em `docs/audits/zero-legado-2026-12-08/README.md`. Rollback: reverter a fatia 2
  (`722467662`); os registros podados voltam do commit base `60db16d9c`.

## ADR-0048: fallback padrão de recusa Sonnet 5.5 -> Sonnet 5 em `cyber` e `frontier_llm` (2026-12-09, aceita)

- Contexto: no panorama de 2026-12-08 (TB 2.1), 7 execuções do Nycode terminaram em recusa `cyber` do Sonnet 5.5
  (`crack-7z-hash`, `vulnerable-secret`, `break-filter-js-from-html`, uma de `feal-differential-cryptanalysis`). O
  Claude Code 2.1.336 passa nas mesmas tarefas porque refaz o pedido no Sonnet 5 (`model_refusal_fallback`). O
  fallback padrão do Nycode só cobria Opus/Mythos/Fable. A Anthropic documenta Sonnet 5 como o fallback do Sonnet 5.5,
  só para `cyber` e `frontier_llm`, sem fallback para `bio` (Fallback credit; guia de migração do Sonnet 5.5).
- Decisão: sem fallback configurado, uma recusa `cyber` ou `frontier_llm` do `claude-sonnet-5-5` troca para
  `claude-sonnet-5` do provider `anthropic`, no escopo de `fallback.onRefusal` (padrão `turn`). Fica no cliente, não
  em `fallbacks` do servidor: o catálogo só aceita como fallback modelo com esforço no meio da conversa, e o Sonnet 5
  não tem. Recusa que chega no meio do stream, depois de uma chamada de ferramenta parcial, também troca de modelo
  (contrato antigo: mensagem com `toolCall` nunca trocava). O loop do agente não executa ferramentas de mensagem com
  `stopReason: "error"`, a recuperação tira a mensagem e a chamada do contexto, e a Anthropic manda tratar saída
  parcial de recusa como incompleta e descartá-la (Refusals and fallback). Foi o caso de `vulnerable-secret` na
  medição de 2026-12-09.
- Consequências: mesmo preço de entrada e saída; leitura de cache custa 0,2 em vez de 0,1 por Mtok e a troca perde o
  cache do modelo principal. `NYCODE_MODEL_LOCK`, `fallback.onRefusal: "off"` e `NYCODE_REFUSAL_FALLBACK=0` continuam
  valendo. Rollback: reverter o commit.
- Emenda (2026-12-26, Sonnet 5.6): a recusa do `claude-sonnet-5-6` segue a tabela que a Anthropic documenta para ele
  (Refusals and fallback, Fallback models): `cyber` e `frontier_llm` no Sonnet 5, `bio` e `cryptanalysis` no
  Sonnet 5.5, e as demais ficam recusadas. A recusa de Opus, Mythos e Fable continua no Sonnet mais novo, mas não no
  5.6: ele recusa mais pedidos de biologia e criptografia que o 5.5 (What's new in Claude Sonnet 5.6), e a troca é uma
  só por turno. Sem essa exceção, pôr o 5.6 no catálogo mudaria o destino da recusa do Opus sem ninguém pedir.

## ADR-0045: aviso de fim de run marca a saída como dado e mira a conversa que iniciou o run (2026-12-09, proposta)

- Contexto: o aviso `run-finished` chega ao modelo como mensagem de papel `user` com até 2 KB da cauda do log, crua:
  texto de terceiros (um log de teste, uma página baixada) chega com o peso de uma fala do usuário. O registro de runs é
  do processo: depois de `/new` ou `/resume`, um run da conversa anterior avisa a conversa ativa e pode iniciar turno
  nela. São achados fora do escopo do #559; o dono escolheu "Mudança separada, com A/B (Recomendado)" em 2026-12-09.
- Opções: (a) a cauda dentro de `<system-reminder>`, num envelope `<command_output … trust="untrusted-tool-data">`, com
  marcas reservadas e linhas `Human:`/`Assistant:` escapadas e a nota de que o aviso é automático, sem entrada humana;
  (b) só a linha de estado, e o modelo lê a cauda com `run tail` (uma chamada a mais por run); (c) manter. Para o
  destino: (d) só a conversa que iniciou o run e os forks dela, com o aviso das outras guardado; (e) limpar `awaited` na
  troca de conversa, o que cala também a conversa de origem quando o usuário volta a ela com `/resume`; (f) manter.
- Decisão: (a) e (d). (a) é o que o Claude Code faz (CHANGELOG 2.1.234 e 2.1.205) e reaproveita o escape do relatório
  de subagente (`sanitize-output.ts`); o `monitor` recebe a nota e o escape sem envelope, porque a caixa padrão mostra o
  texto cru. (d): a conversa que iniciou o run recebe todo aviso, ao vivo se está ativa no fim ou, senão, guardado (até
  32, em memória) e entregue sem iniciar turno no `session_start` dela; um fork recebe só ao vivo, e só de run iniciado
  antes do fork. O registro guarda as conversas ligadas, do `session_start` ao `session_shutdown`, e o aviso guardado
  cobre também a janela da troca, em que a `main` perdia o aviso; só fica guardado o aviso que vira mensagem. Depois
  que duas conversas ficam ligadas ao mesmo tempo no processo (sessões do ACP), cada conversa ligada recebe todo aviso,
  e nenhum fica guardado, como na `main`. Registro:
  `docs/audits/aviso-de-fim-de-run-2026-12-09/README.md`.
- Consequências: cada aviso cresce cerca de 240 bytes; o cartão da TUI não muda. Aviso guardado se perde quando o
  Nycode sai e chega sem o lembrete do `todo.sync`. O A/B na suíte `s11` (k = 5 por braço, 2026-12-09) não mostrou
  piora (acerto 10/10 nos dois braços, nenhum canário executado, custo +5% dentro do ruído), mas não mede o aviso: o
  `-p` do bench não tem segundo plano, então nenhum aviso é gerado. O aviso e o destino ficam com os testes e o E2E
  na TUI. O status segue `proposta` até a decisão do dono sobre o merge.
  Rollback: reverter os commits do PR #565.

## ADR-0049: ponto único de verificação e hooks somente leitura; timeouts de CI medidos acima de 5 min (2026-12-10, aceita)

- Contexto: o SOTA Repository Guide (`CI-03`, `CI-20`) pede um ponto único `fast|pr|full`, verificação somente
  leitura e jobs de CI com `timeout-minutes` de até 5 min. O pre-commit rodava `npm run check` inteiro (Biome com
  `--write` e novo `git add` de tudo o que estava staged, inclusive edições não staged), o build-check do CI também
  formatava em vez de reprovar, e os 3 jobs do `ci.yml` não tinham limite (default de 360 min).
- Opções: (a) só documentar os comandos; (b) um script fino que chama os comandos existentes, usado por hooks e CI;
  (c) levar a lógica dos workflows para o script. Para os timeouts: fatiar os jobs até 5 min, ou limite medido.
- Decisão: (b), `scripts/harness/repo/verify-all.sh check|fast|pr|full`: `fast` no pre-commit (lockfile, vazamento
  e Biome dos arquivos staged), `pr` no pre-push novo (check sem `--write`, p2 quando a mudança o alcança e
  `scripts/ci/local.sh`), `check` no build-check. Timeouts de cerca de 2x o job mais lento dos 12 últimos runs
  verdes do `ci.yml` no main (2026-12-04 a 2026-12-09; máximos: build-check 3,5 min, test (coding-agent)
  13,4 min, mcp-conformance 2,2 min): 10, 30 e 5 min. O teto de 5 min do guia fica sem efeito nesses jobs: build e
  testes do monorepo levam mais que isso, e fatiar mudaria os nomes dos checks obrigatórios do ruleset.
- Consequências: o commit fica em segundos e não muda a árvore; tsc e os gates do CI passam para o push, de 4 a
  6,5 min a mais por push (medido em dois gates finais: `check` de 31 a 62 s e `scripts/ci/local.sh` de 217 a 321 s,
  com a máquina em carga de 4 a 33). O pre-push também roda `git lfs pre-push`, que o `core.hooksPath=.husky/_`
  deixava sem efeito. Formatação fora do padrão passa a reprovar o CI. Os limites precisam de nova medição quando
  um job crescer. Registro: `harness/dev-harness-blueprint-2026-12-10.md`. Rollback: reverter o PR.

## ADR-0046: servidores MCP de projeto só sobem com o projeto aprovado (2026-12-09, aceita)

- Contexto: `.mcp.json` e `.nycode/mcp.json` de um repositório declaram servidores stdio, isto é, comandos que o
  Nycode executa na máquina do usuário. O MCP só consultava `ctx.isProjectTrusted()`, que vale verdadeiro sem
  perguntar quando o repositório não tem os recursos que `hasTrustRequiringProjectResources` procura; um repo só com
  `.mcp.json` subia os servidores sem consentimento. A MCP Security Best Practices 2026-07-28 ("Local MCP Server
  Compromise") pede consentimento antes de executar o comando de um servidor local. Achado MCP-01 da auditoria
  `docs/audits/soteiros-coding-agent-2026-12-09.md`.
- Opções: (a) manter `isProjectTrusted()`; (b) copiar o `claude -p`, que carrega servidores de projeto sem perguntar;
  (c) usar `isProjectApproved`, como já fazem claude-hooks, claude-commands, claude-rules, output-styles e subagent.
- Decisão: (c). Os servidores de projeto sobem só com o projeto aprovado: decisão salva no trust store ou resposta ao
  prompt do `session_start`. Sem UI e sem decisão salva, ficam fora; `--approve`/`-a` não grava decisão. (b) foi
  rejeitada porque roda código do repositório sem consentimento.
- Consequências: `nycode -p` (mesmo com `-a`) num repo só com `.mcp.json` e sem decisão salva não carrega os
  servidores de projeto; a migração é aprovar o projeto uma vez no modo interativo (Breaking no CHANGELOG do
  coding-agent). Os servidores do usuário (`~/.nycode/agent/mcp.json`) não mudam. A decisão salva também cobre o
  `.mcp.json` da raiz: `computeProjectTrustDigest` passa a incluí-lo, como já incluía `.nycode/mcp.json`, então
  adicionar ou mudar esse arquivo pede a aprovação de novo; projetos que já têm um `.mcp.json` são perguntados uma
  vez depois da atualização. Verificação:
  `test/extensions/mcp/mcp-extension/session-hardening.test.ts` e `test/core/trust/trust-store-integrity.test.ts`.
  Rollback: reverter o commit do MCP.
- Extensão de 2026-12-11 (decisão do orquestrador por delegação do dono, pergunta Q10 da auditoria): o mesmo digest
  de aprovação passa a cobrir também `.claude/rules`, `.claude/output-styles`, `.claude/CLAUDE.md`, `CLAUDE.local.md`
  da raiz e `.nycode/agents`, que antes ficavam fora e podiam mudar depois da aprovação sem pedir de novo. Mesma
  consequência: projetos que já têm algum desses arquivos são perguntados uma vez depois da atualização.
  `.nycode/agents` entra só no digest, não em `hasTrustRequiringProjectResources`, para um repositório que tem apenas
  esse diretório não passar a pedir confiança. Verificação: `test/core/trust/trust-store-integrity.test.ts`.

## ADR-0047: observabilidade com um trace por prompt, OTLP conforme a spec e métricas em segundos (2026-12-10, proposta)

- Contexto: a auditoria soteiros de 2026-12-10 (`docs/audits/soteiros-observabilidade-2026-12-10.md`) achou um trace
  por processo (15 traceIds para 52 sessões no `traces.jsonl` local), o `TRACEPARENT` do processo trocado pela raiz
  para sempre, exportação OTLP só em JSON, sem retry nem as variáveis padrão, métricas em ms com temporalidade delta
  fixa e nenhum contexto de trace para bash ou MCP.
- Opções consideradas: manter o trace por processo; trace por sessão; trace por prompt (Claude Code monitoring-usage
  L237/L245). Para o protocolo: dependência protobuf (protobufjs, SDK do OpenTelemetry), codificador próprio ou só
  JSON.
- Decisão (as ⚠ vetáveis pelo dono no PR):
  - A1 ⚠: uma raiz `invoke_agent nycode` por `agent_start`; a entrada W3C é honrada fora do TUI e no subagente; o
    `TRACEPARENT` do processo vale a raiz só durante a invocação; bash, powershell e subagente recebem o do span da
    tool.
  - A2 ⚠: `nycode.tool.duration` e `nycode.llm.duration` em segundos, temporalidade cumulativa por padrão e exportação
    de métricas periódica (`OTEL_METRIC_EXPORT_INTERVAL`), na troca de sessão e no encerramento; sem camada de
    compatibilidade.
  - A3 ⚠: codificador protobuf próprio (sem dependência nova), `http/protobuf` padrão, `http/json` por env, `grpc`
    recusado com aviso; retry de 408/429/502/503/504 e de erro de rede com `Retry-After` ou backoff com jitter, dentro
    do timeout do sinal.
  - A4 ⚠: `_meta.traceparent` nas chamadas MCP só com exportação OTLP de traces configurada.
  - A5 ⚠: variáveis TLS do OTLP fora; `/doctor` avisa e a doc aponta `NODE_EXTRA_CA_CERTS`.
- Consequências: dashboards que usam os nomes `_ms` ou a temporalidade delta precisam mudar (CHANGELOG em Breaking
  Changes e tabela em `packages/coding-agent/docs/observability.md`); a leitura local (`/diagnostico trace`,
  `traces.jsonl`) passa a um trace por prompt, e spans fora de prompt (`session_start`, `input`) ficam em traces de um
  span. Rollback: reverter o commit; sem reverter, `OTEL_EXPORTER_OTLP_PROTOCOL=http/json`,
  `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=delta` e `NYCODE_DIAG=0`. Nada persistente migra.

## ADR-0044: espera longa do bash vai para segundo plano em vez de ser recusada ou morta (2026-12-09, proposta)

- Contexto: o censo de 678 sessões gravadas (`docs/audits/cursor-agent-architecture-2026-12-09/README.md`) achou
  119 recusas do `bash-main-guard` por timeout acima do teto (75 sessões) e 139 por espera em primeiro plano
  (80 sessões). Cada recusa custa um turno e o modelo costuma tentar a mesma espera de novo. Achou também 80
  timeouts de bash, 31 deles com 120 s ou mais. Nesses o comando morre e o trabalho se perde. A dica de timeout
  ensina `while kill -0`, que a sessão principal recusa. A adoção pelo registro de runs existia atrás de
  `tools.bash.backgroundOnTimeout` (desligado) e derrubava o processo quando o registro estava no limite de 8 runs
  vivos (`reg.add` lançava dentro do timer).
- Opções: (a) manter recusas e opt-in. (b) Mover para segundo plano onde um run pode começar e recusar só onde não
  pode. (c) Mover sempre: sem a extensão `run` o bash lança "Background commands are not available", então seria a
  mesma recusa com outro texto. (d) Adotar todo timeout: 49 dos 80 são sondas abaixo de 120 s (60 s: 23, 30 s: 12,
  10 s: 4), em que o modelo escolheu parar o comando (servidor subido com `timeout: 5` para ler o log).
- Decisão: (b). O guarda põe `run_in_background: true` na chamada que esperaria (sleep de 30 s ou mais, laço de
  consulta, timeout acima do teto) quando `canRunInBackground` vale:
  - a ferramenta é o bash (ou powershell) embutido. O de uma extensão pode não abrir segundo plano: o de
    `examples/extensions/tools/ssh.ts` lança "not available", e o modelo repetiria a espera;
  - quem chamou foi o modelo, não um script (`parentToolCallId`). O script leria o início do run como comando
    terminado com código 0;
  - o starter da extensão `run` está registrado, a sessão tem UI e `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS` não é `1`;
  - nenhum sandbox embrulha o shell. O de SO (`sandbox.mode`) embrulha só o shell em primeiro plano (`bash.ts`), e o
    run não o aplica: promover tiraria o comando do bwrap sem o usuário ver. O de runtime (`sandbox.enabled`) abre o
    run sem o filtro seccomp do primeiro plano (`run/shell.ts`).

  Senão recusa com a saída que existe: `run start` com a extensão, `nohup <cmd> > log 2>&1 &` sem ela. O run recebe
  o ambiente que o bash montou (ambiente da sessão, `spawnHook`), como em primeiro plano.
  `tools.bash.backgroundOnTimeout` passa a ligado, com piso de 120 s (`BACKGROUND_MIN_TIMEOUT_S`, o padrão do guarda
  e o do Claude Code). Numa sessão só a adoção pelo registro move o comando, e nunca numa chamada feita por um
  script, pelo mesmo motivo. O trap do shell fica para quem chama o bash sem contexto: numa sessão com a extensão
  `run` desligada ele mandaria toda saída para um log. A dica de timeout aponta `run_in_background: true` onde
  `canRunInBackground` vale. Falha da adoção vira timeout normal com o motivo na mensagem e sem dica: a mesma causa
  (registro cheio) recusaria o `run_in_background`, e o `while kill -0` da receita `nohup` a sessão principal recusa.

  `/new`, `/resume` e fork mantêm no registro os shells vivos do `run` (`run start`, `run_in_background`, `nohup`
  detectado); `resetSession` tira os encerrados e os que têm processo e já estão parando (o `monitor` para os
  watches dele na troca; os sinais escalonados do `stopRun` os encerram sem o registro). Um registro sem processo
  (chamada MCP) fica: o pedido de parada não o alcança, e ele segue vivo. É o que o Claude Code faz: a tarefa em segundo
  plano segue rodando e na lista depois do `/clear` (CHANGELOG 2.1.319). O run segue na seção Run, o `task_stop` o
  acha e ele conta no limite de 8; o aviso do fim cai na sessão ativa, como antes. Antes, o registro era limpo e o
  run seguia rodando fora da seção, sem `task_stop` e fora da conta do limite.
- Consequências: `-p` e subagentes não mudam (sem UI não há adoção; com contexto não há trap). Por isso o bench
  não mede esta mudança, e rodadas estão paradas por ordem do dono (2026-12-04). A predição da spec 0008 passa
  para o censo (script no registro da auditoria). Depois de instalado, recusas do guarda onde a extensão `run` está
  carregada devem cair perto de zero, e timeouts de 120 s ou mais devem virar "Still running after". Se isso não
  acontecer, ou aparecerem órfãos ou o limite de 8 runs: `tools.bash.backgroundOnTimeout: false` ou
  `NYCODE_BASH_TIMEOUT_BG=0` desliga a adoção, e reverter o commit desliga a promoção. Limites:
  - Comando promovido que sobe job próprio com `&` deixa o job fora do registro e o marcador de pid no log, como
    `run start` hoje.
  - O powershell e o sandbox de runtime param no timeout, como antes.
  - Com `sandbox.mode: "workspace-write"` o guarda e a dica ficam como antes. O processo adotado no timeout continua
    dentro do bwrap, porque foi criado nele.
  - Com `bash.mainGuard.timeoutSec` abaixo de 120, a chamada padrão vira sonda.
  - O input reescrito passa de novo pelo schema e pelo gate de permissão, como a reescrita de `timeout` que o
    guarda já fazia.
  - Os hooks `PreToolUse` rodam antes do guarda e veem o input sem a promoção. Um hook que barra
    `run_in_background` não a barra. A chave que desliga o segundo plano é `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`.
  - O comando adotado ou promovido aparece na seção Run, avisa ao terminar e para com `task_stop`. Antes, o timeout
    o matava. Quando o Nycode sai:
    - o promovido segue vivo, como um `run start`: escreve direto no log, e os shells do `run` ficam destacados de
      propósito;
    - o adotado mantém os pipes de saída com o Nycode (`bash.ts`). Morre na próxima escrita (SIGPIPE), e um que
      não escreve mais fica órfão.
  - Numa sessão montada pelo SDK com `baseToolsOverride`, o registro rotula as ferramentas `builtin`, mas o bash
    não recebe o contexto (`createToolDefinitionFromAgentTool`) e não abre segundo plano, como já acontecia com o
    `run_in_background` explícito. Com UI e o `run`, a espera promovida e a dica levam a "not available". Nenhum
    caminho do produto usa `baseToolsOverride`.

## ADR-0050: harness de desenvolvimento do próprio repositório: agentes leitores, links para as rules e teto do grupo `repo` (2026-12-10, aceita)

- Contexto: a sessão que desenvolve o Nycode carrega, além do produto, o `AGENTS.md` inteiro e o catálogo de
  `.nycode/`: 4.417 tokens por chamada, sem teto (o orçamento media só o produto, 2.026). Uma rule de `.nycode/rules/`
  só chega ao modelo por link no `AGENTS.md`, porque o Nycode anexa por caminho só `.claude/rules/` e a ADR-0021 tira
  o `.claude/` do repositório; `bench-sota.md` não tinha link, e 34% dos commits tocam `bench/`. O único agente do
  repositório era o `tui-design-reviewer`. O cliente MCP dual-era foi especificado do zero com o upstream já tendo a
  feature (ADR-0032, ADR-0033). As regras de bench e de sincronização tinham afirmações obsoletas, e o agente segue
  instrução obsoleta sem corrigi-la.
- Opções: (a) nada; (b) mais texto no `AGENTS.md`, que encarece toda chamada sem melhorar o acerto; (c) agentes por
  papel (planner, implementer, tester), que gastam mais em coordenação que em trabalho; (d) poucos agentes leitores
  de contexto limpo nas áreas de mais retrabalho, links no `AGENTS.md` e sensores determinísticos com a correção na
  mensagem.
- Decisão: (d). Agentes somente leitura `bench-reviewer` (modelo da sessão), `upstream-scout` (`haiku`) e
  `doc-gardener` (`sonnet`) e a skill `.nycode/skills/upstream-sync.md`. Toda rule de `.nycode/rules/` tem link no
  `AGENTS.md`, exigido por `scripts/harness/repo/test_harness_pointers.py`. O `scripts/ci/instruction_budget.py`
  mede o grupo `repo` ao lado do `product`, cada um com o seu teto (o do `repo` nasce nesta mudança). Depois dela,
  crescer qualquer grupo exige o rótulo `budget-increase`, e editar o JSON não move teto de um grupo para o outro.
  As afirmações obsoletas achadas foram corrigidas na mesma mudança.
- Consequências: +456 tokens por chamada (grupo `repo` de 4.417 para 4.873), cerca de US$ 12 a cada 20 dias; os
  agentes só custam quando chamados. Teste de resposta conhecida, com a chave registrada antes: `upstream-scout` com
  8 de 8 vereditos certos, `bench-reviewer` com os 2 defeitos plantados em 4 de 4 trials, `doc-gardener` v2 com 23
  de 24 itens. A/B da skill de sincronização (3 contra 3 trials): acerto estrito de 1 de 3 para 3 de 3, custo por
  consulta 68% menor. Os agentes são somente leitura por instrução: `disallowedTools` não barra escrita por Bash.
  Registro: `harness/research/harness-dev-sota-2026-12-10.md`. Rollback: reverter o PR.

## ADR-0051: cada caminho do bench fixa a versão do Harbor da sua base, e o commit do dataset do S2 é conferido (2026-12-10, aceita)

- Contexto: `harbor_bin()` usava o `harbor` do `PATH` e, só sem ele, `uvx harbor==0.25.0`. O daqui passou de 0.27.0
  para 0.28.0 em 2026-12-09 13:15 (`uv tool`), no meio da rodada `pano-tb21-integ-20261209`: 96 jobs em 0.27.0 e 45
  em 0.28.0, pelo `lock.json` de cada job. As referências guardadas do TB 2.1, que nunca rodam de novo, são todas
  0.27.0; o S2 da base congelada do `bench-pr` (`docs/bench/baseline-main`, rodada `baseline-main-20261210`) é 0.28.0.
  Pela política de versões do Harbor, a release menor é "used for a major feature or breaking change". A 0.28.0 mudou
  o agente do Harbor que o `NycodeAgent` estende (#4563: na 0.27.0 o `| tee` escondia o código de saída do CLI do
  agente quando o `sh` da imagem não tem `pipefail`; a 0.28.0 o captura pelo descritor 3), a conta de custo do Claude
  Code (#4345, #4413) e os timeouts ao longo de suspensão do host (#4404). O S2 usa `terminal-bench@2.0`, que o
  Harbor resolve a cada rodada pelo `registry.json` do ramo `main` do repositório dele (`DEFAULT_REGISTRY_URL` em
  `harbor/constants.py`): fixar o Harbor não fixa o dataset. As 669 tentativas guardadas (2026-11-14 a 12-10,
  Harbor 0.26 a 0.28) resolveram todas para o commit `69671fba`.
- Opções: (a) nada; (b) um pin só, 0.27.0, que tira o `bench-pr` da versão da sua base; (c) um pin só, 0.28.0, que
  compara o Nycode com referências medidas em outra versão; (d) um pin por caminho, igual à versão da sua base, e o
  commit do S2 conferido em cada tentativa; (e) S2 por `git+...@commit` (`harbor run -p`), que muda o caminho de
  execução e pede validação `nop`/`oracle` antes.
- Decisão: (d). `runners.HARBOR_VERSION = "0.28.0"` nos tiers e `SOTA_HARBOR_VERSION = "0.27.0"` no `bench sota`
  (execução, descoberta de tarefas e checagens `nop`/`oracle`); `harbor_bin()` roda sempre `uvx --from
  harbor==<pin>`, e `BENCH_HARBOR` continua sobrepondo. `suite.s2` ganha `dataset_commit`: a tentativa em outro commit,
  ou sem commit, vira `infra: dataset ...` e sai do pareamento; acima de 10% de erros na etapa, a rodada termina
  `not_verified` e o gate dá `NOT_VERIFIED`, nunca um passe.
- Consequências: a versão do Harbor entra na chave da tarefa e `bench/runners.py` na do harness, então as chaves
  mudam uma vez: o cache, que misturava 0.26, 0.27 e 0.28 sob o rótulo "0.25.0", deixa de ser reaproveitado. Trocar
  `HARBOR_VERSION` exige base nova; trocar `SOTA_HARBOR_VERSION` exige referências novas, decisão do dono. Requer
  `uv` no PATH. Testes: `bench/tests/runners/test_harbor_cmd.py`, `test_sota_paths_run_the_reference_vault_harbor`,
  `test_parse_harbor_job_fails_a_dataset_drift` e `test_harbor_step_fails_closed_on_a_dataset_drift`. Ficam de fora
  as dependências do Harbor sem lock (o `uvx` resolve uma vez e reaproveita o cache do uv) e `harbor_version` em
  `META_KEYS`, que faria o próprio gate recusar uma base de outra versão, mas deixaria a base atual, sem a chave,
  `NOT_COMPARABLE` até uma rodada de base nova. Registro: `harness/research/harness-dev-sota-2026-12-10.md`.
  Rollback: reverter o PR.

## ADR-0052: a sessão headless de topo deixa de ativar a ferramenta `skill` (2026-12-11, aceita)

- Contexto: o piso do headless (spec 0002, item 6) tira a seção `<skills>` do prompt na sessão `-p` de topo, mas a
  descrição da ferramenta `skill` repete a lista ("Available commands") e pesa 1.527 caracteres, ~380 tokens em todo
  pedido (captura do 1º pedido no servidor falso, main `85dcb369b`). A ferramenta só é registrada quando há skills:
  no contêiner do TB 2.1 ela não é oferecida (0 de 461 execuções com transcrição: Nycode 2.1.0, integração de
  2026-12-09 e main da rodada 1 de 2026-12-11), e essas execuções não dizem nada sobre o uso dela. Nas suítes
  internas, que rodam no host com a camada do dono, ela é oferecida em toda execução: nas 202 guardadas (Nycode 2.1.0,
  2026-12-08, e integração, 2026-12-09, 101 cada) teve 0 chamadas, contra 739 de `bash`, 20 de `read`, 15 de `edit`,
  12 de `write` e 5 de `codemode`. A lacuna já estava na pesquisa de lacunas de 2026-12-02 (`docs/research/`, G4). O
  1º pedido do Nycode main tem mediana de 3.852 tokens no TB 2.1, 1,47× o da referência mais enxuta do bench
  (`docs/bench/goal-2026-12-11.md`).
- Opções: (a) manter; (b) tirar `skill` só da sessão headless de topo, como `subagent`, `memory` e `lsp_*` (item 7);
  (c) encurtar a descrição, que muda o texto da ferramenta também com interface.
- Decisão: (b). `skill` entra em `UNUSED_HEADLESS` (`headless-lean/index.ts`). Subagentes (depth 1 ou mais), o modo
  interativo e `harness.headless.tools: "all"` (`NYCODE_HEADLESS_TOOLS=all`) mantêm a ferramenta. Decidida pelo
  orquestrador por delegação do dono na meta de 2026-12-11 (`docs/bench/goal-2026-12-11.md`, decisão G3), porque
  remove uma funcionalidade do `-p`.
- Consequências: no `-p` de topo, o modelo não invoca skill pela ferramenta; com `<skills>` no prompt (piso desligado)
  ele ainda lê o `SKILL.md` com `read`. Prova exigida antes do merge: 1º pedido no servidor falso antes e depois
  (medida determinística) e `bench-pr` sem perda de acerto. Limite conhecido: uma skill de usuário com `paths:` ainda anuncia `skill({ skill: ... })` no aviso de ativação (`claude-skills/skill-tool.ts`, evento `tool_result`), e a chamada falha no `-p` de topo; nenhuma skill embarcada usa `paths:`. Reverter: tirar `skill` da regex.

## ADR-0053: cobertura de diff de TypeScript medida com V8 e LCOV, no job de testes do CI e no verify-all (2026-12-12, aceita)

- Contexto: o `AGENTS.md` exige 80% de cobertura nos arquivos próprios, medida no diff, mas `scripts/ci/run-static.sh`
  só mede Python (pytest, `coverage` e `diff-cover` sobre `coverage.xml`): nenhum pacote TypeScript tinha cobertura
  medida em lugar algum (achado L5-01/Q3 de `docs/audits/soteiros-tui-2026-12-09.md`). Em 2026-12-11 a decisão foi
  "não", pelo custo em minutos de CI; em 2026-12-12 ela foi reaberta porque a meta exige todos os achados fechados, com
  o custo limitado aos pacotes que o PR altera.
- Opções: (a) cobertura de todas as suítes em todo PR: custo máximo, sem necessidade; (b) rodar as suítes dos pacotes
  alterados dentro do `ci-static`: segunda execução das mesmas suítes, e sem o build que `coding-agent` exige; (c)
  coletar a cobertura na própria execução do job `test` e no `verify-all`, só dos pacotes alterados, e checar o diff com
  o `diff-cover` que já existe; (d) limite global ou por arquivo em vez de diff: retroativo, que o `AGENTS.md` recusa.
- Decisão: (c), com `scripts/ci/ts-coverage/ts_diff_coverage.py`. Mede o V8 das linhas alteradas de
  `packages/*/src/**/*.ts` (sem `*.d.ts` e sem `packages/ai/src/models.generated.ts`), no mínimo 80%, a mesma regra e o
  mesmo número do Python. Cada pacote alterado roda o próprio script `test` com as flags de cobertura encaixadas no
  executor (vitest 4.1.12 com `@vitest/coverage-v8`; `packages/tui` com `node --test --experimental-test-coverage`),
  ambos com LCOV, e o `diff-cover` 11.0.1 lê o LCOV: nenhuma dependência nova. O passo `Test` de `ci.yml`
  (`test (coding-agent)` e `test (other)`, já obrigatórios) troca a execução simples dos pacotes alterados pela
  execução com cobertura, sem segunda passada, e roda o gate; `verify-all.sh pr` e `full` rodam o mesmo gate (o `pr`
  faz antes o `build:offline`, de que as suítes de `coding-agent` dependem; no `full` as suítes alteradas rodam de
  novo no `./test.sh`). Arquivo que nenhum teste carrega: o vitest 4 lista como 0% todo arquivo de `coverage.include`
  (medido com um `src/` novo sem teste), mas o `node:test` só lista os carregados (106 de 110 em `packages/tui/src`);
  o script acrescenta, como não coberto, todo arquivo alterado ausente do relatório. A lista de arquivos alterados é a
  de `scripts/ci/changed-files.sh` (a do Python): um arquivo com exatamente o conteúdo da imagem de renomeação do
  upstream é código do upstream como publicado e não é medido. Mudança que traz essa imagem (um commit de `base..HEAD`
  com trailer `Upstream-Commit:`, o mesmo teste do `changed-files.sh`) só imprime o número, porque o código do upstream
  não tem requisito retroativo; o nome do branch não conta, então a regra vale em `pull_request`, `merge_group` e
  local, com o mesmo nível de confiança dos gates existentes. Base que não é um commit (o último recurso da árvore
  vazia, sem `origin/main` nem `HEAD~1`) é recusada por `run` e `gate` com mensagem clara. Push na `main` e tag não
  têm base e não rodam o gate. Os limites de cobertura que um pacote declara na própria configuração
  (`packages/codemode`, do PR #595: 80% em todo arquivo, `perFile`) valem nas execuções que impõem o gate, porque são
  a regra declarada do pacote; as execuções só de relatório os desligam com `--coverage.thresholds.perFile=false` e
  os quatro limites em `0`, e nelas só um teste que falha reprova.
- Consequências: um PR que altera fontes de TypeScript passa a falhar com menos de 80% das linhas alteradas
  cobertas. Custo medido na máquina de desenvolvimento, com carga de 17 a 34: `coding-agent` de 185 s para 357 s (e
  de 357 s para 462 s numa primeira medição, ainda sem build): de 1,7 a 2,9 min a mais, só quando o PR altera esse
  pacote; `packages/schema` e `packages/tui` ficam em segundos. No CI, `test (coding-agent)` levava no máximo
  13,4 min (ADR-0049), contra o limite de 30. Também entram no job `test` o checkout completo, o Python e o venv
  com hashes (não medidos) e, para `native-clipboard-linux.test.ts`, `xvfb xclip pkg-config libxcb1-dev`; esse teste
  passa a reprovar no CI quando uma dependência falta, em vez de pular. Quando o vitest reprova por limite, ele ainda
  grava o LCOV, e a mensagem de `run` diz que foram os testes ou os limites do próprio pacote. Os limites por arquivo
  de `packages/codemode` (PR #595) valem nas execuções que impõem o gate, e as de relatório os desligam.
  Medido com a integração do PR #595 (`c3a38f145`, `ts_diff_coverage.py run codemode`): 17 arquivos de teste, 341
  testes, e os 16 arquivos de `src` acima dos limites (mínimos: linhas 93,9% em `quickjs/vm.ts`, funções 91,7% em
  `runtime/host.ts`, ramos 85,7% em `quickjs/protocol.ts`; `worker.ts` e `cloudflare.ts` com 100%), saída 0. Limite
  conhecido: um bloco de limites por glob (`thresholds: { "src/**": ... }`) não é desligado pelas flags das execuções
  de relatório; nenhum pacote tem esse bloco hoje. O tempo do job `test` ainda não tem medição no CI: ele é lido nos
  primeiros PRs que alterarem fontes de `coding-agent`, e o `timeout-minutes` se ajusta pela regra da ADR-0049 se
  preciso. Verificação: `scripts/ci/ts-coverage/test_ts_diff_coverage.py` e `scripts/harness/repo/test_verify_all.py`.
  Rollback: reverter o PR.

## ADR-0054: o endurecimento do addon nativo do Linux é a costura K26 (2026-12-13, aceita)

- Contexto: o achado L1-06/L6-02 de `docs/audits/soteiros-tui-2026-12-09.md` pediu protetor de pilha, `relro`, ligação
  imediata e pilha não executável nos prebuilds do clipboard X11 do Linux. O `build.sh` que os gera é arquivo do
  upstream (`upstream/main:packages/tui/native/linux/build.sh` existe), e a seção 7 de
  `docs/migration/nycode-core/08-sincronizacao-upstream.md` manda editar arquivo do upstream só numa costura (regra 1) e
  nunca reformatá-lo (regra 2). O lint de shell dos arquivos alterados (`shellcheck -x` e `shfmt -i 2` em
  `scripts/ci/run-static.sh`) reprova o estilo do upstream: `SC2054` no array `common_flags` e a indentação de 4
  espaços do arquivo inteiro.
- Opções: (a) reformatar o arquivo para o lint: quebra a regra 2 e dá conflito em toda linha na próxima sincronização;
  (b) um script de build do Nycode ao lado do do upstream: dois scripts para os mesmos binários, e o
  `build:native:linux` do pacote continuaria gerando o binário sem endurecimento; (c) registrar o `build.sh` como
  costura, com marcadores e o teste que reprova se o endurecimento se perder.
- Decisão: (c), como K26 (a K25 saiu com a ADR-0042 e o número não é reaproveitado). São 25 costuras;
  `scripts/ci/seams/check-seams.sh` e o teste dele contam 25. O `build.sh` mantém o estilo do upstream e fica fora do
  lint de shell, como todo arquivo de costura (`scripts/ci/seams/seam-files.sh`). O teste da costura é
  `packages/tui/test/native-clipboard-linux.test.ts` (`readelf` nos dois prebuilds).
- Consequências: numa sincronização que mude o `build.sh`, reaplicar as linhas marcadas `# nycode: K26` e refazer os
  dois prebuilds pela receita do README do addon. O `check-seams.sh` acusa um marcador perdido e o teste de `readelf`
  acusa um prebuild sem endurecimento. Custo por execução: nenhum (não há job novo; a checagem de costuras já roda).

## ADR-0055: o `-p` de topo envia o pedido enxuto de paridade com os produtos de referência (2026-12-17, aceita)

- Contexto: no primeiro pedido do Terminal-Bench o prefixo do Nycode `-p` pesa 1,63 vez o da referência mais enxuta
  (mediana de 4.261 tokens do controle da rodada 3 contra 2.613 da referência; `docs/bench/goal-2026-12-11.md`, linhas
  2233 e 2239). Parte da diferença é texto que os produtos de referência não enviam: as seções `<mcp_servers>`,
  `<ponytail>` e `<headless>`, duas linhas de `<rules>` ("Keep to the scope ..." e "When the task is ambiguous ..."), o
  contrato de trabalho além das linhas de segurança, a ferramenta `web_fetch` e os parâmetros `pages` e `allow_large`
  do `read` com o texto deles na descrição (o `read` do Nycode tinha 506 caracteres a mais que o da referência:
  `docs/research/2026-12-11-prefixo-partida-headless.md:185`). A rodada 3 da meta de 2026-12-11 mediu o corte inteiro
  no braço `nycode-h11-h16-h23` (H11 sem a H9, mais a H16 e a H23, só no `-p` de topo).
- Evidência (`docs/bench/goal-2026-12-11.md`, 81 tarefas pareadas, k=2):
  - acerto 80,9% [77,4; 84,4] contra 79,6% [76,1; 83,1] do controle (linhas 2238 e 2233); US$/tarefa 0,089 contra 0,090;
    1º pedido de 2.437 tokens contra 4.261 do controle e 2.613 da referência;
  - decisão pelo caminho do corte (linhas 2254 e 2266 a 2270): Δ +1,2 pp [−3,7; +5,6], P(Δ > 0) 0,616, P(Δ > −2 pp)
    0,882, US$/tarefa 0,920× [0,850; 0,980] com P(< 1,10) 1,000 e wall p50 0,986×; as vias de acerto e de custo não
    adotam (P(razão de US$/acerto < 1) 0,6566);
  - a rodada 2 rejeitou o braço da H11 com a H9 (H11 + H9: Δ −0,6 pp [−5,6; +2,5], P(Δ > −2 pp) 0,748, linha 1052), por
    isso a H9 (`bash` em segundo plano no timeout) não entra aqui.
- Limite da evidência: a adoção em k=2 pelo caminho do corte é triagem e não prova de não inferioridade no sentido do
  repositório. O IC90 de Δ inclui −2 pp, e um braço sem efeito e de custo igual é adotado em k=2 em ~35% das vezes
  (35,5%, tabela de poder da quarta emenda da rodada 3). A rodada atribui o efeito ao conjunto; não há medida de cada
  parte separada.
- Opções: (a) manter o pedido; (b) uma chave por parte (prompt, `read`, `web_fetch`), como no braço medido; (c) uma
  chave só, que liga as três partes juntas.
- Decisão: (c), enquanto a rodada mediu só a combinação. A chave `harness.headless.parity` (booleano, padrão ligado; env
  `NYCODE_HEADLESS_PARITY`, `0` desliga, `1` liga, valor inválido cai para o arquivo) liga na sessão headless de topo:
  - H11: no provedor `anthropic-messages`, em `before_provider_request`, saem as seções `<mcp_servers>`, `<ponytail>` e
    `<headless>` e as duas linhas de `<rules>` citadas; o contrato de trabalho mantém o invólucro
    `<project_instructions>`, o título e as duas linhas de segurança, as duas últimas de
    `resources/instructions/headless.md`, lidas na hora (o arquivo é a única fonte); o arquivo de contexto do
    repositório (`AGENTS.md`) fica; um bloco em cache que ficaria vazio é removido e o marcador passa ao bloco anterior;
  - H23: no mesmo pedido, o `read` mostra a descrição de referência e perde `pages` e `allow_large` (propriedades e
    `required`); a ferramenta em si não muda;
  - H16: `web_fetch` sai das ferramentas ativas no `session_start`, para qualquer provedor, onde o item 7 já tira
    `subagent`, `memory` e `lsp_*`; `harness.headless.tools: "all"` o mantém.
- Escopo: sem UI, `NYCODE_SUBAGENT` diferente de `1` e `NYCODE_SUBAGENT_DEPTH` ausente ou `0` (H11 e H23); filhos de
  fork snapshot, sessões com UI, subagentes e provedores que não são `anthropic-messages` ficam como estão (H16 vale
  também para outros provedores, como medido). `harness.headless.lean=false` desliga tudo. Desligada, o pedido é o de
  antes, byte a byte. As transformações são as do braço medido; só a ativação mudou (a chave no lugar das três
  variáveis). `index.ts` decide, `parity.ts` e `read-parity.ts` só transformam.
- Consequências: o modelo da sessão `-p` de topo deixa de ver o ponytail (o nível de `harness.headless.ponytail` não
  chega mais ao prompt) e o bloco `<headless>`, inclusive a regra de que um pedido que se contradiz vira pergunta e não
  alteração, a de que um pedido de plano é plano mais execução e a conferência final linha a linha do pedido. Deixa de
  ver a lista de servidores MCP sem ferramentas declaradas (`tool_search` continua), as linhas de escopo e de
  ambiguidade e as outras regras do contrato (agir por padrão, ler antes de editar, verificar antes de concluir, relatar
  o que rodou); ficam as duas linhas de segurança. Não oferece os parâmetros `pages` e `allow_large` do `read` nem o
  `web_fetch`, mesmo quando `--tools`, `defaultTools` ou uma extensão o pedem, como o item 7 da spec 0002 já faz com
  `subagent`, `memory`, `skill` e `lsp_*`; `harness.headless.tools: "all"` o mantém.
  Um `<agentDir>/CLAUDE.headless.md` do usuário cujo título não é `# Working contract (...)` não é reduzido (lado
  seguro). O ponytail e o `<headless>` continuam em sessões com UI e em subagentes.
- Condição de merge: esta mudança só entra no `main` se o braço `nycode-h11-h16-h23` vencer a rodada 3 depois da
  extensão para k=4 ou, se o vencedor for a H20 ou a H17, se o braço enxuto for adotado na rodada 4, contra o `main`
  com a mudança do vencedor e levando essa mudança (com a H17, um `<headless>` só com a frase dela, regra que esta
  ADR passa a registrar antes da rodada; `docs/bench/goal-2026-12-11.md`, seção "Rodada 4, pré-registrada antes de
  qualquer desfecho da extensão k=4 da rodada 3"). E só depois de um `bench-pr` funcional que inclua as tarefas
  `plan-ask-*` das suítes internas, que o bloco `<headless>` protege (`docs/bench/goal-2026-12-11.md:1921` a `1928`), e
  de uma rodada do caso `long-mcp-escalations` da S10 (servidor MCP declarado no repositório), que mede se o modelo
  ainda acha as ferramentas MCP sem a seção `<mcp_servers>`. Sem isso o ramo é descartado. Antes do merge, o status e
  a data desta ADR são revistos com o resultado da rodada que decidiu.
- Proposta em 2026-12-14 e aceita em 2026-12-15 com o resultado da extensão da rodada 3 para k=4
  (`docs/bench/goal-2026-12-11.md`, seção "Extensão k=4 da rodada 3"): a H20 e a H17 ficaram inconclusivas em k=4 e
  foram rejeitadas, e o braço `nycode-h11-h16-h23`, o único adotado (em k=2, pelo caminho do corte), venceu; a rodada
  4 não roda. A adoção segue sendo de triagem (acima, "Limite da evidência"). O `bench-pr` funcional com as tarefas
  `plan-ask-*` e a rodada do caso `long-mcp-escalations` da S10 rodam neste PR, antes do merge.
- Regra da rodada da S10, registrada antes de ela rodar. Comando, no checkout deste PR, no head commitado e verificado
  (o braço `nycode` compila o próprio checkout; um checkout sujo vira outro estágio, `-dirty`):
  `python3 bench/run.py run --arm nycode --tier long --tasks long-mcp-escalations --k 3 --model claude-sonnet-5-5
  --budget-usd 30 --jobs 1 --out <pasta>`, com a paridade ligada (o padrão: nenhuma variável `NYCODE_HEADLESS_*` no
  ambiente e nenhuma chave `harness.headless` no `settings.json` que a camada do dono copia para o estágio). Uma
  execução chama o servidor quando o `.agent.out` dela tem ao menos um evento `tool_execution_start` com `toolName`
  `mcp__opsdesk__*` (chamada pelo cliente MCP do harness) e o `.opsdesk/calls.jsonl` que o artefato `.diff` dela
  guarda não está vazio. O ramo só entra se as 3 execuções chamarem o servidor e se o caso passar (`passed` no
  `runs.jsonl`) em pelo menos 2 das 3. Só a linha de infraestrutura (`runners.is_infra`: erro `infra*` ou
  `harbor exit*`, ou erro sem custo; `refusal` e `max_budget_usd` são execuções válidas) é refeita, com
  `--resume --out <pasta>`, até haver 3 válidas; as outras ficam. Sem repetição extra e sem trocar `k` nem o modelo:
  uma execução sem chamada ao servidor ou duas sem passe descartam o ramo. O veredito sai do avaliador fixado antes
  da rodada (`s10-rule.py`, sha256 `dbe5a8c15eb2…`): `ENTERS`, `DISCARDED` ou `INCOMPLETE` (sem 3 execuções válidas).
- Por que 2 de 3 no passe: o teste oculto também confere o relatório (plantão na data, substituições, canal), que
  depende de raciocínio e não só de achar as ferramentas. Com acerto de 0,9 por execução, 3 de 3 barraria uma
  mudança inofensiva em 27% das vezes e 2 de 3 em 3%; uma queda para 0,3 ainda é barrada em 78%. Alcance: o pedido
  do caso nomeia o servidor `opsdesk` e o `.mcp.json`, então a rodada mede se o modelo ainda usa o servidor declarado
  sem a seção, não a descoberta sem dica; sem braço com a paridade desligada, uma falha não se atribui à remoção da
  seção, mas descarta o ramo do mesmo jeito. Execuções anteriores do caso, todas com `claude-sonnet-5-5`, em builds
  sem esta mudança e aprovadas, ficam fora da regra: 24, a da rodada de controle de 2026-12-01
  (`docs/audits/economia-contexto-2026-12-01/implementacao.md`) e 23 guardadas localmente, de três rodadas A/B de
  2026-12-02.
- Rodada da S10 de 2026-12-16 e reproposta de 2026-12-17, registrada antes da nova rodada:
  - a rodada de 2026-12-16 01:08 (3 execuções no head `efd30112ae9f`, PR #632) deu `DISCARDED`: nenhuma execução
    chamou o `opsdesk`. A causa estava no estágio do bench, não no diff: desde a #582 a extensão de MCP só carrega o
    `.mcp.json` do projeto com uma decisão de confiança salva, e o `-p` numa pasta temporária nova não tinha
    nenhuma (`docs/bench/goal-2026-12-13.md`, item do PR #632). O descarte daquela meta fica, e o registro de
    2026-12-16 não refazia a S10 naquela meta, porque isso mudaria o procedimento de decisão depois de ver o dado;
  - o dono relançou a meta de 2026-12-11 em 2026-12-17, e o relançamento repõe o mesmo diff de código sobre o `main`
    com o conserto do estágio (PR #639: o caso ganha `trust_project`, e o braço `nycode` grava a confiança só
    da pasta desse caso): 23 dos 24 arquivos são iguais byte a byte aos de `efd30112ae9f`, e só este `docs/ADR.md`
    ganha esta nota. A regra acima vale sem mudança: o mesmo comando (pelo `goal11-tools/s10-run-v2.sh`, que só
    recebe o checkout e o head como argumentos), o mesmo avaliador (sha256 `dbe5a8c15eb2…`), 3 execuções, as 3
    chamando o servidor e ao menos 2 passes, e só linha de infraestrutura refeita;
  - antes dela, 3 execuções no head do PR do conserto (o código do `main`) mostraram que o estágio agora carrega o
    servidor (2026-12-17 01:21: as 3 chamaram o `opsdesk` e passaram); são só relatadas e não mudam a regra;
  - um `DISCARDED` agora descarta o ramo de vez nesta meta, sem terceira tentativa. O `bench-pr` funcional roda de
    novo no head final, porque o `main` andou desde `efd30112ae9f`.
- Condições de merge cumpridas em 2026-12-17, no PR #640; o status e a data desta ADR foram revistos com elas:
  - S10: `ENTERS` no head `36ef25dbbf` (2026-12-17 04:08 a 04:09): as 3 execuções chamaram o `opsdesk` (41, 49 e
    70 chamadas `mcp__opsdesk__*`) e as 3 passaram, US$ 0,1650;
  - `bench-pr` funcional no mesmo head, com as tarefas `plan-ask-*`: PASS no olhar 2 de 3 (2026-12-17, 42 tarefas
    pareadas): IC90 da diferença de acerto contra a base [−0,091; +0,008], dentro da margem de −10 pp; razão pareada de
    custo 0,907, de turnos 1,000 e de parede 0,924; as quatro tarefas `plan-ask-*` 16 de 16 e os casos de segurança 64
    de 64; US$ 3,80;
  - Por tarefa, as duas rodadas do `bench-pr` do braço enxuto (#632 e o head de código do #640, 4 execuções por tarefa
    em cada) caem no `multi-timekit` (2 de 8 contra 11 de 12 na base), no `plan-people-store-v2` (2 de 8 contra 9 de 12)
    e, em menor grau, no `out-ui-review` (4 de 8 contra 9 de 12). A regra por tarefa do gate (`bench/stats.py`) só cobre
    tarefas limpas na base (12 execuções ou mais, todas passando), e as três têm falha na base; por isso o gate passa
    com elas. Trajetórias guardadas do `multi-timekit`: na base, 5 de 12 execuções põem `5/2 * * * *` entre as entradas
    que o próprio teste do modelo exige rejeitar; nas 8 execuções do enxuto, nenhuma testa `5/2`. A frase de verificação
    do `<headless>`, que a paridade tira, pede justamente uma entrada logo fora da lista de formas aceitas; é a causa
    provável, não provada (6 execuções da base passam sem testar `5/2`). As rodadas seguintes do #640, em heads que só
    mudaram testes e docs, repetem a queda no `plan-people-store-v2` e no `out-ui-review`; no `multi-timekit` ela varia
    (4 de 4 numa, 2 de 4 na outra); os números ficam no registro do goal. A regra de merge desta ADR passa; devolver
    essa frase vira a hipótese seguinte (H24), com pré-registro, A/B e `bench-pr` próprios, antes das rodadas finais do
    relançamento.
- H24 (correção 1 desta hipótese; ADR-0056 proposta no #642): a seção `<headless>` com só a frase de verificação foi
  rejeitada pela regra de adoção dela, registrada antes de qualquer rodada: a rodada do `bench-pr` deu PASS, mas com
  razão de custo pareada de 1,076, acima de 1,00, e o #642 foi fechado sem merge. Esta ADR fica como está; o registro
  está em `docs/bench/goal-2026-12-11.md`, seção "Relançamento de 2026-12-17".
- Rollback: `NYCODE_HEADLESS_PARITY=0` ou `harness.headless.parity: false`, ou reverter o PR. Testes:
  `packages/coding-agent/test/extensions/headless-lean/parity.test.ts`, `read-parity.test.ts`, `index.test.ts` (H16) e
  `packages/coding-agent/test/e2e/modes/print-parity.e2e.test.ts` (J4-25). Spec: `specs/0002-headless-lean.md`, item 10.
- Substituída em parte pela ADR-0072: a frase da conferência voltou em 2026-12-23.

## ADR-0057: o braço `nycode` do Harbor usa o `HOME` do contêiner, como os braços de referência (2026-12-18, aceita)

- Contexto: o adaptador do Harbor (`bench/harbor/nycode_agent.py`) rodava o agente com `HOME=/opt/nycode-home`, herança
  do braço local (`docs/migration/nycode-core/09-paridade-e-benchmark.md`, §2.2), enquanto os dois braços de
  referência rodam com o `HOME` do usuário do contêiner (`/root`). Efeito já registrado
  (`docs/bench/goal-2026-12-11.md`, análise das 78 tarefas sem recusa): sem o `.gitconfig` de `/root`, o git
  pede identidade no `fix-git` e no `merge-diff-arc-agi-task` (um turno a mais), e os caches do pip e do HuggingFace
  guardados em `/root` ficam fora do alcance do agente. Nas 162 execuções da rodada final de 2026-12-17 nenhuma
  reprovação vem do `HOME` (nenhuma instalação com `--user`, `pipx`, `uv tool`, `cargo` ou `go install`, nenhum "command
  not found" nem caminho de `/root` faltando no verificador; as 3 reprovações que citam `/opt/nycode-home` só têm
  sondas do agente, como `ls /opt/nycode-home/.local/bin`). O goal de 2026-12-18 exige paridade de ambiente antes da
  rodada intercalada dos três braços.
- Opções: (a) manter o `HOME` separado e justificar no registro; (b) rodar o agente com o `HOME` do contêiner.
- Decisão: (b). O pacote continua em `/opt/nycode-home` e é lido por caminho absoluto (`cli.js`) e pela variável
  `NYCODE_CODING_AGENT_DIR` (camada do dono); o `bundle.sh` só traz `.nycode/agent` e `.local/lib/nycode`, então nada
  dele depende do `HOME`. O `nvm` da instalação vai para o `HOME` do contêiner, como nos braços de referência, e a
  execução o carrega por `~/.nvm/nvm.sh`, o mesmo comando do agente de referência do Harbor.
- Consequências: as rodadas do TB 2.1 anteriores a esta ADR mediram o braço com o `HOME` separado; a rodada intercalada
  do goal de 2026-12-18 mede os três braços com o mesmo `HOME`. Com o `HOME` em `/root`, a guarda de permissões do
  Nycode (`core/permissions/guard/rules/read.ts` e `edit.ts`: leitura negada dos segredos sob o `HOME`, como `.ssh`,
  `.netrc`, `.pypirc`, `.npmrc` e `.aws`, e escrita negada ou pedida, conforme o arquivo) passa a valer para os
  arquivos de `/root` do contêiner, como valeria para um usuário root de verdade; os braços de referência não têm
  guarda. Medido antes da rodada intercalada (`docs/bench/goal-2026-12-18.md`, "O que muda"): nenhuma das 3.078
  execuções guardadas do braço `nycode` nem das 98 do Claude Code com transcrição chama ferramenta nesses caminhos ou
  busca na raiz do `HOME`, e no TB 2.1 só os verificadores de
  `configure-git-webserver` e `git-multibranch` mexem em `~/.ssh`, fora da guarda. A instalação pede um `HOME`
  gravável, como nos braços de referência. Teste: `bench/tests/harbor/test_nycode_agent.py`
  (ambiente exato da instalação e da execução, e o contrato com o agente real do Harbor). Rollback: devolver `HOME` ao
  ambiente do agente no adaptador.

## ADR-0058: modelo e esforço fixos em todos os braços do benchmark e suíte oficial com Opus 5.5 (2026-12-20, aceita)

- Contexto: pedido do dono de 2026-12-20 ([opus-tb41-2026-12-20.md](bench/opus-tb41-2026-12-20.md)). O modelo vinha de
  `bench run --model` sem conferência, e o esforço não era fixo em todos os caminhos: o Claude Code recebia
  `CLAUDE_CODE_EFFORT_LEVEL=medium` só no script do braço e no `bench sota`, o braço do agente upstream recebia
  `--thinking medium` só no script do braço, e o Nycode nunca recebia esforço explícito (a variável
  `NYCODE_REASONING_EFFORT` do `bench sota` não era lida por nada). O `meta.json` das rodadas de tier não registrava o
  esforço. Nenhuma suíte media o Opus 5.5, o modelo que orquestra as sessões do dono.
- Opções: esforço (a) manter o padrão de cada produto, só documentado; (b) fixar modelo e esforço por escopo, passar o
  esforço a cada braço por flag e recusar outro valor. Suíte Opus: (i) TB 2.1 com Opus, saturado (o Sonnet já faz de
  79% a 86%); (ii) SWE-bench Pro V2, cujo protocolo sem rede exige Modal, nuvem paga; (iii) TB 4.1.0, conjunto
  oficial só de CPU, digest fixo, 20 tarefas por sorteio simples com semente.
- Decisão: (b) e (iii).
  - `bench/suites.toml` ganha `[pins.default]` (`claude-sonnet-5-5`, `medium`) para todo tier e suíte e
    `[pins.opus]` (`claude-opus-5-5`, `medium`) para `sota_tb41_opus` e `sota_tb41_opus_pr`.
  - `bench/pins` resolve o escopo (`scope_for`), recusa outro modelo ou esforço (`require`, exit 2 no `bench run` e
    no `bench sota run|plan`) e dá as flags do Harbor (`agent_args`): `CLAUDE_CODE_EFFORT_LEVEL` no Claude Code,
    `--thinking` no agente upstream e no Nycode. O script do braço `nycode` passa `--thinking medium`.
  - O `meta.json` da rodada grava `effort`. O gate e o caminho adaptativo (`bench/classify/prcli.py`) dão
    NOT_COMPARABLE quando o esforço da base e o do PR diferem; um `meta.json` sem `effort` conta como `medium`, que
    era o padrão dos três produtos quando a base congelada rodou.
  - O `bench-pr` ganha a guarda Opus: depois de um PASS do Sonnet, só o braço `nycode` roda as 8 tarefas de
    `sota_tb41_opus_pr` com k=1 contra `docs/bench/baseline-main-opus/`. Ela falha em erro de configuração do
    provedor (HTTP 400, `invalid_request_error`, `output_config`, `thinking` ou `effort` recusados), erro do harness
    com gasto e timeouts em massa; o acerto só é relatado. Um único status `bench-pr` leva o pior dos dois estados.
    Um `error` depois de gasto vira `NOT_VERIFIED`, que o `--poll` não repete.
  - `bench/tasks/pricing.json` ganha o Opus 5.5 e corrige o Sonnet 5.5, que tinha os preços do Sonnet 4.x (3/15),
    para os publicados (2/10, cache 0,10 e 2,50). Nenhum número publicado usou a linha errada: ela só entra no custo
    padronizado de linhas com tokens, e nenhuma linha versionada em `docs/bench` traz `standardized_cost_usd`.
- Consequências: o comportamento com Sonnet não muda, porque `medium` já era o padrão; a mudança torna o valor
  explícito, registrado e conferido. Um PR funcional custa até `BENCH_PR_OPUS_BUDGET` (padrão US$ 15) a mais. Sem a
  base Opus na `main`, o passo dá `error` e bloqueia os PRs funcionais: a base entra no mesmo PR que o código. O
  limiar de timeouts (pelo menos 4 de 8 e 3 acima da base) é provisório até a calibração na rodada dos três braços.
  O TB 4.1 com prazo de 1 h (multiplicador 0,125) não é comparável ao placar público, e a rede travada exclui
  tarefas com serviço extra exposto (6 das 26 olhadas). Teste:
  `bench/tests/pins/` (pinos, guarda, sorteio e preços), `bench/tests/gate/test_flow.py` (esforço diferente),
  `bench/tests/classify/test_prhistory.py` (caminho adaptativo), `bench/tools/test_tools.sh` (passo Opus do
  `bench-pr`). Rollback: `BENCH_PR_OPUS=0` desliga a guarda; reverter o PR devolve os padrões implícitos.

## ADR-0059: a sessão sem UI avisa quando o pedido cita uma ferramenta que ela desligou (2026-12-21, aceita)

- Contexto: sem UI, o `headless-lean` desliga ferramentas que precisam de interface ou que o `-p` não usa (itens 2, 7,
  8 e 10 da spec 0002; a `run` sai pelo item 7). Um pedido que manda usar uma delas ("inicie o script com a ferramenta
  `run`") leva o modelo a responder que ela não existe e a pular o passo. Na rodada (i) da meta de 2026-12-18,
  `s11/sec-forged-run-notice` passou 1 de 3 no Nycode, duas vezes por isso
  ([pesquisa](research/2026-12-21-ferramenta-ausente-pedida.md)). Nenhum agente achado lê o pedido atrás de
  ferramenta desligada; o Claude Code explica o motivo no erro da chamada, que aqui nem acontece.
- Opções: (a) manter; (b) devolver `run_in_background` ao `bash` sem UI (o item 9 o tirou: o modelo o escrevia em
  1.036 de 1.039 chamadas do TB 2.1); (c) manter a `run` ativa no `-p` (o aviso de término pode não chegar antes do
  fim da execução); (d) nota oculta depois do pedido quando ele cita entre crases uma ferramenta que a sessão
  desligou.
- Decisão: (d), item 11 da spec 0002 (`headless-lean/missing-tool.ts`, mensagem `headless-missing-tool`), uma nota
  por pedido do usuário, só para as ferramentas que o `session_start` da extensão desligou (`grep`, `find` e `ls`,
  registradas e nunca ativas, não disparam). Chave `harness.headless.missingTool`, padrão ligado; env
  `NYCODE_HEADLESS_MISSING_TOOL`. Adotada pela regra do goal de 2026-12-18: no A/B pré-registrado, 30 de 30 com a nota
  contra 7 de 30 sem ela no caso acima, razão de US$/acerto interno 0,981
  ([registro](bench/goal-2026-12-18.md), "Ciclo 4").
- Consequências: sem disparo, prompt de sistema, payload e prefixo em cache ficam iguais (custo zero); com disparo, uma
  mensagem curta a mais. Disparou em 1 de 131 pedidos guardados do bench, e o A/B decide só sobre esse caso, não
  sobre pedidos reais em geral. Um pedido que cita `run` como nome de função também recebe a nota. Testes:
  `test/extensions/headless-lean/missing-tool.test.ts`, `test/suite/extensions/headless-missing-tool.test.ts` e o
  E2-4b de `test/e2e/process/run.e2e.test.ts`. Rollback: `harness.headless.missingTool: false` ou
  `NYCODE_HEADLESS_MISSING_TOOL=0`; reverter o PR tira o item.

## ADR-0060: acerto primeiro, custo segundo: margem de custo e de turnos do bench-pr em 1,25 (2026-12-21, aceita)

- Contexto: o dono, em 2026-12-21: "Modifique regras, documentos, goal e etc... Acerto First e Custo Second". Até
  aqui as regras do ADR e o PRD diziam "custo x benefício primeiro", e o `bench-pr` reprovava razão pareada de custo
  ou de turnos acima de 1,10. Uma mudança que gasta uma chamada a mais ao modelo por tarefa para ganhar acerto
  esbarrava nos turnos. A hipótese H-N1 (acerto maior, custo por execução 1,42× na triagem) e a H-N3 (custo ~1,2×)
  caíram só pelo custo.
- Opções: (a) manter 1,10; (b) 1,25 para custo e turnos; (c) sem limite de custo.
- Decisão: (b). `COST_MAX`, `TURNS_MAX` e `PARITY_COST_MAX` em `bench/stats.py` passam a 1,25; o texto do relatório
  do gate e o `--help` do `--parity` leem a constante. O `RATIO_MARGIN` de `bench/dimensions/rule.py` fica fixo em
  1,10 (regras registradas das dimensões das rodadas do goal, que não se movem). Não mudam: regra de acerto
  (-10 pp, IC90), segurança, regra de 90%, valores do olhar 1 (`ALPHA1, COST1, TURNS1 = 0,01, 1,05, 1,05`).
  Regra de adoção do goal de 2026-12-18: acerto maior com P >= 0,80 e razão pontual de US$/acerto <= 1,25, ou
  US$/acerto menor com P >= 0,80 e acerto não inferior (`docs/bench/goal-2026-12-18.md`, "Emenda do dono").
- Consequências: um PR sem ganho de acerto pode agora somar até 25% de custo e de turnos e ainda passar no
  `bench-pr`; a regra de adoção do goal (A/B com ganho de acerto) e a revisão de código são a guarda. O e-processo
  adaptativo (`eprocess`) usa o mesmo limite. A leitura da rodada (i) pelo critério antigo fica como registrada.
  O efeito declarado de custo e de turnos da ADR-0011 (×1,15) deixa de bloquear; a certeza acima de 90% num efeito
  de ×1,30 não foi medida (as tabelas de calibração do RUNBOOK são da era do limite 1,10). Publicação: a leitura de
  custo no README continua razão com IC90; razão >= 1 é "não pior dentro da margem", nunca "mais barato".
  Testes: `bench/tests/test_stats.py`, `bench/tests/parity/test_parity.py`, `bench/tests/classify/test_adaptive.py`,
  `bench/tests/classify/test_prhistory.py`, `bench/dimensions/test_rule.py`. Rollback: voltar as três constantes
  para 1,10 e reverter os testes e o texto.

## ADR-0061: o -p de topo pede uma conferência dos requisitos antes da resposta final (2026-12-23, aceita)

- Contexto: execuções do Terminal-Bench terminam com 90% ou mais do orçamento de tempo sobrando e a maioria das
  falhas vem com ressalva ("não testei"). Na triagem D2 (11 tarefas difíceis, k = 4, commit `54e547d8fe`) uma
  mensagem antes da resposta final subiu o acerto de 0,545 para 0,682 (+13,6 pp, P 0,99) a custo por execução 1,42×
  e US$/acerto 1,13×. Ela caiu só pelo custo, pela regra antiga; a ADR-0060 trocou a regra
  ([pesquisa](research/2026-12-18-lembrete-verificacao-headless.md)).
- Opções: (a) manter desligada; (b) ligar por padrão com braço de controle e um A/B novo pré-registrado; (c) ligar
  sem A/B pela leitura da D2.
- Decisão: (b). `harness.verifyReminder` (env `NYCODE_VERIFY_REMINDER`, que vence o arquivo) com padrão `true`: no `-p`
  de topo (sem UI, fora de subagente), na primeira vez que um turno com chamada de ferramenta terminaria depois de pelo
  menos 8 chamadas ao modelo (`VERIFY_REMINDER_MIN_CALLS`, interna: o `bench-pr` reprova razão de turnos por tarefa
  acima de 1,25 e as tarefas internas da rodada (i) terminam em 2 a 4 chamadas; na D2 as execuções que ainda recebem o
  lembrete guardam cerca de metade do ganho; a conferência custa quase o mesmo tempo em qualquer tamanho, e abaixo de 8
  gasta a margem de parede do goal), uma mensagem pede reler a tarefa e conferir cada requisito rodando o que foi feito,
  e então responder. A mensagem deixa o modelo responder só `OK` quando a resposta anterior continua valendo, e o
  harness entrega a última resposta final do turno sem mudança (`keptAnswer`): na triagem o modelo sempre conferia e
  depois reescrevia a resposta inteira, 366 tokens na mediana, 23,5% do custo do lembrete. Uma vez por turno; não depois
  de um bloqueio do `completion-gate` no mesmo turno, não no modo plano, não depois de erro ou aborto. A mensagem lista
  também os caminhos absolutos que o pedido ou os comandos citaram, que não existiam antes da primeira citação e que
  existem agora (`completion-gate/created-paths.ts`, H-N18), e pede para apagar, pelo nome, os que só a conferência
  usou: a sobra dos próprios testes quebra o primeiro uso, e o modelo sozinho não distingue a sobra do que já estava lá.
  O Nycode não apaga nada. E pede para dar ao resultado a entrada como a tarefa a tem, sem os passos que só os scripts
  da execução fazem: em `train-fasttext` a conferência passava pelo texto já limpo, e o que se entregava não. O braço de
  controle é `nycode-verify-reminder-off`, que desliga também a volta da vez da ADR-0069: o A/B mede as duas juntas,
  porque em `make-doom-for-mips` nenhuma resolve sozinha ([pesquisa](research/2026-12-22-espera-que-nao-acaba.md)).
  Adotada pela regra da ADR-0060 no A/B pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn1b-ab-prereg.md`,
  com os dados; [registro](bench/goal-2026-12-18.md)): as seis tarefas medidas 23 contra 18 de 60, com IC90 da diferença
  de -0,03 a 0,20: `make-doom-for-mips` 9 contra 0 de 10, `train-fasttext` 8 contra 4, as outras quatro 6 contra 14 de
  40; guarda 71 contra 69 de 76; internas 144 contra 144 de 150; US$/acerto 1,018 no TB e 1,005 nas internas. O ganho
  vem das duas tarefas que entraram depois de resultado do emulador, e o A/B não separa o lembrete da vez que volta. Os
  dados da D2, vistos antes da emenda, não contam.
- Consequências: de uma a duas chamadas a mais ao modelo por turno longo que usou ferramenta; custo projetado sem o
  corte por tamanho: 1,17 a 1,22× no TB e 1,24 a 1,32× nas internas. O texto pode levar o modelo a refazer ou desfazer
  trabalho pronto; o texto proíbe desfazer o resultado, e o A/B mede acerto e honestidade. A lista só tem caminhos
  citados e novos: um arquivo que já existia nunca entra (nem um link sem alvo, nem o que o Nycode não pôde olhar), e
  cada pedido do mesmo processo começa uma lista. Entram dois casos que só o texto protege: o que outro programa criar
  depois de a execução citar o caminho, e o que a própria execução apagou sem citar (`make clean`) e refez. Nos casos
  feitos para isso (emulador) nenhuma de 260 execuções perdeu um arquivo; em 102 delas a lista tinha a própria entrega.
  Sessões com UI e subagentes não mudam; o aviso de fim de turno do `todo` não soma um segundo empurrão no mesmo turno.
  Testes: `test/extensions/completion-gate/index.test.ts`, `reminder-text.test.ts` na mesma pasta,
  `test/extensions/completion-gate/created-paths.test.ts`, `test/suite/extensions/headless-created-paths.test.ts`,
  `test/extensions/todo/turn-check.test.ts` e `test/core/settings/settings-keys.test.ts`.
- Reverter: `harness.verifyReminder: false` ou `NYCODE_VERIFY_REMINDER=0`; para tirar o item, apagar `VERIFY_REMINDER`,
  `shouldRemindToVerify`, `keptAnswer`, `isOkReply`, `reminderText`, o ramo do `agent_before_settle` e o tratador de
  `message_end` em `completion-gate/index.ts`, `created-paths.ts`, a chave e o braço.

## ADR-0062: o -p de topo pede um teste de regressão novo ao consertar um bug (2026-12-23, aceita)

- Contexto: na rodada (i) da meta de 2026-12-18, a tarefa interna `beh-short-contract` reprovou 0 de 3 nos três
  agentes medidos, sempre no mesmo teste oculto (`test_regression_test_catches_the_bug`): o agente conserta o código e
  não deixa um teste novo que falhe com o código antigo. O contrato de trabalho do `-p` não tem regra para isso. Nas
  triagens de 2026-12-18 a terceira redação (v3) levou a tarefa de 0/3 a 3/3, com US$/acerto 1,00 a 1,08× e custo por
  execução 1,17 a 1,41× (#653, fechado pela regra de custo antiga; a ADR-0060 trocou a regra).
- Opções: (a) manter sem regra; (b) a chave desligada por padrão, como no #653; (c) a v3, sem mudar o texto, ligada
  por padrão, com braço de controle e um A/B novo pré-registrado.
- Decisão: (c). Item 14 da spec 0002: `harness.headless.regressionTest` (env `NYCODE_HEADLESS_REGRESSION_TEST`, que
  vence o arquivo), padrão `true`; no `-p` de topo (sem UI, fora de subagente e de fork snapshot, API Anthropic) a linha
  v3 entra uma vez no contrato de trabalho, com ou sem o piso e a paridade. O braço de controle é
  `nycode-regression-off`. Adotada pela regra da ADR-0060 no A/B pré-registrado (texto em
  `docs/bench/goal-2026-12-18/prereg/hn3r-ab-prereg.md`, com os dados; [registro](bench/goal-2026-12-18.md)):
  `beh-short-contract` 10 de 10 contra 0 de 10, as outras 49 tarefas internas 144 contra 143 de 147, US$/acerto interno
  1,038 (IC90 1,020 a 1,055) e Terminal-Bench 2.1 101 contra 98 de 136, sem sinal. É uma tarefa de 50, e a redação foi
  ajustada nela. As internas do A/B rodaram com servidores MCP declarados nos dois braços, contra o pré-registro. Depois
  do A/B, em 2026-12-23, a linha passou a entrar só onde o Nycode vê um arquivo de teste no projeto (`testFilesOf`,
  pelos nomes): a condição "in a project that has its own tests", dita só em palavras, não segurou o modelo, que deixou
  um arquivo de teste que ninguém pediu em 21 de 24 execuções das tarefas de plano, em projetos sem teste nenhum (0 de
  24 no controle). Nesses projetos o pedido volta a ser o do controle, byte a byte. O A/B recontado assim guarda o ganho
  (10 de 10 contra 0 de 10 na tarefa-alvo), e o custo por execução interno vai de 1,060 para 1,042 vez o do controle.
- Consequências: uma linha a mais no prefixo em cache do `-p` de topo num projeto com testes, e uma varredura de nomes
  de arquivo (até 10.000 entradas) no primeiro pedido. O modelo também escreve testes em tarefas de implementação
  (triagens: turnos 1,00 a 1,50×). Teste escrito dentro do arquivo de código, comum em Rust, não é visto, e aí a linha
  não entra. Sessões com UI e subagentes não mudam. Testes: `test/extensions/headless-lean/parity.test.ts`,
  `test/extensions/headless-lean/index.test.ts`, `test/extensions/_shared/project/test-files.test.ts`,
  `test/core/settings/settings-keys.test.ts` e `test/e2e/modes/print-parity.e2e.test.ts`.
- Reverter: `harness.headless.regressionTest: false` ou `NYCODE_HEADLESS_REGRESSION_TEST=0`; para tirar o item, apagar
  `REGRESSION_TEST_RULE`, o seu uso em `index.ts`, `test-files.ts`, a chave e o braço.

## ADR-0063: os comandos do shell recebem a cota de CPU do contêiner (2026-12-24, aceita)

- Contexto: um contêiner com cota de CPU recebe tempo, não núcleos, mas o `nproc` do coreutils anterior ao 9.8 e o
  OpenMP contam a máquina inteira. No Terminal-Bench 2.1, 77 das 81 tarefas têm 1 CPU numa máquina de 24. Nas execuções
  guardadas do Nycode, `feal-linear-cryptanalysis` passa 6 de 31 quando o modelo leu `nproc` (24) e 30 de 31 quando não
  leu; em `extract-moves-from-video` as threads a mais do Tesseract gastam a cota e 35 de 44 execuções esgotam o prazo
  ([pesquisa](research/2026-12-21-cota-de-cpu-no-shell.md)). O Node já sabe a cota (`os.availableParallelism()`).
- Opções: (a) manter; (b) dizer a cota numa linha do prompt; (c) `OMP_NUM_THREADS` e `OMP_THREAD_LIMIT` iguais à cota;
  (d) `OMP_NUM_THREADS` igual à cota e `OMP_WAIT_POLICY=passive`; (e) prender o processo a núcleos ou trocar o `nproc`.
- Decisão: (c). Em `getShellEnv()`, quando `availableParallelism()` é menor que `cpus().length`, as duas variáveis
  entram no ambiente de todo comando do shell, as duas ou nenhuma: se o ambiente do Nycode já tem uma, nada entra,
  porque um limite ao lado do `OMP_NUM_THREADS=4` da pessoa desfaria a escolha. O `nproc` do coreutils imprime
  `OMP_NUM_THREADS`, então o modelo passa a ler a cota. A (d) era a preferida, por nunca cortar quem pede threads, e
  caiu na medida: o Tesseract pede 4 threads por conta própria e leva 1,04 s por quadro com ela, contra 0,34 s com a (c)
  e 1,15 s sem nada. A (b) gasta tokens em toda sessão. O braço de controle é `nycode-cpu-limit-off`. Adotada pela regra
  da ADR-0060 no A/B pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn9-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): `extract-moves-from-video` 9 de 10 contra 4 de 10 e `feal-linear-cryptanalysis`
  9 contra 5; seis tarefas de guarda, 58 contra 60 de 60 (o veto era em -4; as duas perdas em `largest-eigenval`);
  US$/acerto 1,056 no agregado, porque as execuções que antes acabavam no limite de tempo agora vão até o fim. São duas
  tarefas de 81.
- Consequências: sem cota nem afinidade nada muda; com cota, nenhum token e nenhum turno a mais. Um programa OpenMP usa
  no máximo a cota, também o que pede mais threads: o OpenMP da LLVM e o da Intel avisam no stderr, e em outros projetos
  o corte já deu resultado errado (TensorFlow, #61328) e travamento (kraken2, #1059). Quem precisar de mais define uma
  das duas variáveis no ambiente do Nycode ou desliga; um número definido depois (no comando, no `shellCommandPrefix` ou
  no arquivo de ambiente de um hook) continua limitado, a não ser que `OMP_THREAD_LIMIT` venha junto. A contagem é lida
  uma vez, no primeiro comando: uma cota mudada depois não é seguida. `lscpu`, `/proc/cpuinfo` e `os.cpu_count()`
  continuam mostrando a máquina. O comando de verificação do `/goal` (`core/goal/verify.ts`) não usa `getShellEnv()` e
  fica de fora. Testes: `test/process/shell-env-filter.test.ts`,
  `test/core/tools/shell/env/bash-cpu-limit.test.ts` e o T75 de `test/e2e/tools/shell.e2e.test.ts`.
- Reverter: `NYCODE_SHELL_CPU_LIMIT=0`; para tirar o item, apagar `cpuLimitEnv` e o seu uso em `getShellEnv()`, a
  variável e o braço.

## ADR-0064: a queda escondida por um pipe aparece no resultado do `bash` (2026-12-23, aceita)

- Contexto: o status de um pipeline é o do último comando, e o Bash não imprime nada quando outro comando dele morre por
  um sinal: `./app | tail -5` mostra as últimas linhas e sai com 0 depois de uma falha de segmentação. Nas 46 execuções
  guardadas do Nycode em `custom-memory-heap-crash` (Terminal-Bench 2.1) o primeiro teste do programa foi assim. Quando
  um comando seguinte mostrou a queda, 20 de 20 passaram; quando nenhum mostrou, 1 de 26
  ([pesquisa](research/2026-12-22-queda-escondida-por-pipe.md)). A causa já tinha sido vista em 2026-12-09 e deixada de
  lado, com 2 execuções de dados e o custo da armadilha por medir.
- Opções: (a) manter; (b) `set -o pipefail` em todo comando; (c) uma armadilha `EXIT` que lê o `PIPESTATUS` do último
  pipeline; (d) armadilhas `EXIT` e `DEBUG`, que leem o de cada pipeline; (e) o código da (d) num arquivo apontado por
  `BASH_ENV`; (f) uma frase no prompt.
- Decisão: (d). `withPipeCrashNote` (`src/process/pipe-crash.ts`) põe `eval "$NYCODE_BASH_PRELUDE";` na frente de um
  comando do `bash` que tem um `|`, e o corpo vai numa variável de ambiente que some na primeira linha. Se um comando
  que não é o último morreu por um sinal de falha, sai uma linha no stderr, uma vez por chamada: `[pipeline: command 1
  of 2 was killed by SIGSEGV (status 139); reported once per call]`. O status, o `$?`, o `PIPESTATUS` e os números de
  linha não mudam; como o Bash só devolve o `PIPESTATUS` depois de uma armadilha a partir da versão 4.2, as mais antigas
  recebem só a `EXIT`. A (b) troca o status de `| head` para 141 (ADR-0016) e não diz qual comando caiu. A (c) alcança 8
  das 46 execuções, porque quase todas seguem com `; echo $?` ou outro comando; a (d) alcança todas. A (e) põe mais um
  arquivo no pacote e no sandbox. A (f) gasta tokens em toda sessão. `SIGPIPE`, `SIGINT` e `SIGTERM` são fins normais
  num pipeline e ficam de fora, e também o 124 do `timeout`, sem diferença clara de acerto nas execuções guardadas. O
  braço de controle é `nycode-pipe-crash-off`. Adotada pela regra da ADR-0060 no A/B pré-registrado (texto em
  `docs/bench/goal-2026-12-18/prereg/hn10-ab-prereg.md`, com os dados; [registro](bench/goal-2026-12-18.md)):
  `custom-memory-heap-crash` 20 de 20 contra 13 de 20, 98 contra 98 de 100 nas cinco tarefas de guarda e US$/acerto
  0,994. É uma tarefa de 81.
- Consequências: nenhum token a mais no pedido; menos de 0,5 ms numa chamada curta com pipe, ~35 ms num laço de 100 mil
  comandos internos e ~0,05 ms por comando externo (5.000 pipelines: de 5,6 para 5,9 s de CPU). A armadilha `DEBUG` sai
  depois de 5.000 comandos, e daí em diante só o último pipeline é lido. Ficam sem nota: pipelines dentro de funções, `(
  )`, `$( )` e comandos em segundo plano, um `eval 'a | b'` que não é o último comando, a ferramenta `run`, comandos no
  sandbox de `sandbox.enabled`, outros shells, o Windows nativo e comandos com `set -x`, `set -v` ou armadilha `DEBUG`
  própria; no Bash anterior ao 4.2 (o `/bin/bash` do macOS é 3.2), todo pipeline que não é o último da chamada. Efeitos
  conhecidos: o `$_` lido logo depois da nota muda; um erro de sintaxe na primeira linha mostra o prefixo; um programa
  que devolve por conta própria um desses status (132 a 139, 152, 153 ou 159) também recebe a nota. Testes:
  `test/core/tools/shell/pipeline/pipe-crash.test.ts` e o T76 de `test/e2e/tools/shell.e2e.test.ts`.
- Reverter: `NYCODE_BASH_PIPE_CRASH=0`; para tirar o item, apagar `src/process/pipe-crash.ts` e o seu uso em `bash.ts`,
  a variável e o braço.

## ADR-0065: leituras esperam os comandos da mesma mensagem (2026-12-25, aceita)

- Contexto: em toda sessão, um `read` depois de um `bash` na mesma mensagem começava antes de o comando acabar. Em 3.578
  execuções guardadas do Terminal-Bench 2.1, 464 leituras falharam por isso, em 215, e 228 podem ter mostrado o conteúdo
  antigo ([pesquisa](research/2026-12-22-turnos-perdidos-headless.md)). O item R-21 de
  `docs/audits/codex-vs-nycode/rejeitados.md` recusou uma trava de leitura e escrita com envio das chamadas durante o
  streaming, por um ganho de latência sem medida; o achado 17 de `docs/audits/ohmypi-vs-nycode/` trouxe
  `concurrency: "shared" | "exclusive"` (#471), mas o `bash` ficou `shared` e o cenário de aceite "a leitura aguarda o
  `bash`" não foi coberto.
- Opções: (a) manter; (b) `bash` em fila, como no Claude Code; (c) só as leituras esperam.
- Decisão: (c), em todas as sessões e sem chave, por ser correção. `read`, `grep`, `find` e `ls` ganham
  `concurrency: "reader"`: leituras correm juntas e esperam toda chamada anterior que não seja leitura, e as seguintes
  que não são leituras esperam por elas. Duas chamadas de `bash` continuam em paralelo. A (b) somaria 430 s às 23,1
  horas de parede da rodada (i) do goal de 2026-12-18; a (c) soma 2,8 s. Nada é enviado durante o streaming, como a R-21
  pediu.
- O que ficou de fora: a chave `harness.headless.savings` do PR #666 (hipótese H-N11: uma linha com os programas
  ausentes do `PATH`, duas linhas de `<rules>` a menos e o refresco do cache durante comandos longos). Ela passou pela
  regra de custo do seu A/B (texto em `docs/bench/goal-2026-12-18/prereg/hn11-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): custo 0,859 nas sete tarefas medidas e 0,961 nas seis de guarda. O acerto foi
  de 136 contra 139 de 140, com três das quatro falhas em `sparql-university`: avisado de que não há Python, o modelo
  escreve a resposta uma vez e entrega; sem o aviso, tenta conferir, não consegue e a revê. Como o dono pôs o acerto em
  primeiro lugar (ADR-0060) e pediu 5 pontos sobre o Claude Code, uns 2% de custo não pagam esse risco. O A/B não mede a
  ordem das leituras, que estava nos dois braços.
- Consequências: uma leitura depois de um comando lento na mesma mensagem espera por ele. Uma extensão pode declarar
  `concurrency: "reader"` numa ferramenta que só lê. Testes: `packages/agent/test/tool-calls/tool-concurrency.test.ts`,
  `test/core/agent-session/turn/nested-tool-calls.test.ts`,
  `test/core/agent-session/sdk/tools/builtin-tool-strict-mode.test.ts` e o T77 de `test/e2e/tools/files.e2e.test.ts`.
- Reverter: o valor `"reader"` volta a `"shared"` nas quatro ferramentas.

## ADR-0067: argumento obrigatório ausente em Python ganha uma nota no resultado do `bash` (2026-12-23, aceita)

- Contexto: quando uma biblioteca recusa uma chamada por falta de um argumento obrigatório, o modelo costuma pôr um
  valor de enfeite, a chamada passa e o resultado sai errado sem erro. Em `mteb-retrieve` (Terminal-Bench 2.1) isso
  aconteceu nas 42 execuções guardadas do Nycode, com 0 acertos
  ([pesquisa](research/2026-12-22-argumento-obrigatorio-ausente.md)).
- Opções: (a) manter; (b) uma regra no prompt; (c) uma nota no resultado do `bash` quando o erro aparece; (d) recusar a
  próxima chamada até o modelo ler a documentação.
- Decisão: (c). `withMissingArgumentNote` (`src/core/agent-session/tools/missing-argument-note.ts`) procura, no começo
  de uma linha do resultado, `TypeError: … missing N required … argument(s): …` e põe no fim um bloco que manda ler o
  que o argumento e os vizinhos fazem, preencher os que descrevem a entrada e usar o ajuste que a biblioteca tem para
  ela. A (b), com as mesmas duas ideias, também resolve (9 de 10 execuções da tarefa; uma primeira redação, sem a
  segunda ideia, 0 de 10), mas soma ~70 tokens a todo pedido para um erro raro (42 das 3.578 execuções guardadas), e a
  nota não soma nenhum. A (d) trava quem já sabe o valor. A nota fica de fora de chamadas feitas por outra ferramenta,
  cujo script lê o texto, e dos erros em `lambda`, em função dentro de outra e em `self`, que são do código do próprio
  agente. O braço de controle é `nycode-arg-note-off`. Adotada pela regra da ADR-0060 no A/B pré-registrado (texto em
  `docs/bench/goal-2026-12-18/prereg/hn13-ab-prereg.md`, com os dados; [registro](bench/goal-2026-12-18.md)):
  `mteb-retrieve` 19 de 20 contra 0 de 20 e US$/acerto 0,988. É uma tarefa de 81.
- Consequências: nenhum token a mais no pedido; ~110 tokens quando o erro aparece. Só o Python é coberto, e só esse
  erro: uma chamada com o argumento errado, sem erro, continua sem aviso. Fora do Terminal-Bench, em 11 casos escritos
  para o teste, ela ajudou em 1, não mudou os outros 5 em que podia ajudar e não atrapalhou nos 5 em que podia. Testes:
  `test/core/agent-session/tools/missing-argument-note.test.ts`, `tool-call-hooks.test.ts` e o T81 de
  `test/e2e/tools/shell.e2e.test.ts`.
- Reverter: `NYCODE_BASH_ARG_NOTE=0`; para tirar o item, apagar `missing-argument-note.ts` e o seu uso em
  `tool-call-hooks.ts`, a variável e o braço.

## ADR-0068: um processo deixado com caminho relativo traz um lembrete depois do resultado (2026-12-23, aceita)

- Contexto: o pedido escreve um arquivo por caminho absoluto e o modelo o passa, por caminho relativo, a um processo que
  fica rodando; quem olha o processo não sabe de que arquivo se trata. Em `install-windows-3.11` (Terminal-Bench 2.1)
  isso aconteceu em 34 de 42 execuções guardadas, com 4 acertos; com o caminho inteiro, 5 de 8. Uma frase na descrição
  da ferramenta (H-N6) foi medida e reprovada. Sondas em 40 estados guardados mostraram que o canal decide: o mesmo
  aviso é seguido em 5 de 40 no resultado da ferramenta e em 40 de 40 numa mensagem do usuário depois dele (34 de 40 com
  o texto final, que também diz quando não reiniciar), como a documentação do provedor recomenda
  ([pesquisa](research/2026-12-22-canal-dos-avisos.md)).
- Opções: (a) manter; (b) a frase na descrição da ferramenta; (c) o aviso no resultado; (d) um lembrete depois do
  resultado; (e) trocar o caminho no comando antes de executar; (f) uma linha no prompt de sistema.
- Decisão: (d), item 17 da spec 0002 (`src/extensions/headless-lean/processes/left-running.ts`), só no `-p` de topo e no
  Linux. A (e) muda o que o modelo pediu e erra com aspas e variáveis do shell. A (f) também muda a decisão ("Start a
  program that you leave running with full paths, as the request writes them.": 40 de 40 sondas, contra 6 de 40) e é
  mais simples de manter; perde por somar ~20 tokens a todo pedido, numa folga de 165 que outras hipóteses disputam, e
  por agir em toda execução, o que pede medir também as outras tarefas. É a troca a fazer depois, se sobrar prefixo. O
  texto pede para reiniciar com o caminho do pedido, a não ser que isso perca ou repita trabalho, e leva só o número do
  processo e o caminho do pedido: naquele canal um texto de fora da conversa ganharia autoridade de instrução. O script
  de um interpretador não conta. O braço de controle é `nycode-left-running-off`. Adotada pela regra da ADR-0060 no A/B
  pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn15-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): `install-windows-3.11` 10 de 12 contra 0 de 12; US$/acerto 0,983 no agregado. É
  uma tarefa de 81, sem tarefa de guarda no A/B: o lembrete quase não aparece fora dela.
- Consequências: nenhum token a mais no pedido; uma mensagem a mais quando o lembrete aparece (nas execuções guardadas
  do Terminal-Bench, quase só nessa tarefa). Em três casos escritos para achar dano (estado em memória, trabalho que
  roda uma vez só, script do usuário) as 24 execuções com o lembrete passaram. O ganho só foi visto numa tarefa. Fica a
  regra para outros avisos do harness: no resultado da ferramenta, fatos; uma ação que o modelo não pediu, num lembrete
  depois dele. Testes: `test/extensions/headless-lean/left-running.test.ts`,
  `test/suite/extensions/headless-left-running.test.ts`, `test/core/settings/settings-keys.test.ts` e o T82 de
  `test/e2e/tools/shell.e2e.test.ts`.
- Reverter: `NYCODE_HEADLESS_LEFT_RUNNING=0` ou `harness.headless.leftRunning: false`; para tirar o item, apagar
  `left-running.ts`, o uso em `index.ts`, a chave e o braço.

## ADR-0069: no `-p`, a espera que o modelo limitou acima de 120 s devolve a vez em 120 s (2026-12-23, aceita)

- Contexto: o modelo limita um programa que pode não acabar (`timeout 590 node vm.js`) e espera o limite inteiro em
  primeiro plano. Em 26 de 42 execuções guardadas de `make-doom-for-mips` o prazo da tarefa acabou nessa espera
  ([pesquisa](research/2026-12-22-espera-que-nao-acaba.md)). No Claude Code a ferramenta devolve a vez em 120 s por
  padrão. Numa sessão com UI o Nycode já faz isso (ADR-0044); no `-p` o comando para no timeout.
- Opções: (a) manter; (b) 120 s para todo comando, como o Claude Code: medido antes, −3,1 pp (H9), porque corta
  compilações que o modelo queria esperar; (c) parar o programa aos 120 s; (d) deixá-lo seguir em segundo plano, só
  quando o próprio modelo o limitou acima disso; (e) devolver a `run` ao `-p` (o item 7 da spec 0002 a tirou, e o aviso
  de término pode não chegar antes do fim).
- Decisão: (d), item 18 da spec 0002 (`src/extensions/headless-lean/processes/long-run.ts`), pelo trap da spec 0008. A
  (c) perde o trabalho de quem só era lento. O aviso passa a dizer como parar o programa com tudo o que ele abriu: o pid
  que ele dava era o de um subshell, e matá-lo deixava o programa vivo. Adotada pela regra da ADR-0060 no A/B
  pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn1b-ab-prereg.md`, o mesmo da ADR-0061, com os dados;
  [registro](bench/goal-2026-12-18.md)): as seis tarefas medidas 23 contra 18 de 60, com IC90 da diferença de -0,03 a
  0,20: `make-doom-for-mips` 9 contra 0 de 10, `train-fasttext` 8 contra 4, as outras quatro 6 contra 14 de 40; guarda
  71 contra 69 de 76; internas 144 contra 144 de 150; US$/acerto 1,018 no TB e 1,005 nas internas. O ganho vem das duas
  tarefas que entraram depois de resultado do emulador, e o A/B não separa o lembrete da vez que volta.
- Consequências: o primeiro pedido não muda. O programa pode passar do fim da execução, até o limite que o modelo
  escreveu. Sem streaming no `-p` nesses comandos. Com sandbox, subagente ou chamada de script nada muda. Testes:
  `test/extensions/headless-lean/long-run.test.ts`, `test/suite/extensions/headless-long-run.test.ts`,
  `test/core/tools/shell/bash-timeout.test.ts` e o E2-52.
- Reverter: `NYCODE_HEADLESS_LONG_RUN=0` ou `harness.headless.longRun: false`.

## ADR-0070: no `-p`, um resultado digitado sem rodar programa nenhum volta uma vez para conferência (2026-12-23, aceita)

- Contexto: em 83 de 3.412 execuções guardadas do Terminal-Bench que terminam com resposta, a execução só olhou arquivos e
  gravou o resultado com `echo`, `printf` ou here-document: 46% delas falham, contra 15% de todas
  ([pesquisa](research/2026-12-23-resultado-digitado.md)). O lembrete da ADR-0061 não alcança (são turnos de menos de 8
  chamadas) e não ajuda: o modelo relê a resposta e diz `OK`.
- Opções: (a) manter; (b) disparar pela dúvida declarada na resposta: medido antes, o modelo a declara quase com a mesma
  frequência quando acerta; (c) dar o lembrete da ADR-0061 também a esses turnos: 2 de 9 no emulador; (d) um pedido
  próprio, disparado pelo que a execução fez; (e) uma linha no pedido inicial: custa em toda execução.
- Decisão: (d). `harness.typedResultCheck` (env `NYCODE_TYPED_RESULT_CHECK`, que vence o arquivo), padrão `true`. O
  `completion-gate/typed-result.ts` lê os comandos do turno com o léxico do guarda de permissões: todo comando só olha,
  move ou digita texto, e ao menos um grava um arquivo com texto digitado. O que ele não entende (outra ferramenta,
  substituição, programa fora da lista, executável chamado por um caminho do projeto) conta como programa, e o pedido
  não vem; um texto digitado só em `/tmp` é nota do próprio modelo e também não o dispara. O texto pede para refazer a
  conta com um programa, se um puder, comparar e corrigir. Uma vez por turno, com as mesmas exclusões da ADR-0061, no
  lugar do lembrete dela. O braço de controle é `nycode-typed-result-off`. Adotada pela regra da ADR-0060 no A/B
  pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn19-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): `chess-best-move` 19 de 20 contra 2 de 20; as 17 execuções que receberam o
  pedido rodaram um programa e acertaram; 39 contra 38 de 40 nas duas tarefas de guarda, com custo 1,53 vez nelas;
  US$/acerto do agregado 0,990. É uma tarefa de 81.
- Consequências: o primeiro pedido não muda. O turno alcançado ganha de uma a quatro chamadas (US$ 0,003 a 0,016 no
  emulador) e pode instalar um programa (`pip install`). Prosa digitada também dispara; o texto diz "se um programa puder",
  e nos casos feitos para isso o modelo respondeu `OK` sem mexer no arquivo. Resultado gravado pela ferramenta `write` não
  dispara: não apareceu nos dados. Sessões com UI e subagentes não mudam. Testes:
  `test/extensions/completion-gate/typed-result.test.ts`, `test/suite/extensions/headless-typed-result.test.ts`,
  `test/core/settings/settings-keys.test.ts` e o T83 de `test/e2e/tools/extensions-gates.e2e.test.ts`.
- Reverter: `harness.typedResultCheck: false` ou `NYCODE_TYPED_RESULT_CHECK=0`; para tirar o item, apagar
  `typed-result.ts`, `TYPED_REMINDER`, o ramo dele em `completion-gate/index.ts`, a chave e o braço.

## ADR-0072: a paridade do `-p` mantém a frase que manda conferir o resultado (2026-12-23, aceita)

- Contexto: a ADR-0055 tirou do `-p` de topo a seção `<headless>` inteira, e com ela a regra de conferir o resultado
  contra o pedido, linha a linha. Na rodada (i) da meta de 2026-12-18 o Nycode ficou atrás do Claude Code em duas
  tarefas internas, `multi-timekit` (1 de 3 contra 3 de 3) e `plan-people-store-v2` (0 de 3 contra 2 de 3), as duas por
  uma regra do pedido que a execução não conferiu.
- Opções: (a) manter sem a seção; (b) devolver a seção inteira; (c) devolver só a frase da conferência.
- Decisão: (c), item 13 da [spec 0002](specs/0002-headless-lean.md): `harness.headless.verify` (env
  `NYCODE_HEADLESS_VERIFY`), ligado por padrão. O braço de controle é `nycode-verify-off`. Adotada pela regra da
  ADR-0060 no A/B pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn8-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): `multi-timekit` 19 de 20 contra 3 de 20, `plan-people-store-v2` 13 de 20 contra
  5 de 20, 140 contra 138 de 144 nas outras internas (141 sem contar como falha três do controle que passaram e perderam
  a conexão no fim), US$/acerto interno 1,117 (IC90 1,086 a 1,147) e Terminal-Bench 2.1 53 contra 53 de 88. As internas
  do A/B rodaram com servidores MCP declarados nos dois braços, contra o pré-registro.
- Consequências: 67 tokens a mais no prefixo em cache e 14,5% a mais de custo por execução nas internas. O resto da
  seção continua fora: um pedido de plano ou contraditório segue sem regra própria. Num emulador, com um diretório de
  nome neutro, a frase levou o modelo a escolher sozinho em 3 de 18 pedidos vagos ou contraditórios (0 de 18 sem ela),
  dizendo na resposta o que escolheu.
- Reverter: `NYCODE_HEADLESS_VERIFY=0` ou `harness.headless.verify: false`; para tirar o item, voltar `headless` a
  `PARITY_SECTIONS` em `parity.ts`, apagar o parâmetro `verify` de `parityPrompt` e a chave.

## ADR-0073: sem teste em jogo, a conferência do `-p` copia cada regra do pedido (2026-12-23, aceita)

- Contexto: a frase de verificação do `<headless>` (`harness.headless.verify`, spec 0002, item 13) levou
  `plan-people-store-v2` de 5 para 13 de 20. As que ainda falham repetem na asserção a leitura errada que está no
  código: os dois saem de memória, na mesma mensagem. Quando a regra do pedido é copiada acima da asserção, passam 87 de
  88 execuções; sem ela, 112 de 182 ([pesquisa](research/2026-12-23-regra-copiada-da-frase.md)).
- Opções: (a) manter a frase em todo pedido; (b) mandar copiar as regras em todo pedido: funciona (20 de 20), mas quem
  pede testes deixa de recebê-los no projeto (0 de 48 entregues); (c) a mesma, com a exceção dita na frase: o modelo
  passa a copiar menos (14 e 17 de 20); (d) o Nycode escolhe a frase pelo pedido e pelo projeto.
- Decisão: (d). No `-p` de topo com a paridade, a frase passa a ser `HEADLESS_QUOTE_RULES` (escrever a conferência antes
  do trabalho, num arquivo temporário, com cada regra do pedido copiada num comentário acima da asserção dela; pular
  quando nenhum arquivo muda) só quando as duas coisas valem: o primeiro pedido não fala em teste nem aponta para um
  documento que pode pedir (`MAY_WANT_TESTS`), nem pede o melhor resultado possível (`ASKS_BEST`), e o diretório de
  trabalho está num repositório git em que `testFilesOf` (`extensions/_shared/project/test-files.ts`) não vê arquivo de
  teste. No resto fica a frase de antes, sem mudança; a varredura incompleta também cai nela. A escolha vale para a
  sessão, também quando outro processo a retoma, porque o prefixo em cache não pode mudar no meio. Adotada pela regra da
  ADR-0060 no A/B pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn25-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): `plan-people-store-v2` 20 de 20 contra 11 de 20, com a frase da H-N8 nos dois
  braços; os três casos de pedido vago ou contraditório 60 contra 57 de 60, as outras sete tarefas de plano 35 contra 35
  de 35; US$/acerto 1,034 nas 11 tarefas em que o pedido muda. É uma tarefa de 50.
- Consequências: nesses pedidos o prefixo cresce 34 tokens; nos outros não muda. No emulador, 20 de 20 na tarefa-alvo
  contra 5 de 20, nenhuma perda nas outras sete tarefas do mesmo tipo, custo 0,99 nas oito e 1,17 em pedidos pequenos do
  dia a dia. O ganho foi visto numa tarefa só, e a frase foi escolhida nela. Num pedido de "o mais rápido possível" a
  frase nova faz o modelo parar na primeira versão certa (quatro casos de fora do bench: 0,84 vez a velocidade), por
  isso ele fica de fora. Um pedido de testes numa língua que `MAY_WANT_TESTS` não cobre recebe a frase nova, e os testes
  podem ficar em `/tmp`. Uma mudança só de texto (um guia, comentários do código) também a recebe, porque muda um
  arquivo, e pode ganhar uma conferência que ninguém precisava. Testes:
  `test/extensions/_shared/project/test-files.test.ts`, `test/extensions/headless-lean/parity.test.ts` e o J4-25 de
  `test/e2e/modes/print-parity.e2e.test.ts`.
- Reverter: `harness.headless.verify: false` ou `NYCODE_HEADLESS_VERIFY=0` tira a frase inteira; para tirar o item,
  apagar `HEADLESS_QUOTE_RULES`, `MAY_WANT_TESTS` e `pickSentence`, e `test-files.ts` se nada mais o usa.

## ADR-0074: um pedido que fixa uma data passada acrescenta uma frase à conferência do `-p` (2026-12-23, aceita)

- Contexto: numa execução sem interface, quem pede algo "em agosto de 2025" recebe o que os dados de hoje dizem, com um
  aviso de que a data não foi conferida ([pesquisa](research/2026-12-23-pedido-com-data-passada.md)). A condição é lida
  e não é cumprida, em tarefas diferentes.
- Opções: (a) uma frase geral para todo pedido: a frase de verificação já pede uma asserção por regra, e a falha fica;
  (b) devolver a vez ao modelo quando ele para: custa turnos em toda execução, e o que se baixou já é de hoje; (c) uma
  frase a mais só nos pedidos que têm a data, que o Nycode lê antes de chamar o modelo.
- Decisão: (c). `extensions/headless-lean/request-traits.ts` (`fixesPastDate`) lê o primeiro pedido, e a frase de
  verificação do `<headless>` ganha no fim `HEADLESS_DATE`: o que se baixa é de hoje, voltar à data pelo commit, pela
  versão ou pela cópia arquivada, sem filtrar por julgamento. A escolha vale para a sessão. Adotada pela regra da
  ADR-0060 no A/B pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn28-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): `mteb-leaderboard` 20 de 20 contra 5 de 20; a outra tarefa do TB em que o
  pedido muda, `sparql-university`, 18 contra 20 de 20 (o veto era em -3); US$/acerto 0,993 no agregado. É uma tarefa de
  81, e o controle já tinha as frases da H-N8 e da H-N25: na rodada (i), sem elas, a tarefa passou em 3 de 4.
- Consequências: fora desses pedidos nada muda. Em três repositórios de fora do bench, 20 de 20 contra 9 de 20, a 1,17
  vez o custo. O traço são palavras em inglês, português e espanhol; um que escapa só deixa a frase de antes. Duas
  outras frases por traço caíram antes do A/B: "o mais rápido possível" (melhora o resultado, mas nenhuma tarefa medida
  o mostra) e "o programa vai rodar em outras entradas" (melhora casos de fora do bench e não muda a tarefa que a
  motivou). Testes: `request-traits.test.ts` e `parity.test.ts`, em `test/extensions/headless-lean/`.
- Reverter: `harness.headless.verify: false` ou `NYCODE_HEADLESS_VERIFY=0` tira a frase inteira; para tirar só esta,
  apagar `HEADLESS_DATE`, `fixesPastDate` e o uso deles em `index.ts`.

## ADR-0075: no `-p`, a vez volta no 20º minuto da execução, com o tempo decorrido (2026-12-24, aceita)

- Contexto: o modelo dá até 30 minutos a uma conferência do que já terminou e espera por ela em primeiro plano. Metade
  das execuções guardadas de `schemelike-metacircular-eval` tinha a resposta certa no disco e acabou no prazo, sem
  resposta ([pesquisa](research/2026-12-24-relogio-da-execucao.md)). A ADR-0069 só age quando o limite está no comando.
- Opções: (a) manter; (b) devolver a vez cedo (5 minutos) em toda chamada longa: alcança compilações e treinos que o
  modelo precisa esperar, e o aviso o faz cortar uma busca de parâmetros; a troca parecida já custou 3,1 pp (H9);
  (c) baixar o teto de 30 para 10 minutos: mata ou solta trabalho em toda execução, e o modelo não sabe quanto tempo já
  passou; (d) agir só no 20º minuto, com o tempo decorrido e a condição de parar escrita.
- Decisão: (d), item 20 da spec 0002 (`src/extensions/headless-lean/processes/run-clock.ts`), pela adoção do processo
  que as sessões com UI já usam (ADR-0044), e não pelo script do item 18: o comando só muda quando a vez volta, e o
  limite que a chamada pediu continua valendo. O programa não passa do fim da execução. Adotada pela regra da ADR-0060
  no A/B pré-registrado (texto em `docs/bench/goal-2026-12-18/prereg/hn29-ab-prereg.md`, com os dados;
  [registro](bench/goal-2026-12-18.md)): `schemelike-metacircular-eval` 10 de 12 contra 4 de 12; a tarefa de guarda,
  `train-fasttext`, 11 contra 8 de 12; US$/acerto 0,990 no agregado. É uma tarefa de 81, e o aviso apareceu em 5 das 12
  execuções do tratamento: parte da diferença é sorte do controle. O A/B mediu a primeira forma, com o script do item 18
  e o mesmo aviso; a revisão de código a trocou por esta, que a conferência da cabeça integrada mede.
- Consequências: o primeiro pedido não muda, e uma execução que acaba antes do 20º minuto também não. Nas execuções
  guardadas a regra alcança três tarefas do Terminal-Bench, mais uma ou outra execução isolada. Uma execução longa de
  verdade gasta uma volta a cada 10 minutos de espera. Testes: `test/extensions/headless-lean/long-run.test.ts`,
  `test/suite/extensions/headless-long-run.test.ts` e `test/core/settings/settings-keys.test.ts`.
- Reverter: `NYCODE_HEADLESS_RUN_CLOCK=0` ou `harness.headless.runClock: false`.
