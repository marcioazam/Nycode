# Auditoria SOTA delta de `packages/*/src` (2026-12-17)

As auditorias `soteiros` por pacote (2026-12-09 a 2026-12-12) leram o código até o PR #615 (`6f66a75b17`), e todo
FINDING delas está fechado (`docs/bench/goal-2026-12-11-soteiros-ledger.json`). Depois disso entraram em
`packages/*/src` os PRs #592 (handles do índice de contexto), #598 (suíte E2E offline e as correções que ela pediu),
o #616 (lock de escrita das configurações) e o #640 (pedido enxuto de paridade no `-p`): 63 arquivos, cerca de 1.000
linhas, cada um com revisão de código, nenhum com auditoria SOTA. Esta auditoria cobre só esse delta, no `main`
`5b6cf9751c`, para o critério (c) do goal de 2026-12-11 ("cada pacote auditado com soteiros sem FINDING aberto").

## Método

- Quatro lanes só de leitura (agente `sota-auditor`, com a skill de auditoria SOTA), uma por área: (1) headless,
  índice de contexto, configurações e `main.ts`; (2) sessões em segundo plano, subagentes e RPC; (3) compactação, hooks
  e ferramentas; (4) UI e TUI. Cada lane leu os trechos alterados e o código que eles chamam, com as facetas de
  segurança, confiabilidade, contratos e UI.
- Toda saída de auditor passou por uma segunda leitura independente (`code-reviewer`, outro modelo), que confirmou ou
  rejeitou cada FINDING no código, com o caminho do gatilho, antes de qualquer correção.
- Correções com teste primeiro: cada teste novo falhou pelo motivo do achado antes da correção e passou depois.

## Resultado

16 FINDINGs dos auditores: 12 confirmados (severidade baixa ou baixa a média) e 4 sem defeito. Nenhum dos 12 muda o
que o modelo recebe no `-p` (pedido, esquemas, resultados de ferramenta), com duas exceções estreitas: o F3-5 só no
caminho de falha da compactação e o F3-2 só com o LSP experimental ligado.

| Id | Onde | Defeito | Correção | Teste (vermelho antes) |
|---|---|---|---|---|
| F1-1 | `core/background-sessions/daemon.ts`, `main.ts` | `stop`/`kill` agendavam o sinal antes da limpeza: socket e lock da sessão ficavam | `createBgStopHook`: limpa primeiro, com espera de no máximo 2 s | `hardening.test.ts` (ordem antiga: lock e socket no sinal; sem o limite: timeout); E2E I1-8 |
| F1-2 | `core/settings/settings-manager.ts` | `editorPaddingX` não numérico virava NaN | valor não finito lê como o padrão | `settings-display.test.ts` |
| F2-1 | `core/background-sessions/client.ts` | `respawn` de daemon travado deixava `stopped` sem lock; nova tentativa abria um segundo escritor | o status `running` volta antes do erro | `respawn.test.ts` |
| F2-2 | `client.ts` | `respawn` passava o `NYCODE_BG_WORKTREE` de quem chamou; `rm` depois podia remover o worktree e o branch dele | a variável só vai quando a sessão tem worktree | `respawn.test.ts` |
| F3-1 | `extensions/claude-skills/index.ts` | `--no-skills`/`--bare` registravam comandos `/<plugin>:<skill>` | sem sincronizar skills de plugin nesses modos | `plugin-skills.test.ts` |
| F3-2 | `extensions/lsp/` | `lsp_diagnostics` dava `clean` depois de editar quando só havia publicação antiga sem versão | após sincronizar, publicação sem versão só vale se veio depois da edição | `reactive-diagnostics.test.ts`, `lsp-v2.test.ts` |
| F3-4 | `core/compaction/compaction.ts`, `summarization.ts` | o motivo do fallback gravava o erro do provedor sem redação | `redactSecretsText` no motivo | `algorithmic-summary.test.ts` |
| F3-5 | `core/agent-session/compaction/summarization.ts` | falha passageira ao resolver o pedido de resumo abortava a compactação (ADR-0026 prevê o fallback) | mesma recuperação da chamada do modelo; erro não recuperável sobe | `compaction-wiring.test.ts` |
| F4-2 | `extensions/code-blocks/index.ts` | `markdown.mermaid` mudado em `/settings` só valia numa nova sessão | lido na hora de desenhar | `mermaid.test.ts` |
| F4-3 | `core/extensions/runner.ts`, `runner/state.ts` | `/cd` em ACP/SDK dizia que mudou e não mudava | o padrão recusa a troca (`NO_CWD_SWITCH` passou para `core/cwd-switch/`) | `runner/switch-session-default.test.ts` |
| F4-4 | `extensions/sheet-dialogs/overview-panel.ts` | `/painel` não fazia nada em RPC/ACP | avisa fora da TUI | `overview-panel.test.ts` |
| F4-5 | `core/extensions/runner/ui-prompt-tracker.ts` | eventos `ui_prompt_*` para diálogos no-op | os diálogos no-op passam direto | `runner/ui-prompt-tracker.test.ts` |

Sem defeito:

- F1-3 (prazo do lock de configurações com `Date.now()`): limitado a 200 ms ou 5 s; só um salto do relógio para trás
  alonga a espera. Nota.
- F2-3 (ferramentas de cross-session depois de desligar): a troca de sessão recria a extensão; sobra só a mudança de
  `/settings` no meio da sessão, com saída apenas. Nota.
- F3-3 (hook com bloqueio JSON e exit 0 reportado como sucesso): o contrato documentado classifica pelo código de
  saída. Nota.
- F4-1 (`showOverlay` muta as opções): proposital; o host relê as opções a cada quadro e o sticky-prompt depende disso.
  Rejeitado.

Notas sem defeito sobre o caminho do `-p`: o corte de `</project_context>` em `headless-lean/parity.ts` falha sem dano
(a seção só não sai); `read-parity.ts` esconde `pages`/`allow_large` do esquema por desenho (spec 0002), e o esquema
real ainda aceita os dois.

## Não avaliado

- Execução sob carga real dos caminhos de daemon e LSP além dos testes; servidores LSP reais que omitem `version`.
- Código anterior ao `6f66a75b17` fora dos trechos alterados (coberto pelas auditorias de 2026-12-09 a 2026-12-12).
