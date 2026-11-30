# Achado 20: `waitResolvers` sem polling e teto em bytes UTF-8 no `RunRegistry`

## O que o `dsh` faz

Em `packages/jobs/jobs-local/src/index.ts:485-655` e `packages/jobs/jobs-local/src/ring.ts:27-100`, o registro de jobs resolve esperas (`waitJob`) exclusivamente por eventos usando um conjunto `waitResolvers` despertado sincronamente em `settle()` (zero `setInterval`), e controla a retenção de saída com `OutputRing`: cada append calcula bytes UTF-8 reais e apara o início pelo teto configurado (`retainBytes` / `settledRetainBytes`), cortando chunks isolados gigantes com `utf8Tail` de forma a nunca partir codepoints UTF-8 multibyte (`(byte & 0xc0) === 0x80`).

```ts
// packages/jobs/jobs-local/src/ring.ts:27-35
function utf8Tail(text: string, maxBytes: number): { text: string; bytes: number } {
  const raw = Buffer.from(text, 'utf8')
  let start = raw.length - maxBytes
  while (start < raw.length && ((raw[start] as number) & 0xC0) === 0x80) start += 1
  const tail = raw.subarray(start)
  return { text: tail.toString('utf8'), bytes: tail.length }
}
```

## Como o `nycode` faz hoje

Em `packages/coding-agent/src/extensions/run/registry.ts:16-61,140-275`, o `RunRegistry`:
1. Implementa `waitFor()` (`registry.ts:268-271` dentro da faixa lida `140-275`) com polling periódico `setInterval(..., 100)` acordando a cada `100 ms` até o processo finalizar ou estourar o timeout.
2. Retém saída em `RunRecord.tail` limitado apenas por contagem de linhas (`TAIL_LINES = 1000` em `registry.ts:17`), sem teto agregado em bytes UTF-8 — uma única linha minificada de vários megabytes entra inteira no ring em memória.

## Diferença concreta

1. **Espera orientada a eventos**: `dsh` acorda `waitResolvers` no instante exato em que o processo termina (latência zero e zero timers de polling); `nycode` acorda em média `50 ms` depois via `setInterval(100)`.
2. **Proteção de memória por bytes**: `OutputRing` impõe teto determinístico em bytes UTF-8 preservando codepoints inteiros (`utf8Tail`); `RunRegistry` limita apenas número de linhas (`1000` linhas).
3. **Sem Cordis**: rejeitamos o acoplamento do `LocalJobRegistry` a `ScopedLayers`/Cordis ([16](16-arquitetura-cordis-vs-extensoes.md)), mantendo a persistência em `nycode-runs/*.log` e o singleton simples do `RunRegistry`.

## Classificação

**Classe A** — Otimização interna do `RunRegistry` (`waitFor` + `tail`); `0` tokens e `0` mudança no contrato da ferramenta `run` ou no comportamento do modelo para comandos normais.

## Benefício esperado

- Latência zero ao finalizar `run(action: "wait")` em testes/fluxos curtos e remoção de timers periódicos `setInterval(100)`.
- Proteção contra picos de memória RSS quando processos em segundo plano imprimem linhas gigantes sem quebra `\n`.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: melhora até `100 ms` por espera finalizada.
- **Manutenção**: baixíssima (~35 linhas puras em `registry.ts`).

## Riscos e modos de falha

- Leak de resolvers ou timers em `waitFor` caso o caller aborte via `AbortSignal`: garantir limpeza mútua em `AbortSignal`, timeout e `finish()` no mesmo bloco `cleanup()`.
- Linha gigante única excedendo `maxTailBytes`: usar corte UTF-8 (`utf8Tail`) mantendo a cauda válida e nunca caracteres corrompidos `\uFFFD`.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática sobre `RunRegistry`.

## Proposta para o `nycode`

1. Em `packages/coding-agent/src/extensions/run/registry.ts:247-275`, substituir o polling `setInterval(..., 100)` de `waitFor` por um mapa `waitResolvers: Map<string, Set<() => void>>` notificado no término em `finish()` (removendo listener no timeout e no `AbortSignal`).
2. Adicionar constante `MAX_TAIL_BYTES = 256 * 1024` e acumulador por bytes UTF-8 no `RunRecord` dentro de `push()` em `registry.ts`, removendo linhas antigas do início quando o total exceder `MAX_TAIL_BYTES` (ou mantendo apenas o `utf8Tail` quando uma única linha exceder o teto).

## Testes necessários

- Testes Vitest em `packages/coding-agent/test/` cobrindo:
  - resolução imediata de `waitFor` ao chamar `finish()` (0 timers de `setInterval` ativos);
  - limpeza limpa sob `AbortSignal` e timeout;
  - despejo por bytes preservando fronteira UTF-8 multibyte (ex.: emoji/acentos na fronteira do corte).

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e `./test.sh` em `packages/coding-agent`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e suíte de `run` verdes; cobertura >= 80% no diff.
- **Rollback**: reverter `packages/coding-agent/src/extensions/run/registry.ts`.

## Prioridade

**Média (Classe A)** — Implementação trivial, ganho real de latência e proteção contra linhas gigantes.
