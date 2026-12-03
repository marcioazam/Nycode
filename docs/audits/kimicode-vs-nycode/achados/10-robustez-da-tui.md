# 10. Robustez da TUI: linha larga, colagem sem bracketed paste, grafemas e escapes do bash

- Classe: **A** · Prioridade: P1 (item 1), P3 (demais) · Tamanho: P · Candidatos: KD21, KD22, KD23, KB14
- Áreas: [23. TUI](../comparacoes/23-desktop-vs-tui.md), [06. Shell](../comparacoes/06-shell.md)

## O que o Kimi Code faz

1. Linha mais larga que o terminal é cortada com `sliceByColumn` (`packages/pi-tui/src/tui-main-screen.ts:306-323`).
2. `PasteBurst` (`packages/pi-tui/src/paste-burst.ts:15`): 8 caracteres em até 8 ms abrem uma janela de 120 ms em que `Enter`
   vira quebra de linha, evitando submit acidental em terminais sem bracketed paste.
3. Clique alinhado à fronteira de grafema no scroll horizontal (`packages/pi-tui/src/components/input.ts:470-475`) e URLs nuas
   com parênteses CJK balanceados (`packages/pi-tui/src/components/markdown.ts:52-117`).
4. Saída de bash em primeiro plano é saneada contra escapes que mudam o estado do terminal (CHANGELOG 2.2.0).

## Como o Nycode faz

`packages/tui/src/tui-main-screen.ts:521-548`: linha larga demais grava `nycode-tui-crash.log`, para a TUI e lança erro. Um
componente de extensão com bug de largura derruba a sessão interativa. Itens 2 e 3 não existem; para o item 4, conferir se o
codex achado 27 (OSC 8/0) já saneia a saída de bash.

## Benefício

A sessão sobrevive a bug de renderização; colagens em terminais antigos não disparam prompts pela metade.

## Custo e riscos

O comportamento de falhar alto é herdado do upstream e intencional para pegar bugs; a spec mantém o log e um aviso visível, só
troca o `throw` por corte. Zero tokens.

## Licença

Kimi Code é MIT; `paste-burst.ts` portado com atribuição e aviso de copyright no cabeçalho.

## Spec de execução

1. `tui-main-screen.ts`: manter a gravação do log; trocar `this.stop(); throw` por `truncateToWidth(line, width)` e um aviso
   único por sessão no rodapé ("render bug logged to …"). Em ambiente de teste (`NYCODE_TUI_STRICT=1`) continuar lançando.
2. `components/editor.ts`: detector de rajada com os limiares acima, desligado quando o terminal anunciou bracketed paste.
3. `components/input.ts` e `markdown.ts`: as duas correções pontuais com teste de regressão.
4. Bash: se o codex achado 27 não cobrir, remover CSI/OSC/DCS que alteram modo do terminal antes de renderizar a saída.

## Aceite

Teste com componente que devolve linha larga demais: a TUI segue viva, o log existe, o aviso aparece; colagem simulada de
200 caracteres com `\r` no meio não submete.

## Rollback

Reverter por item.
