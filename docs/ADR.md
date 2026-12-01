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
  Headroom, Context Mode); (c) corrigir os defeitos, entregar a medição e a suíte de sessão longa, e deixar atrás de
  flag tudo o que muda o que o modelo vê.
- Decisão: (c). Entram como padrão, por serem defeito contra o contrato documentado ou ajuste medido:
  - a listagem de skills nunca perde o caminho e o orçamento segue a janela do modelo (`core/skills.ts`);
  - `compaction.maxContextTokens` vale também entre os turnos de uma execução, como diz a documentação da chave, e
    a compactação em pausa mede contra esse teto (`core/agent-session.ts`);
  - a chance de continuação do aquecedor de cache em pausa é 0,30 e 0,20 nos dois primeiros refrescos, medida em
    0,33 e 0,21 (`packages/ai/src/cache-warming.ts`);
  - o índice de subagentes do prompt tem orçamento (`extensions/subagent/registry/registry-text.ts`).
- Ficam atrás de flag, cada uma com seu braço no bench: a poda unificada com ponteiro para o texto bruto
  (`compaction.microcompact.mode`, que desliga as outras podas enquanto ativa), `NYCODE_COMPACT_CACHE_REUSE`,
  `NYCODE_COMPACT_AT=150000`, `NYCODE_BASH_MINIMIZE`, `NYCODE_MCP_TOOL_SEARCH` e `plan.keepTools` (modo plano sem
  trocar o conjunto de ferramentas). `NYCODE_READ_DEDUP` e `NYCODE_READ_SUPERSEDE` ficam desligados e sem braço:
  releitura idêntica é 4% e o Claude Code removeu o aviso equivalente.
- Rejeitado: (b), porque há equivalente nativo e quatro medições independentes não acharam economia de custo; e
  estender o limite de 30 minutos do aquecedor, porque depois de 18 minutos a chance medida de continuação é ~0,08.
- Consequências: uma execução longa em modelo de 1M passa a compactar a 250 mil tokens em vez de ~984 mil; quem quer
  o comportamento antigo sobe o teto. As mudanças de padrão são funcionais e pedem `bench-pr`. Ligar qualquer flag
  pede rodada na suíte `s10` (`bench/suites/long`, tier `long`); a remoção das podas antigas espera essa rodada e a
  aprovação do dono. Verificar com `node scripts/context-cost-stats.ts --all-cwds`; o registro por ação está em
  `audits/economia-contexto-2026-12-01/implementacao.md`.
