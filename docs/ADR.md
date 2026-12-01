# Registro de decisões (ADR)

Decisões de arquitetura e de processo em vigor. Antes de mudar algo que uma decisão governa, leia a entrada; para
revertê-la, escreva uma entrada nova que a substitua (a antiga ganha "Substituída por ADR-NNNN").

## Formato de uma entrada nova

Baseado no MADR 4.0.0 mínimo (<https://adr.github.io/madr/>): título, contexto e problema, opções consideradas,
decisão e consequências.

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

## ADR-0010: economia de contexto: corrigir o que é defeito, medir o resto antes de ligar (2026-12-01, aceita)

- Contexto: um relatório de terceiros propôs camadas de economia de tokens. A auditoria
  (`audits/economia-contexto-2026-12-01/README.md`) mostrou que o `main` já tem os mecanismos, desligados até eval, e
  que o custo real vem do contexto relido e das quebras de cache. Reler do cache custa 0,05x da entrada e reescrever
  custa 1,25x no Opus 5.5, então uma poda que invalida o cache só compensa em casos estreitos.
- Opções: (a) ligar as flags de poda e baixar o teto de compactação agora; (b) adotar ferramentas de terceiros (RTK,
  Headroom, Context Mode); (c) corrigir os defeitos, entregar a medição e manter as flags desligadas até haver eval.
- Decisão: (c). Entram sem flag as duas correções (`core/skills.ts`: a listagem de skills nunca perde o caminho e o
  orçamento segue a janela do modelo; `core/agent-session.ts`: o limiar da compactação em pausa segue o teto de
  compactação) e o relatório `scripts/context-cost-stats.ts`. Ficam como estão `NYCODE_MICROCOMPACT`, `NYCODE_SHAKE`,
  `experimental.pruneToolResults`, `NYCODE_COMPACT_CACHE_REUSE`, `NYCODE_BASH_MINIMIZE`, `NYCODE_READ_DEDUP`,
  `NYCODE_READ_SUPERSEDE` e o teto de 250 mil tokens. (b) foi rejeitada: há equivalente nativo e quatro medições
  independentes não acharam economia de custo.
- Consequências: a reexecução dos planejadores sobre 387 compactações reais mostra efeito pequeno em tokens
  (mediana de 6,9% do contexto para o microcompact), o que não justifica ligar sem medir acerto. Mudar qualquer um
  desses padrões pede uma suíte de bench com sessões acima de 100 mil tokens, que ainda não existe. Verificar com
  `node scripts/context-cost-stats.ts --all-cwds`.
