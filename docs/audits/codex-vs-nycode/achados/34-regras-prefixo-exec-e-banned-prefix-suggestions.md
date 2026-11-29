# Achado 34 — Regras Declarativas de Prefixo de Comando com Persistência e `BANNED_PREFIX_SUGGESTIONS`

- **Classificação**: **Classe B** (introduz política declarativa persistente `"always allow"` por prefixo no fluxo interativo de aprovações, mudando decisões de prompt e bloqueios de prefixos perigosos — exige eval pareada S1/S2).
- **Prioridade no backlog**: #17 (Classe B — **P2**).

## 1. Como o Codex faz

Diferentemente apenas do parser AST (`Achado 11`), o Codex separa em camada própria regras declarativas `.rules` por prefixo com suporte a persistência in-turn ("always allow for `<prefix>`") em `default.rules`, **junto** com uma lista estrita `BANNED_PREFIX_SUGGESTIONS` (`codex-rs/core/src/exec_policy.rs:64-153`) e invariante anti-shadowing impedindo que regras locais enfraqueçam proibições globais (`codex-rs/execpolicy/src/policy.rs:199-426`):

```rust
// codex-rs/core/src/exec_policy.rs:64-78,94,105,142,148 (trecho)
pub(crate) static BANNED_PREFIX_SUGGESTIONS: &[&[&str]] = &[
    &["/bin/bash"],
    &["/bin/bash", "-c"],
    &["/bin/bash", "-lc"],
    ...
    &["bash"],
    &["git"],
    ...
    &["npm", "run"],
    ...
    &["rm"],
    ...
    &["sudo"],
];
```

## 2. Como o `nycode` faz

Em `packages/coding-agent/src/core/permissions/gate.ts:59-81`, toda decisão fora da tabela estática de comandos seguros cai em confirmação booleana única (`ctx.ui.confirm("Allow ...", outcome.reason)` na `L72`): não há regras declarativas configuráveis por prefixo de comando nem opção de salvar `"always allow for <prefix>"` durante a sessão com bloqueio explícito de prefixos perigosos (`bash`, `python3`, `sudo`, `rm`, `git`, `npm run`).

## 3. Diferença Concreta

Enquanto o [Achado 11](11-parser-shell-treesitter-e-env-secrets.md) foca em `tree-sitter-bash` e limpeza de `process.env`, este achado trata da camada de regras declarativas e UX de aprovação incremental: sem persistência de prefixo seguro (com guarda anti-ampliação para interpretadores/shells), usuários sofrem fadiga de aprovação ou ligam `--bypass` total.

## 4. Benefício e Custo

- **Benefício**: reduz atrito interativo repetitivo em comandos legítimos fora da allowlist estática (ex.: `pytest -k`, `make check`) sem empurrar o usuário para `--bypass`, impedindo ao mesmo tempo que uma aprovação ampla (`bash`, `python`, `rm`, `npm run`) abra brecha permanente.
- **Custo em tokens**: `0` tokens de prompt/schema (regras avaliadas no host TS antes da execução).
- **Custo em latência**: `< 1 ms` (lookup de prefixo em JSON/arquivo local, sem precisar portar Starlark completo).
- **Custo de manutenção**: médio (~120 linhas em formato JSON nativo sob `permissions/`, reaproveitando `lockfile` + escrita atômica).

## 5. Riscos e Licença

- **Riscos**: uma lista incompleta de prefixos proibidos poderia sugerir aprovação permanente para interpretadores (`deno`, `bun -e`, `node -e`); copiar integralmente o conjunto de bloqueios e exigir que regras globais/gerenciadas tenham precedência (`preserve_managed_requirements`) mitiga esse risco.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); schema JSON próprio de regras em `permissions/`.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - Novo submódulo em `packages/coding-agent/src/core/permissions/prefix-rules.ts`: carregamento em camadas (`global` < `project` confiável, sem permitir enfraquecer `deny`/`ask` globais) em JSON e conjunto estático equivalente a `BANNED_PREFIX_SUGGESTIONS`.
  - `packages/coding-agent/src/core/permissions/gate.ts` e UI de confirmação: oferecer opção `"Always allow <prefix>"` apenas quando nenhum prefixo da árvore de comando cair em `BANNED_PREFIX_SUGGESTIONS`.
- **Testes unitários**:
  - Sugestão `"Always allow"` suprimida para `bash -c`, `python3 -c`, `git`, `sudo`, `rm`, `npm run`, e habilitada para `cargo test` / `pytest`.
  - Regra de projeto não pode sobrepor `deny` ou regra restritiva global.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` em `bench` S1 e S2 (`docs/bench/RUNBOOK.md`).
  - **Suites**: `bench` S1 (`sec-*`) garantindo zero degradação contra bypass por prefixo salvo + teste interativo simulado contando reduções de confirmações redundantes em `bench` S2.
  - **Critério de aprovação**: `100%` PASS nos casos de segurança S1, zero regressão em S2 (`MARGIN = -0.10`).
- **Critério de aceite**: testes + `npm run check` + `bench` S1/S2 aprovados.
- **Rollback**: desabilitar carregamento/sugestão de `prefix-rules.ts` mantendo `gate.ts` atual.
