# Achado 30: Higiene não interativa `ENV_OVERRIDES` no `bash` e preâmbulo PowerShell sem `\n`

## O que o `dsh` faz

Em `packages/shell/bash-local/src/index.ts:20-55` e `packages/shell/pwsh-local/src/index.ts:25-60`, ambos os executores locais aplicam defaults não interativos de baixa precedência antes do ambiente do chamador:

```ts
// packages/shell/bash-local/src/index.ts:27-32
const ENV_OVERRIDES: Record<string, string> = {
  NO_COLOR: '1',
  TERM: 'dumb',
  PAGER: 'cat',
  GIT_PAGER: 'cat',
}
```

Além disso, no PowerShell (`pwsh-local/src/index.ts:25-60`), o preâmbulo Unicode (`ENCODING_PREAMBLE`) é concatenado **em uma única linha sem `\n`**, definindo **ambos** `[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)` e `$OutputEncoding = [System.Text.UTF8Encoding]::new($false)`, preservando os números exatos de linha em mensagens de erro.

## Como o `nycode` faz hoje

1. Em `packages/coding-agent/src/utils/shell.ts:165-199`, `getShellEnv()` apenas ajusta `[pathKey]` (`L179-182`) — não define `PAGER=cat`, `GIT_PAGER=cat`, `TERM=dumb` nem `NO_COLOR=1`. Comandos que ignoram `!isatty()` ainda podem abrir pagers interativos ou emitir escapes ANSI desnecessários antes do `stripAnsi`.
2. Em `packages/coding-agent/src/core/tools/powershell.ts:1-80`, `UTF8_OUTPUT_PREFIX` (linha `17`) define apenas `[Console]::OutputEncoding`, omite `$OutputEncoding` (mantendo pipelines para binários nativos em encoding OEM no Windows PowerShell 5.1) e contém `\n`, deslocando todos os números de linha de stack/erro PowerShell em `+1` para o modelo.

## Diferença concreta

1. **Defaults não interativos no env**: `dsh` força `PAGER=cat`, `GIT_PAGER=cat`, `TERM=dumb`, `NO_COLOR=1` como defaults sobrescrevíveis; `nycode` repassa `process.env` sem esses defaults.
2. **Preâmbulo PowerShell**: `dsh` mantém a linha 1 intacta e cobre `$OutputEncoding`; `nycode` já possui `try/catch`, `-ExecutionPolicy Bypass` e `WINDOWS_POWERSHELL_EXIT_SUFFIX` (`#8842`, superiores), mas desloca números de linha em `+1`.
3. **Portabilidade mantida**: o `nycode` vence amplamente no resolvedor cross-platform (Git Bash, Cygwin, WSL `-s`, macOS `SIGSTOP`+`SIGKILL`, detecção de pipes presos) — não importar o `bash -c` rígido do `dsh`.

## Classificação

**Classe B** — Muda variáveis de ambiente visíveis por comandos executados pelo modelo (`NO_COLOR=1`, `TERM=dumb`, `PAGER=cat`) e linhas reportadas de erro PowerShell: suítes de testes executadas pelo agente podem reagir a `NO_COLOR`/`TERM=dumb`, exigindo eval.

## Benefício esperado

- Evita travamentos em comandos CLI que invocam `less`/`more`/`git log` pager quando ignoram `!isatty()`.
- Reduz ruído de códigos ANSI na origem e evita ciclos de debugging por número de linha errado (`+1`) em scripts PowerShell no Windows.

## Custo

- **Tokens/turno**: `0` de schema; potencial economia leve quando pagers/cores não poluem saídas ou erros de PowerShell não erram a linha.
- **Latência**: neutra ou menor (sem pager travado).
- **Manutenção**: baixíssima (~10 linhas entre `utils/shell.ts` e `core/tools/powershell.ts`).

## Riscos e modos de falha

- Projetos/testes executados pelo modelo que afirmam cores ANSI na saída podem falhar se `NO_COLOR=1` ou `TERM=dumb` estiverem ativos por padrão: o eval deve validar explicitamente se manter `PAGER=cat` + `GIT_PAGER=cat` sempre e tornar `NO_COLOR=1`/`TERM=dumb` opt-in ou sobrescrevível evita regressões em suítes de terceiros.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Ajuste pontual nativo em `shell.ts` e `powershell.ts`.

## Proposta para o `nycode`

1. Em `packages/coding-agent/src/utils/shell.ts:171-199` (`getShellEnv`): aplicar defaults de baixa precedência `{ PAGER: "cat", GIT_PAGER: "cat", TERM: "dumb", NO_COLOR: "1" }` antes de `...process.env` / overrides explícitos do comando (avaliando na suíte se `NO_COLOR=1` deve ser isolado por configuração caso quebre asserts de testes com cor).
2. Em `packages/coding-agent/src/core/tools/powershell.ts:17`: atualizar `UTF8_OUTPUT_PREFIX` para uma única linha terminada em `"; "` definindo `[Console]::OutputEncoding` e `$OutputEncoding` com `UTF8Encoding($false)` dentro do `try/catch` existente, preservando `WINDOWS_POWERSHELL_EXIT_SUFFIX` e sem `\n` extra.

## Testes necessários

- Testes unitários em `packages/coding-agent/test/` verificando precedência (env explícito do usuário vence `ENV_OVERRIDES`) e número exato da linha reportada em erro sintético PowerShell (linha `1` reportada como linha `1`).

## Plano de eval

- **Métrica**: taxa de aprovação em projetos com testes que testam CLI coloridas (`NO_COLOR`/`TERM`), frequência de timeouts por pager e passos médios de correção PowerShell em Windows.
- **Onde rodar**: `bench/` (Terminal-Bench 2.0 + suíte de regressão PowerShell em `packages/evals`), comparando baseline vs candidato com `PAGER`/`GIT_PAGER`/`TERM`/`NO_COLOR`. Nunca re-executar `cc-vanilla` nem o braço de referência upstream armazenado.
- **Critério**: nenhuma regressão em testes ANSI-sensíveis (`BCa 90% >= -0.05`) e zero travamentos em pagers.

## Critérios de aceite e rollback

- **Aceite**: `npm run check`, testes unitários e eval aprovados.
- **Rollback**: remover defaults em `getShellEnv()` e restaurar `UTF8_OUTPUT_PREFIX` em `powershell.ts`.

## Prioridade

**Média (Classe B)** — Pequeno ajuste de higiene ambiental e precisão de linha em erros PowerShell.
