# Progresso do épico (estado em disco)

Fonte de verdade para retomar depois de compactação ou nova sessão. Contrato das lanes: `contrato-de-lane.md`.

## Linha de base (2026-12-01, `a563d0a25`)

| Medida | Comando | Valor |
|--------|---------|------:|
| Estrutura | `structure.py --project-root . --json` | 327 (205 arquivos > 800 linhas, 122 diretórios > 7 arquivos) |
| `tsc --noEmit` (flags atuais) | `node_modules/.bin/tsc --noEmit` | 0 erros |
| `tsc` com as 4 flags extras | `tsc --noEmit --noUncheckedIndexedAccess --exactOptionalPropertyTypes --noImplicitOverride --noFallthroughCasesInSwitch` | 6200 erros |
| só `noUncheckedIndexedAccess` | | 4109 |
| só `exactOptionalPropertyTypes` | | 2044 |
| só `noImplicitOverride` | | 16 |
| só `noFallthroughCasesInSwitch` | | 0 |
| dependency-cruiser 18.9.0 (ciclos) | config provisória, só 659 módulos percorridos | 271 (não confiável; lane T1 corrige a config) |
| knip | | pendente (lane T1) |

Código próprio: cerca de 1,14 milhão de linhas em cerca de 5.500 arquivos (sem `bench/suites` e `models.generated.ts`).

Erros das 4 flags por unidade: agent 99, ai 944, chord 193, codemode 12, coding-agent 4232 (core 1015, extensions 889,
modes 321, cli 67, utils 50, testes 1682, resto 208), durable 104, env 3, evals 34, mcp 86, schema 83, telemetry 7,
tui 402, scripts 1.

## Decisões

- knip 6.50.0 (publicado em 2026-12-01) é recusado pelo `min-release-age=2` do `.npmrc`. O controle de cadeia de
  suprimentos não é contornado: usa-se 6.49.0 (2026-11-27) até a 6.50.0 passar da quarentena.
- `tsc` é um projeto único na raiz, então as 4 flags não ligam "pacote a pacote" no tsconfig: cada lane zera os erros
  dos seus caminhos (medidos pela linha de comando) e o `tsconfig.base.json` liga as flags num commit final.
- Lanes não editam arquivos fora dos seus caminhos: registram "ripples" no relatório e a sessão principal aplica
  antes do commit de checkpoint.
- Commits de checkpoint locais por onda; o pre-commit do repositório roda `npm run check` em cada um.

## Ondas

| Onda | Lane | Caminhos | Relatório | Status |
|------|------|----------|-----------|--------|
| 1 | L01 | `packages/agent` | `10a-agent.md` | em revisão |
| 1 | L02 | `packages/telemetry`, `packages/codemode` | `10b-telemetry-codemode.md` | em revisão |
| 1 | L03 | `packages/env` | `10c-env.md` | em revisão |
| 1 | T1 | `knip.json`, `.dependency-cruiser.cjs` | `00-ferramentas.md` | em revisão |

Próximas (ordem): evals, schema, mcp, tui (3 lanes), durable, ai, chord, coding-agent (core, extensions, modes, cli,
utils, testes), apps/p2, apps/p3 + p2-mac, scripts, bench, harness do repo, unidade 16.
