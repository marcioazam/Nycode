# 23. TUI (e desktop como papel): Kimi Code x nycode

Escopo: a biblioteca de TUI (fork comum do `packages/tui` upstream) e a TUI do produto. `apps/desktop`, `apps/vis`,
`apps/vscode` e os pacotes `app-*` entram só como papel (decisão 1 do STATUS); o par do nycode é o protótipo `apps/p2`.

## Kimi Code

1. `packages/pi-tui` é fork do `packages/tui` upstream: 46 de 48 arquivos de `src/` com o mesmo nome no nycode, 11 idênticos;
   `native/*` só muda branding (nota de `inventario/pi-tui-01.md`).
2. Só no fork do Kimi: agendador de animação compartilhado (`packages/pi-tui/src/animation-frame.ts:28`); detector de
   colagem sem bracketed paste que segura `Enter` por 120 ms após rajada (`PasteBurst`, `packages/pi-tui/src/paste-burst.ts:15`);
   linha mais larga que o terminal é cortada com `sliceByColumn` em vez de derrubar a TUI
   (`packages/pi-tui/src/tui-main-screen.ts:306-323`); OSC 7501 hierárquico com filhos e passthrough de tmux
   (`packages/pi-tui/src/program-status.ts:32-34`); URLs nuas cortadas com parênteses CJK balanceados
   (`packages/pi-tui/src/components/markdown.ts:52-117`); clique alinhado a grafema largo no scroll horizontal
   (`packages/pi-tui/src/components/input.ts:470-475`).
3. TUI do produto (`apps/kimi-code/src/tui/kimi-tui.ts:383`): transcrição dobrável por turno com densidades, chips no
   cabeçalho das tools (`+N/-N`, bytes, tempo), marcação de tool call truncada por `max_tokens`
   (`apps/kimi-code/src/tui/components/messages/tool-call.ts:280`), exportação Markdown
   (`apps/kimi-code/src/tui/utils/export-markdown.ts:223`), sonda de latência `input → render`
   (`apps/kimi-code/src/tui/utils/input-latency.ts:58`), pesquisa de satisfação e painel `NotifyUser`.

## nycode

1. `packages/tui` à frente do fork em: teclas Kitty F1-F12 e caches (`packages/tui/src/keys.ts`), `stdin-buffer` com
   limites de colagem, grafemas, LaTeX com teto de profundidade, cache incremental de markdown por bloco, remoção de
   comentários HTML, loader sincronizado ao relógio e saneamento de controles na colagem do `input`
   (`packages/tui/src/components/input.ts:407-422`) (notas de `pi-tui-01` e `pi-tui-02`).
2. Linha mais larga que o terminal grava `nycode-tui-crash.log`, para a TUI e lança erro
   (`packages/tui/src/tui-main-screen.ts:521-548`): um componente de extensão com bug derruba a sessão interativa.
3. OSC 7501 só do estado raiz (`packages/coding-agent/src/modes/interactive/program-status-reporter.ts`); exporta JSONL e
   HTML (`packages/coding-agent/src/core/session-export.ts:32`); `sticky-prompt` equivale à mensagem fixa do usuário.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Linha larga demais | corta e segue | derruba a TUI | Kimi: um bug de componente não mata a sessão |
| Colagem sem bracketed paste | segura `Enter` | envia | Kimi: evita submit acidental em terminais antigos |
| Teclado, markdown, grafemas | base upstream | mais maduro | nycode |
| Transcrição | dobrável por turno | bloco por tool | Kimi em sessões longas; UX |
| Tool call truncada por `max_tokens` | marcada | não marcada | Kimi em clareza |

## Candidatos a achado

1. **KD21. Cortar linha larga demais em vez de derrubar a TUI** (A): registrar no log e truncar com
   `truncateToWidth`. Custo: P (`packages/tui/src/tui-main-screen.ts:521-548`). Novo; muda um comportamento
   intencional herdado do upstream (falhar alto), então a spec mantém o log e um aviso.
2. **KD22. Detector de rajada de colagem sem bracketed paste** (A): segurar `Enter` por 120 ms após 8 caracteres em até
   8 ms. Custo: P (`packages/tui/src/components/editor.ts`). Novo; MIT com atribuição.
3. **KD23. Alinhar clique a grafema largo e parênteses CJK em URL** (A): correções pequenas do fork. Custo: P
   (`packages/tui/src/components/input.ts`, `markdown.ts`). Novo.
4. **KD24. Transcrição dobrável, chips, exportação Markdown, sonda de latência, pesquisa** (C): UX de produto, fora do
   foco de custo e acerto; o codex achado 38 já cobre guardas de render.
5. **KD25. OSC 7501 com filhos e passthrough tmux** (C, duplicado): codex achado 27 trata DCS para tmux.

## Veredito

A TUI do nycode é mais madura no núcleo; vale importar do fork do Kimi as três correções de robustez pequenas.
