# Integração de 2026-12-10: 25 PRs abertos num só merge

Pedido do dono: subir todo o trabalho local, revisar cada PR com `/code-review`, corrigir os achados, rodar CI e
bench-pr e só parar com tudo no `main`. Branch de integração `integ/ship-all-2026-12-10`, criada de `origin/main`
`2e2649f4e`.

## Por que um PR de integração

O ruleset exige checks no head atualizado com o `main` (`strict_required_status_checks_policy`). Com 25 PRs em
sequência, cada merge desatualiza os outros 24: seriam 25 rodadas de CI e de bench-pr (cerca de US$ 12 cada), com
conflitos resolvidos de novo a cada vez. Um PR só junta tudo, resolve os conflitos uma vez e roda um gate, uma CI e
um bench-pr.

O merge no `main` é squash: a D-07 (`merge-policy.yml`) só aceita merge commit em sincronização com o upstream. Os
PRs de origem são fechados com um comentário que aponta para o PR de integração, porque o squash não os marca como
merged.

## PRs incluídos (ordem de merge na branch)

556, 558, 560, 562, 563, 567, 565, 566, 568, 570, 571, 572, 573, 574, 575, 576, 577, 578, 580, 579, 581, 559, 561,
564, 569. Depois das correções da revisão, 556, 559, 561 e 564 entraram de novo com os commits novos.

## Achados da revisão corrigidos

- #556: o replay do todo volta a ler os `toolResult` de sessões v2.0.0 (ADR-0043 e CHANGELOG ajustados); tipos
  removidos de `@nycode/ai/oauth` citados no CHANGELOG; README da telemetria sem a frase de SQLite/chord;
  `post2.sh` fora do `test_image.py`; teste do aviso de `validateSettingsKeys`.
- #558: `bundle.sh` recusa credenciais também em `examples/`; espera do OAuth limitada por `BENCH_OAUTH_WAIT_S`.
- #559: a adoção por timeout não pega comando cujo abort já o está parando (teste vermelho antes, verde depois).
- #561: `usage` inválido num evento `error` não esconde o `errorMessage` do gateway; texto do CHANGELOG.
- #564: `mcp__*` na lista de negação do subagente nega também as ferramentas de recurso MCP.

## Conflitos e decisões

- ADRs: #556 fica com 0042 e 0043; o de #560 vira ADR-0048 e o de #573 vira ADR-0049, com as referências
  atualizadas. Os timeouts do `ci.yml` ficam em 10 e 5 min, como diz a ADR-0049.
- `scripts/harness/repo/pre-commit.sh` e seu teste de stdin saem: o `verify-all.sh fast` de #573 os substitui, e o
  endurecimento de restage de #575 deixa de ter o que proteger. As entradas de MEMORY que citavam o script foram
  ajustadas.
- #569 (packages/env) entra sem mudança: #556 remove o pacote (ADR-0042). O passo do daemon na CI, o registro de
  auditoria e as duas entradas de MEMORY de #569 saem.
- `AGENTS.md`: a versão de #573, sem o que #556 removeu, com a linha de `npx vitest` de #561.
- `package-lock.json` e `packages/coding-agent/install-lock/` regenerados para os bumps de #574.
- `OtlpSpanEventInput` volta a ser exportado: #556 o tirou da API, #576 o usa em `OtlpSpanInput.events` e o
  reexporta.
- `packages/mcp/test/client/client.test.ts`: o merge de #576 deixou um bloco sem fechar; o teste de `_meta` de #576
  entrou inteiro ao lado dos testes de timeout.
- CHANGELOGs: subseções repetidas de `[Unreleased]` juntadas, sem perder entrada.
- O ruleset vivo (id 27773074) passa a seguir `.github/rulesets/main.json` de #556, sem `test (durable)` e
  `test (chord)`, checks que deixam de existir.

## Pendente para o dono

- `npm deprecate` de `@nycode/chord`, `@nycode/durable` e `@nycode/env`.

## Correções do gate de integração

- `CodemodeRemoteMessage` volta a ser exportado em `@nycode/codemode` (#556 o tirou; `CodemodeRemoteExchange`, que
  é público, o usa e o teste de #566 o importa). `d6-exports.tsv` e as contagens dos CHANGELOGs de ai e telemetry
  foram ajustados para os dois tipos que ficam.
- O teste de status OTLP de #571 perde o cast: com #576, `toOtlpTraces` devolve `OtlpTracesData`.
- Os dois testes de `reasoning_effort` do GitHub Copilot usam `gemini-4-carbon`: o catálogo hidratado em
  2026-12-10 não tem mais o `gemini-4-argon` (mudança externa; quebraria o `main` também).
- `builtin-providers.test.ts`: `github-copilot/kimi-k3` saiu do catálogo hidratado em 2026-12-10 (o `test (other)`
  da CI do #582 falhou nisso). O par sai da lista de suportados, e a regra "Copilot não recebe
  `supportsMidConvoToolAdditions`" passa a ser checada no `gpt-6.1-terra`.
- `run-hardening.test.ts` (#559): o `session_start` falso ganha `sessionManager`, que o handler do #565 lê; um
  `ExtensionContext` real sempre o tem.
