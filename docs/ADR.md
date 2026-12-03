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
    0,33 e 0,21 (`packages/ai/src/cache-warming.ts`);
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
  pede rodada na suíte `s10` (`bench/suites/long`, tier `long`). Verificar com `node scripts/context-cost-stats.ts --all-cwds`; o registro por ação está em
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

## ADR-0020: `fast-check` declarado em cada pacote que o importa (2026-12-02, aceita)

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

## ADR-0021: limites de estrutura valem para todo código próprio, sem isenção do upstream (2026-12-02, aceita)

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

## ADR-0022: dependências importadas e não declaradas passam a ser declaradas onde são usadas (2026-12-02, aceita)

- Contexto: depois da ADR-0020, o knip 6.49.0 ainda listava 7 imports de pacotes que o `package.json` do importador
  não declara e que só resolvem pelo içamento do npm: `@nycode/mcp` e `@nycode/codemode` nos exemplos de
  `packages/agent`, `@smithy/types` em `packages/ai/src/api/bedrock/bedrock-converse-stream.ts`, `miniflare` num
  benchmark de `packages/chord/test/bench`, `@earendil-works/gondolin` nos testes do exemplo `gondolin` do
  `coding-agent` e `chalk` em `scripts/session-transcripts.ts`.
- Decisão: declarar cada um, fixo na versão que o lockfile já resolvia: `devDependencies` de `agent` (os dois pacotes
  da workspace, que não dependem de `agent`, então sem ciclo), de `chord` (`miniflare` 5.20261123.0-beta), do
  `coding-agent` (`@earendil-works/gondolin` 0.14.0, a versão do exemplo) e da raiz (`chalk` 6.0.1, o mesmo do
  `coding-agent`); `dependencies` do `ai` para `@smithy/types` 4.20.0, porque o import está em código publicado.
- Revisão de cadeia de suprimentos: nenhum pacote novo baixado; o `package-lock.json` só ganha as seis entradas de
  declaração e o install-lock do `coding-agent` ganha `@smithy/types` como dependência direta do `@nycode/ai` (já
  estava lá de forma transitiva, pelo SDK da AWS). Nenhum script de ciclo de vida novo.
- Consequências: os imports deixam de depender do içamento. `miniflare` fica numa versão beta porque é a que o
  lockfile resolvia; trocar de versão é outra decisão.

## ADR-0023: uma regra para os erros de `exactOptionalPropertyTypes` (2026-12-03, aceita)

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
  interno explícito; no `chord`, `!` com um porquê curto, porque `.claude/rules/chord-v2.md` só admite cast para
  invariante decidido que o TypeScript não expressa e veda código defensivo contra os próprios módulos.
- Consequências: as lanes aplicam a mesma regra e a registram no relatório (qual dos dois caminhos e por quê, por tipo).
  Os dois usos já feitos no épico seguem a regra: `GitSource.ref` alargado (lido só por `??`) e `resizeOptions` em
  `tool-result-images.ts` espalhado condicionalmente (o objeto de opções é repassado).

## ADR-0024: classes que chegam a código de plugin dividem-se por composição, com o estado em campos `#` (2026-12-03, aceita)

- Contexto: o limite de 800 linhas (ADR-0021) obriga a dividir `Attempt` (1661 linhas) e `ChordObject` (1603) do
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

## ADR-0025: módulos grandes do upstream divididos mantêm o caminho antigo como fachada de import (2026-12-03, aceita)

- Contexto: o limite de 800 linhas (ADR-0021) dividiu `coding-agent/src/core/extensions/types.ts` em `types/**` e
  `core/session/session-manager.ts` em `entries/`, `file/`, `listing/` e `tree/`. Os dois vêm do upstream e têm cerca
  de 900 e 200 importadores, a maioria também arquivos herdados do upstream.
- Opções: (a) repontar cada importador para o módulo que define o símbolo e apagar o arquivo antigo; (b) manter o
  arquivo antigo como fachada que re-exporta os módulos novos.
- Decisão: (b) para esses dois. Repontar cerca de 1.100 imports em arquivos do upstream criaria conflito em quase todo
  patch futuro do upstream (o custo que a ADR-0021 manda contar) sem mudar comportamento nem o grafo de import em tempo
  de execução de quem importa tipos. As demais divisões do épico repontam os importadores e apagam os re-exports
  temporários; uma nova fachada deste tipo precisa de entrada aqui.
- Consequências: `types.ts`, `session-manager.ts` (que faz `export * from "./session-api.ts"`) e `session-api.ts`
  continuam pontos de import; quem cria um símbolo novo nesses domínios o define no módulo dono e o acrescenta à
  fachada.
