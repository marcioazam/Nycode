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
| `any` explícito (`: any`, `as any`, `<any>`, `any[]`) | `rg` em `packages apps scripts`, sem comentários | 1513 (coding-agent 1405, ai 60, agent 44) |
| `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` | `rg` | 173 |
| `TODO`, `FIXME`, `XXX`, `HACK` | `rg`, sem `.md` | 31 |

O Biome está com `noExplicitAny` desligado (`biome.json`); ligar a regra entra no fechamento, depois de zerar os usos.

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
- Pacotes grandes passam por duas fases: layout (`contrato-de-layout.md`, uma lane move e renomeia sem mudar
  lógica) e depois revisão em lanes paralelas por subdiretório (`contrato-de-lane.md`). Motivo: num diretório plano
  com dezenas de arquivos, lanes paralelas que movem arquivos quebram os imports umas das outras.
- Os achados médios e baixos herdados (unidade 16) vão no brief de cada lane, por caminho, em vez de numa lane
  separada: quem revalida é quem leu o arquivo inteiro.
- Commits de checkpoint locais por onda; o pre-commit do repositório roda `npm run check` em cada um.

## Frentes novas do dono (2026-12-02)

| Frente | Pedido | Primeiro passo | Relatório |
|--------|--------|----------------|-----------|
| W1 | Nomes claros para arquivos, funções e pastas (`apps/p2`, `p3`, `p2-mac` são codinomes) | auditoria de nomes, depois renomeações do grupo A | `01-nomes.md` |
| W2 | Tuning e correção dos comandos de SO em Windows, Linux e macOS | pesquisa (`contrato-de-pesquisa.md`), depois unidades | `docs/research/2026-12-02-tuning-comandos-so.md` |
| W3 | Observabilidade SOTA (eventos, métricas, debug, trace) | pesquisa, depois unidades | `docs/research/2026-12-02-observabilidade-sota.md` |
| W4 | Onde perdemos para Claude Code e pi vanilla | pesquisa nos runs guardados e na web, depois unidades | `docs/research/2026-12-02-gaps-claude-code-pi-vanilla.md` |

O texto do goal com essas frentes está em `GOAL.txt` (o hook da sessão ainda avalia o texto antigo; reenviar com `/goal`).

## Incidente da onda 1 (2026-12-01 à noite)

As 4 lanes morreram no limite de uso da conta, sem relatório, e deixaram edições não commitadas. Estado medido em
2026-12-02 06:50: `agent` com estrutura 0, mas `tsc` com 27 erros no pacote e 5 em `coding-agent`, e 17 de 19
arquivos de teste falhando; `telemetry`, `codemode` e `env` com `tsc` limpo, 0 erros nas flags estritas e testes
passando (`env` com 3 achados de estrutura no daemon Rust). Correção de processo: regra de checkpoint no contrato
(relatório criado nas primeiras 8 chamadas, diário a cada passo) e saídas de ferramentas em
`~/.local/state/nycode-epic/` em vez de `/tmp`. As lanes foram relançadas para retomar do disco.

## Ondas

| Onda | Lane | Caminhos | Relatório | Status |
|------|------|----------|-----------|--------|
| 1 | L01 | `packages/agent` | `10a-agent.md` | relançada (2026-12-02) |
| 1 | L02 | `packages/telemetry`, `packages/codemode` | `10b-telemetry-codemode.md` | relançada (2026-12-02) |
| 1 | L03 | `packages/env` | `10c-env.md` | relançada (2026-12-02) |
| 1 | T1 | `knip.json`, `.dependency-cruiser.cjs` | `00-ferramentas.md` | relançada (2026-12-02) |

Próximas (ordem): evals, schema, mcp, tui (3 lanes), durable, ai, chord, coding-agent (core, extensions, modes, cli,
utils, testes), apps/p2, apps/p3 + p2-mac, scripts, bench, harness do repo, unidade 16.
