# Achado 27: Dobramento NFKD de diacríticos, letras cortadas e início CJK na busca fuzzy da TUI

## O que o `dsh` faz

Em `packages/util/text-search/src/index.ts:25-105`, o buscador de texto normaliza strings para comparação com fast-path para ASCII imprimível (`PRINTABLE_ASCII`), aplicando decomposição Unicode `NFKD`, remoção de marcas combinantes (`DIACRITIC = /[\u0300-\u036f]/gu`) e tabela explícita de letras cortadas (`STROKED`: `ø/ł/đ/ð/ı/ħ/ŧ`) que `NFKD` sozinho não decompõe, além de reconhecer transições de escrita `UNSPACED` (CJK/Hangul) como limites de palavra sem depender de espaços:

```ts
// packages/util/text-search/src/index.ts:31-35
const DIACRITIC = /[\u0300-\u036f]/gu
const STROKED: Record<string, string> = {
  ø: 'o', ł: 'l', đ: 'd', ð: 'd', ı: 'i', ħ: 'h', ŧ: 't',
  ß: 'ss', æ: 'ae', œ: 'oe',
}
```

## Como o `nycode` faz hoje

Em `packages/tui/src/fuzzy.ts:12-159`, `fuzzyMatch` e `fuzzyFilter` normalizam apenas com `.toLowerCase()` (`fuzzy.ts:89-90`). Consultas ASCII em seletor de sessões, comandos ou arquivos com acentos (`resumo` vs `résumé` / `revisão`, `acao` vs `ação`) ou letras cortadas não casam no `fuzzyMatch`, embora o algoritmo próprio zero-dep do `nycode` seja superior em troca de letras/dígitos (`ab12`/`12ab`) e não carregue a dependência externa `fuzzysort`.

## Diferença concreta

1. **Dobramentos multilíngue**: `dsh` dobra `ação` -> `acao` e `ø` -> `o` via `NFKD` + tabela `STROKED` preservando fast-path ASCII; `nycode` compara código UTF-16 exato em lowercase.
2. **Ideogramas sem espaço (CJK)**: `dsh` trata transição CJK/Hangul como `wordStart`; `nycode` reconhece separadores clássicos.
3. **Dependências**: mantemos o algoritmo zero-dep próprio do `packages/tui/src/fuzzy.ts` (sem importar `fuzzysort`), absorvendo apenas o dobramento puro.

## Classificação

**Classe A** — Apenas UX de seletores interativos na TUI (`packages/tui`); `0` tokens enviados ao modelo e `0` efeito sobre ferramentas ou prompts.

## Benefício esperado

- Busca interativa em `/resume`, seletor de arquivos/comandos e nomes em português/latim com diacríticos funciona intuitivamente ao digitar sem acentos (`acao` encontra `ação`).
- Fast-path ASCII evita qualquer alocação ou custo de `normalize('NFKD')` quando texto e query são ASCII puros.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: desprezível (`PRINTABLE_ASCII` fast-path no caso comum; `O(n)` apenas para strings não-ASCII).
- **Manutenção**: baixíssima (~25 linhas puras em `packages/tui/src/fuzzy.ts`).

## Riscos e modos de falha

- Falsos positivos muito raros se o usuário digitar explicitamente com acento esperando match estrito? Na prática, seletores interativos de TUI privilegiam recall (como ocorre em `fzf` e VS Code); além disso, pontuação exata de caracteres idênticos continua tendo bônus maior se comparada à forma dobrada quando desejado.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática local sem dependências.

## Proposta para o `nycode`

1. Adicionar função `foldSearchText(text: string): string` em `packages/tui/src/fuzzy.ts` com fast-path `!/[^\x20-\x7e]/.test(text)` retornando `.toLowerCase()` direto, e para entradas não-ASCII aplicando `.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()` + mapeamento de letras cortadas (`ø/ł/đ/ð/ı/ħ/ŧ/ß/æ/œ`).
2. Usar `foldSearchText` em `fuzzyMatch` (`packages/tui/src/fuzzy.ts:89-90`), mantendo inalterada a permutação alfanumérica do `nycode` e ajustando detecção opcional de transição CJK como fronteira de palavra.

## Testes necessários

- Testes unitários em `packages/tui/test/` usando `node --test`:
  - `fuzzyMatch("acao", "Revisão de Ação.md")` retorna `matches: true`;
  - `fuzzyMatch("lodz", "Łódź")` retorna `matches: true`;
  - preservação do comportamento existente em `fuzzy.ts` (ASCII puro e troca letra/dígito).

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e `node --test packages/tui/test/*.test.ts`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e testes `node:test` de `packages/tui` verdes; cobertura >= 80% no diff.
- **Rollback**: restaurar `.toLowerCase()` em `packages/tui/src/fuzzy.ts`.

## Prioridade

**Baixa-Média (Classe A)** — Pequeno refinamento ergonômico de TUI em português e idiomas com diacríticos, custo zero.
