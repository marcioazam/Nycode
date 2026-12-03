# Unidade 16: médios e baixos herdados de `docs/audits/plano-remediacao-2026-11-27.md`

Aberta pelo orquestrador em 2026-12-03 (lanes paradas pela cota). Prefixo dos achados: U16. A unidade revalida cada
item médio e baixo do plano na cabeça atual do ramo: os caminhos do plano são de antes do épico (o layout mudou), então
cada item "FIXED" precisa ser achado no lugar novo e conferido, e cada item aberto precisa de decisão.

## Itens abertos (10 nas tabelas de médios e baixos)

| id do plano | sev | situação no plano | revalidação (2026-12-03) | dono |
| --- | --- | --- | --- | --- |
| S04R2-2 | média | adiado: a correção quebra `fingerprint/schema-switch.test.ts` | confirmado no código atual: `packages/chord/src/contracts/schema/constructors.ts:143` monta `map()` como `patternProperties: { "^.*$": value }`; em regex ECMAScript `.` não casa terminador de linha, então uma chave com `\n`, `\r`, U+2028 ou U+2029 não casa nenhum padrão e seu valor passa sem validação (propriedades adicionais são aceitas). Fronteira de confiança: argumentos e estado checados por schema que chegam pelo fio. Toda correção (`"^[\\s\\S]*$"`, padrão vazio, `additionalProperties`) muda o JSON do schema e, com ele, a impressão digital de todo contrato que usa `map()`: mudança de compatibilidade de fio | dono (decisão de contrato de fio); o teste vermelho da correção fica pronto com a decisão |
| S07R3-8, S07R1-9, S07R2-1, S07R3-11 | média, baixas | bloqueados no Linux (`swiftc`) | sem mudança: `apps/p2-mac` depende da decisão do dono de remover ou manter o app | dono |
| S01F-004 | baixa | adiado: contrato público de extensões | sem mudança: `editor()` do modo RPC sem timeout nem abort; muda a API de extensões | dono |
| S04F-DIFFBASE, S04F-GIVENQUERY-BATCH | baixas | carry-over de `packages/chord/docs/slices.md` | o processo de slices do chord é dono; conferir que continuam registrados lá (lane chord CH09/CH11) | lanes chord |
| S05F-002, S05F-003 | baixas | `apps/p2`, decisão do dono e redesenho moderado | dependem da decisão sobre `apps/p2` | dono |

## Revalidação dos itens marcados FIXED (pendente)

As tabelas de médios e baixos têm cerca de 338 linhas marcadas `FIXED <commit>`, e os lotes A a H têm mais 63. Para
cada um: achar o arquivo no caminho atual (mapas de movimento em `layout-maps/`, `git log --follow`), ler o trecho,
confirmar que a correção continua lá e que o teste citado existe e cobre o caso; registrar `revalidado` ou um achado
U16 novo. É trabalho de lane (leitura, sem rodar nada pela regra do dono): brief em
`~/.local/state/nycode-epic/briefs/unit16.md`.

## Primeira passada mecânica (orquestrador, 2026-12-03)

Os 21 commits citados como `FIXED <sha>` não são ancestrais da cabeça: são os commits de antes do squash. Os PRs #457
e #458 foram fechados sem merge, e o conteúdo entrou em `main` pelo squash `a58854f91` (#459, "fix: harden security,
stability and correctness across the codebase", 682 arquivos), que está no ramo do épico. Por isso a revalidação não
segue os SHAs: confere o conteúdo. `remediation-precheck.py` (diretório de estado) lista, por commit, os arquivos de
teste que ele adicionou e onde estão hoje (seguindo as renomeações do épico); `remediation-presence.py` mede, por commit,
a fração das linhas distintivas adicionadas fora de teste que existem em algum arquivo da cabeça.
