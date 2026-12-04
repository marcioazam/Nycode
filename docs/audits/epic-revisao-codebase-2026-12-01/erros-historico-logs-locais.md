# Histórico de erros: logs, traces e debug locais (regra 10 do GOAL.md)

Varredura de 2026-12-04 por assinatura (contagens agregadas; nenhum conteúdo de sessão copiado). Fontes lidas:
`~/.nycode/agent/crashes.json` (4 entradas), `diag/diag.jsonl*` (5169 eventos), `diag/traces.jsonl*` (spans com
`status.code = 2`), `mcp.log`. `~/.local/state/nycode-runs/*.log` (1231 logs, 1,6 GB; a maioria de outros projetos: nybot,
bedrock). Sessões JSONL (`errorMessage` agregado por assinatura), logs do épico (`~/.local/state/nycode-epic/`, 11 logs, nenhuma
falha; o `FAIL` de `tui-tests-drain4.log` é o resumo `fail 0`) e logs do harness do bench (`~/.local/state/bench/`, 281
`*.log`; o resto são transcrições de tarefas). Todas as fontes locais da regra 10 foram lidas. As fontes do GitHub, da CI e dos relatórios
estão em `erros-historico.md` (lane HIST-A).

## Defeitos do produto (corrigir com teste)

| id | assinatura | ocorrências | onde | status |
|---|---|---:|---|---|
| L-001 | `TypeError: undefined is not an object (evaluating 'this.cachedLines')` em `render`, exceção não tratada que derruba o processo | 2 (2.0.2 e 2.0.3) | stack do build `2.0.3-3263d0c-trust` extraído do bundle: o quadro do card chamava `e.nativo().render` solto (`Text.render` lê `this`) ao expandir com Ctrl+O | já corrigido: `19ebe79d5` (#496), teste `test/extensions/transcript-rendering/tools/cards/result-frame.test.ts` passa no épico (10/10) |
| L-002 | `SessionLockError: Session file is already open for writing by pid N` encerra como `fatal_error` | 2 (2026-12-02, 2.0.3) | `/resume` de uma sessão aberta por outro processo (`switchSessionInner` → `SessionManager.open`) | já corrigido depois do crash: `276da8865` (#512, 2026-12-03) mostra erro em vez de crash; teste `test/interactive-mode-resume-locked-session.test.ts` passa no épico (1/1; o arquivo veio da main fora do layout espelhado: fila de estrutura). Resto: no `/cd` (`core/cwd-switch/transition.ts`) um lock tomado por outro processo cai no `rollback`, que tenta abrir de novo e termina em erro fatal; vai para a lane de core |
| L-003 | `Truncated response recovery failed after one compact-and-retry attempt.` e `Context overflow recovery failed after one compact-and-retry attempt.` | 6 + 3 | `core/compaction` e recuperação de overflow | aberto: verificar se a falha do resumo é propagada com a causa |
| L-004 | `Compaction failed: Nothing to compact (session too small)` registrado como erro de span | 1 | `/compact` manual numa sessão pequena: `manual-compaction.ts:56` lança e o core emite `session_compact_failed` (contrato público, sem campo que distinga recusa de falha); `extensions/diagnostics/index.ts:585` registra | não é defeito: a operação pedida falhou e o erro mostrado está certo; separar recusa de falha mudaria o evento público por 1 ocorrência |
| L-005 | `ENOENT ... skills/plan-workflow/SKILL.md` | 12 | a skill existe em `packages/coding-agent/resources/skills/plan-workflow/`; o modelo tenta `~/.nycode/agent/skills/plan-workflow/SKILL.md` porque o `ref/delivery-and-orchestration.md` do harness pessoal diz só `skills/plan-workflow` | fora do repositório: harness pessoal (sugestão ao dono: apontar `/skill:plan-workflow`); sem defeito do produto |
| L-006 | `/subagents-setup project needs a trusted project (/trust).` como ERROR | 11 | `extensions/subagent` | aberto: nível e texto da mensagem |
| L-007 | `Antigravity ACP session/prompt timed out: no progress for 600000ms` | 3 | `extensions/antigravity-acp` | aberto: lane EXT24 revisou a área; confirmar |
| L-008 | testes de `test/harness/question/question-nav.test.ts` com `Test timed out` (19 casos numa rodada, caminho antigo, hoje `test/extensions/question/`) | 1 log | lentidão ou espera de tecla sem fim sob carga | aberto: rodar o arquivo no gate final; se repetir, é flaky e se corrige |
| L-009 | `TypeError: nycode.events.on is not a function` em `extensions/todo/index.ts:251` a partir do stub de `todo-collapse.test.ts` | 1 log | stub de teste sem `events` | aberto: conferir se o teste atual já dá `events` |
| L-010 | `errorMessage` da Anthropic mostra o corpo JSON cru (`429 {"type":"error","error":{"type":"rate_limit_error",...`), sem extrair `error.message` | 147 (rate limit) + 25 (auth) + 11 (invalid_request) + 4 (permission) | provedor `anthropic-messages` em `packages/ai` | aberto, lane própria: `anthropic-messages.ts:501` usa `withCauseDetail(error)`, que mantém o `429 {json}` do SDK; os irmãos Google, OpenAI e Azure usam `formatProviderError`. Os classificadores (`utils/errors/overflow.ts`, `auto-resume`) leem esse texto: trocar o formato pede teste dos classificadores antes |
| L-011 | `ACP connection closed` como erro final da resposta | 137 (sessões até 2026-12-03) | `extensions/antigravity-acp` (processo do agente encerra) | aberto, lane ACP-L011: o texto vem do SDK `@agentclientprotocol/sdk` (`core/jsonrpc.js`, `Error(\"ACP connection closed\")` sem causa); a causa real (código de saída e `stderrTail`) fica em `processFailure` de `acp/protocol/connection.ts:109`, que perde a corrida quando o fechamento do stream chega antes |
| L-012 | `503 credential validation failed` | 19 | texto do servidor da Anthropic (HTTP 503), não do Nycode; `auto-resume` já o trata como transitório (`test/extensions/auto-resume/index.test.ts:114`) | falso como defeito do produto: externo, já coberto |

## Harness pessoal e provedores (fora do código do repositório ou externos)

| id | assinatura | ocorrências | nota |
|---|---|---:|---|
| L-101 | hook `Status · statusline-capture.sh · saiu N` e `Status · node · timeout` | 30 + 6 | hook do harness pessoal; verificar o script |
| L-102 | hooks lentos (`SubagentStart`, `Status`, `SessionStart` acima do limite do detector) | 19 + 19 + 15 | desempenho dos hooks do harness |
| L-103 | Devin rejeita a versão do cliente (`Windsurf version is out of date`) | 79 + 7 em compactação | provedor externo; avaliador do goal pausa por isso |
| L-104 | Google `oauth-personal` só como cliente fino | 49 | política do provedor |
| L-105 | limites de cota e 429 (Anthropic, Codex, Devin, Antigravity) | ~300 | esperado; verificar só se o auto-resume e a mensagem estão corretos |
| L-106 | resumo bloqueado pelos termos da Anthropic (engenharia reversa) | 9 | já tratado pelo `compaction.algorithmicFallback` (memória de 2026-12-02) |
| L-107 | `perplexity_search: No available search model for tier 'unknown'` | 11 | MCP externo |
| L-108 | `RuntimeError: Engine cp failed` (cópia de artefato que a tarefa não gerou) e `Could not resolve container for compose service 'main'` | ~120 + 18 | biblioteca externa `harbor` (`harbor/environments/docker/docker_unix.py`), não o `bench/` do repositório; o bench já conta a tarefa como falha do braço |

## Avisos de ferramenta (comportamento esperado do guard, sem defeito)

Bloqueios do plan mode (100), `sleep` em primeiro plano (89), timeout acima do teto (79), `rm` recursivo forçado
(47) e `pkill -f` que casa com o próprio shell (29). São o guard funcionando; nada a corrigir.

Nas sessões, os demais erros são de cota, rede (`EAI_AGAIN`, `ENETUNREACH`), abortos pedidos (465 `Operation aborted`) e
políticas de provedor (L-103 a L-106); nenhum defeito do produto.
