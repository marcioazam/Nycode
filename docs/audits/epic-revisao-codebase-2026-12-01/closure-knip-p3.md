# Lane closure-knip-p3: knip zero em apps/p3

Baseline: knip-wave2.json — apps/p3: 177 exports, 163 types, 0 files, 0 deps, 15 unlisted (todas `@base-ui/react`).
Resultado (re-medido no tree final, knip 6.49.0): **0 exports, 0 types, 0 files, 0 unlisted, 0 deps** — escopo zerado,
sem nenhuma entrada nova necessária em knip.json (as entries de facet/test/bench já existentes cobrem o carregamento
por descoberta de diretório e por path).

## Diário

- 2026-12-05: deps — `@base-ui/react` 1.8.0 (versão exata já usada em apps/p4) adicionado a apps/p3/package.json;
  lockfile regen (`npm install --package-lock-only --ignore-scripts` da raiz): diff de **+1 linha**. As 15 unlisted
  eram todas esse pacote, que é host package documentado do KINDS.web (src/app.ts): correto ser dependência da p3.
- Loader verificado: `evaluateFacet` (packages/chord/src/node/plugins/scripts/evaluate.ts:49) lê apenas o **default
  export** das facets; nenhum named export é lido pelo loader por nome, logo nenhum candidato a config por esse motivo.
- Processamento em massa via AST (TypeScript 5 compiler API em script temporário, removido ao final): 134 de-exports
  (símbolo usado só no próprio arquivo), 80 deleções de declarações mortas, 38 podas de re-exports em barrels; cascata
  de locais mortos removida em fixpoint com biome como oráculo (54+ declarações locais e imports mortos removidos).
- Arquivos/diretórios mortos removidos (17 arquivos): plugins/max-roam/model/history.ts, model/activity/results.ts,
  ui/utils/platform.ts e as famílias de componentes mortas ui/file-card/, ui/sheet/, ui/side-panel/, ui/tool-call/
  (nenhum consumidor em lugar nenhum — verificado por rg e pelo tsc); mais as linhas mortas de `export *`/`export * as`
  em model/index.ts e ui/index.ts.
- max-roam é um port parcial do p2 Elanor superseded pelo plugin transcript; o peso morto estava concentrado ali
  (~216 dos 340 itens). Veredito do brief aplicado: não é API pública documentada nem referência citada nos guias do
  p4 (a tabela de exemplos usa notes/canvas/tools/etc., nunca max-roam/ui), logo o caminho é deleção, não knip.json.

## Verificações

- `cd apps/p3 && npm run check` (biome-check.mjs --error-on-warnings + tsc --noEmit): **exit 0**.
- tsc raiz: `node_modules/.bin/tsc --noEmit -p tsconfig.json`: **exit 0, 0 erros**.
- biome final em apps/p3: exit 0.
- knip final filtrado a apps/p3: 0 itens em todas as categorias.
- Revisão de segurança das deleções: nenhum inicializador com efeito colateral de módulo removido (todos construtores
  puros: obj()/open()/memo()/createContext()/constantes); nenhuma referência quebrada (tsc como oráculo).

## Testes (mise exec node@26 — node 26.13.1, clean-env, node --test por diretório de plugin)

Comparação baseline (git archive HEAD em /tmp, node_modules symlinkado) vs tree modificado, mesmos comandos:

| plugin | falhas base | falhas lane | veredito |
|---|---|---|---|
| max-roam | 0 | 0 | verde nos dois |
| things | 0 | 0 | verde nos dois |
| prompt | 0 | 0 | verde nos dois |
| transcript | 0 | 0 | verde nos dois |
| sign-in | 18 | 18 | idêntico — quebra pré-existente |
| harness | 15 | 15 | idêntico |
| environments | 16 | 16 | idêntico |
| backup | 9 | 9 | idêntico |
| providers | 3 | 3 | idêntico |
| host-bridge | 13 | 13 | idêntico |
| chrome | 4 | 4 | idêntico |
| terminals | 4 | 4 | idêntico |

Causa raiz das falhas pré-existentes (não é da lane): `startServer` chama `require.resolve("@earendil-works/design-tokens/nycode.css")`
e o design-tokens 0.1.2 instalado não exporta `./nycode.css` (só radius/pi/earendil/lefos/elanor.css) — p3 congelada
vs dependência que seguiu em frente; todo teste que sobe servidor falha no boot, em cascata. Não corrigido: fora do
escopo knip e comportamento da p3 congelada. Ripple/report para o orquestrador decidir.

## Candidatos a entrada em knip.json

Nenhum — o escopo zerou sem necessidade de ignores.

## Ripples

- package-lock.json +1 linha (autorizado pelo brief); nenhum outro arquivo fora de apps/p3 editado.
- Pré-existente, fora do escopo: design-tokens sem `./nycode.css` quebra o boot da p3 (ver acima).

## O que não foi feito

- tsc strict flags (não exigido pelo brief desta lane; root tsc plain passou).
