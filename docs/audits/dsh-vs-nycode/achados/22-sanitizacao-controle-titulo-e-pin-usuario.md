# Achado 22: Sanitização de controles de terminal/bidi e fixação de título pelo usuário

## O que o `dsh` faz

Em `packages/session/session-title/src/normalize.ts:4-74`, o `dsh` normaliza títulos de sessão removendo sequências de escape de terminal (`OSC_SEQUENCE`, `CSI_SEQUENCE`, `ESC_SEQUENCE`), caracteres de controle C0/C1 (`CONTROL_CHARACTER`) e marcadores bidirecionais/zero-width (`DIRECTIONAL_CONTROL`), colapsando whitespace e truncando com segurança em limite de bytes UTF-8 (`truncateTitleUtf8`, evitando quebrar pares substitutos):

```ts
// packages/session/session-title/src/normalize.ts:13-21,54-60
const DIRECTIONAL_CONTROL = /[\u061C\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g
// ...
export function normalizeSessionTitle(text: string): string {
  return truncateTitleUtf8(
    text
      .replace(OSC_SEQUENCE, ' ')
      .replace(CSI_SEQUENCE, ' ')
      .replace(ESC_SEQUENCE, ' ')
      .replace(CONTROL_CHARACTER, ' ')
      .replace(DIRECTIONAL_CONTROL, '')
```

Além disso, distingue a origem (`source`: `'fallback' | 'provider' | 'user'`), impedindo que geradores automáticos sobrescrevam um título explicitamente definido pelo usuário.

## Como o `nycode` faz hoje

1. Em `packages/coding-agent/src/core/session-manager.ts:1325-1336`, `SessionManager.appendSessionInfo(name)` sanitiza apenas quebras de linha (`name.replace(/[\r\n]+/g, " ").trim()`), sem remover escapes ANSI/OSC/CSI ou controles bidirecionais antes de persistir no `.jsonl` ou exibir em UI/terminal.
2. Em `packages/coding-agent/src/extensions/session-title/index.ts:75-175`, `cleanTitle` remove apenas markdown `#`/aspas/comprimento, e a extensão evita rodar consultando `nycode.getSessionName?.()` (`session-title/index.ts:128,165`) sobre um campo `SessionInfoEntry.name` sem marcação de origem (`user` vs `auto`). Consequentemente, gravar um fallback determinístico bloquearia a geração posterior via LLM. *(Na web, `apps/p2` já separa título editado vs automático.)*

## Diferença concreta

1. **Sanitização na persistência**: `dsh` neutraliza `OSC`/`CSI`/`ESC`/C0-C1/bidi em bytes UTF-8 antes de gravar e renderizar títulos no terminal; `nycode` limpa apenas `\r\n` no `appendSessionInfo` (`session-manager.ts:1326`).
2. **Distinção `source` (`user` vs `auto`)**: `dsh` preserva `user` acima de gerações automáticas sem impedir substituição de `fallback`; `SessionInfoEntry` do `nycode` não carrega `source`.
3. **Sem Cordis**: rejeitamos o acoplamento do `SessionTitleService` (853 linhas sobre Cordis + duas projeções de sessão), portando somente a função pura `normalizeSessionTitle` (~40 linhas) e o campo opcional `source`.

## Classificação

**Classe A** — Apenas endurecimento de sanitização na gravação de metadados de sessão e flag `source` no `SessionInfoEntry`; `0` tokens de sistema/usuário e `0` impacto no loop principal do modelo.

## Benefício esperado

- Bloqueia injeção de sequências de escape de terminal (`OSC`/`CSI`/`ESC`) e ofuscação bidirecional (`RLO` U+202E) via nomes de sessão salvos em histórico ou vindos do modelo.
- Evita corrupção UTF-8 ao truncar títulos com emojis ou ideogramas no cabeçalho do terminal/TUI.
- Permite distinguir renomeação manual (`/name`, `/rename`) de geração automática sem bloquear futura atualização.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: microssegundos ao renomear ou gerar título de sessão.
- **Manutenção**: baixíssima (~45 linhas em função pura reutilizável).

## Riscos e modos de falha

- Sessões legadas sem `source`: tratar ausência de `source` como compatível com o comportamento atual (`getSessionName()` definido bloqueia auto-título se já houver nome manual prévio), aplicando `source: "user"` nas novas entradas de `/name` e `/rename`.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Função pura de normalização reescrita nativamente.

## Proposta para o `nycode`

1. Adicionar helper puro `sanitizeSessionTitle` em `packages/coding-agent/src/core/session-manager.ts` (ou utilitário compartilhado com `packages/coding-agent/src/extensions/session-title/index.ts`) removendo `OSC`, `CSI`, `ESC`, controles C0/C1 e caracteres direcionais bidirecionais/zero-width e aplicando corte UTF-8 por limite de bytes (`<= 120` bytes ou teto equivalente).
2. Chamar `sanitizeSessionTitle` dentro de `SessionManager.appendSessionInfo` (`session-manager.ts:1325-1336`).
3. Adicionar campo opcional `source?: "auto" | "user"` em `SessionInfoEntry` mantendo compatibilidade com registros existentes e marcando `"user"` nos comandos interativos de renomear.

## Testes necessários

- Testes unitários Vitest em `packages/coding-agent/test/` cobrindo: remoção de `\x1b]0;...\x07` (OSC), `\x1b[31m` (CSI), `\u202E` (RLO), C0/C1, truncamento seguro em codepoints multibyte e proteção de título `"user"` contra sobrescrita `"auto"`.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e suítes Vitest de `session-manager` e `session-title`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e testes verdes; cobertura >= 80% no diff.
- **Rollback**: restaurar `appendSessionInfo` e `SessionInfoEntry`.

## Prioridade

**Média (Classe A)** — Proteção higiênica de terminal e CLI com custo quase nulo de implementação.
