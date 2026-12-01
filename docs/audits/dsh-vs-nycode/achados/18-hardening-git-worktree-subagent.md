# Achado 18: Hardening Git e limpeza segura em worktrees de subagente

## O que o `dsh` faz

Em `packages/experimental/worktree/src/process.ts:23-28` e `packages/experimental/worktree/src/index.ts:358-367,547-566`, todo subprocesso `git` do gerenciamento de worktrees roda com ambiente higienizado contra seletores externos (`GIT_ENV`), separadores `--` / `--end-of-options`, timeout finito e desativação dinâmica de filtros configurados (`clean`/`smudge`/`process`/`required`) via `GIT_CONFIG_*` sem alterar a configuração persistente do repositório:

```ts
// packages/experimental/worktree/src/process.ts:23-28
const GIT_ENV: NodeJS.ProcessEnv = Object.fromEntries([
  'GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_CONFIG', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT',
  'GIT_CEILING_DIRECTORIES', 'GIT_PREFIX', 'GIT_SHALLOW_FILE', 'GIT_GRAFT_FILE',
  'GIT_REPLACE_REF_BASE', 'GIT_ATTR_SOURCE',
].map(key => [key, undefined]))
```

Além disso, na criação (`packages/experimental/worktree/src/index.ts:360-363`), faz `worktree add --no-checkout`, aplica `filterOverrides(run, path)` (`index.ts:547-566`) e executa `reset --hard --no-recurse-submodules`, prevenindo execução de filtros maliciosos em checkouts não confiáveis.

## Como o `nycode` faz hoje

Em `packages/coding-agent/src/extensions/subagent/core/worktree.ts:1-87`, os helpers `createAgentWorktree` e `cleanupAgentWorktree` criam worktrees efêmeros em `os.tmpdir()` para subagentes com `isolation: "worktree"`. As chamadas usam `promisify(execFile)("git", args, { cwd })` diretamente, herdando integralmente `process.env` (incluindo eventuais `GIT_DIR`/`GIT_WORK_TREE`/`GIT_CONFIG_*`), sem flags `-c core.hooksPath=/dev/null` ou `-c core.fsmonitor=false`, sem neutralizar filtros `clean`/`smudge`/`process`, sem `--end-of-options`, sem timeout explícito e sujeitas ao `maxBuffer` padrão (`1 MiB`) em `git status --porcelain`.

## Diferença concreta

1. **Higiene de ambiente e filtros**: `dsh` remove 15 variáveis `GIT_*` e desativa `filter.*.{clean,smudge,process,required}`; `nycode` repassa `process.env` bruto ao `git` e executa checkout padrão direto no `worktree add`.
2. **Buffer e travamentos**: `nycode` já possui `execCommand` (`packages/coding-agent/src/core/exec.ts:49-105`) com timeout, `AbortSignal` e corte em `maxBuffer`, mas `worktree.ts` ainda usa `execFile` cru.
3. **Escopo Arquitetural**: o restante de `packages/experimental/worktree` (serviço Cordis `WorktreeService`, pool `.agents/worktrees` no repo, eventos de sessão e tools interativas) **não** deve ser importado ([16](16-arquitetura-cordis-vs-extensoes.md) e [rejeitados.md#c16](../rejeitados.md#c16-extensões-de-domínio-específico-office-kit-browsercua-conectores-im-ssh-e-experimental)); a estratégia do `nycode` de manter worktrees efêmeros em `os.tmpdir()` e deletar o branch temporário limpo é mais enxuta.

## Classificação

**Classe A** — Apenas blindagem interna das invocações `git` em `worktree.ts`; `0` tokens e `0` mudança na ferramenta `subagent` ou no fluxo nominal do modelo.

## Benefício esperado

- Impede execução arbitrária via filtros `smudge`/`process` ou hooks de checkout em repositórios clonados não confiáveis.
- Evita corrupção ou desvio de worktree quando o ambiente pai define `GIT_DIR`, `GIT_WORK_TREE` ou `GIT_CONFIG_PARAMETERS`.
- Evita erro de `maxBuffer` na checagem de limpeza quando há grande volume de arquivos não rastreados ou travamento indefinido no `finally` de cleanup.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: desprezível (`1` invocação extra opcional de `git config --null --get-regexp '^filter\\.'` ou flags `-c` em linha).
- **Manutenção**: baixa — alteração confinada ao helper `git()` em `packages/coding-agent/src/extensions/subagent/core/worktree.ts`.

## Riscos e modos de falha

- Repositórios legítimos que dependam de Git LFS (`filter.lfs`) para compilar dentro do worktree: validar se `-c core.hooksPath=/dev/null -c core.fsmonitor=false` basta sem afetar blobs necessários, ou restringir desativação de `clean`/`smudge`/`process` apenas quando o filtro não é conhecido/seguro (ou manter `GIT_LFS_SKIP_SMUDGE` configurável).
- Timeout curto em `cleanupAgentWorktree` deixaria diretório em `os.tmpdir()`: usar timeout generoso no cleanup (`30_000 ms`) com log de aviso e `try/finally` não bloqueante.

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Padrão de hardening reescrito localmente sem dependência externa.

## Proposta para o `nycode`

1. Em `packages/coding-agent/src/extensions/subagent/core/worktree.ts`, substituir `promisify(execFile)` por um wrapper sobre `execCommand` (`packages/coding-agent/src/core/exec.ts:49-105`) com timeout explícito (ex.: `30_000 ms`) e `AbortSignal` opcional propagado na criação.
2. Montar `gitEnv(process.env)` removendo as 15 chaves `GIT_*` (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_COMMON_DIR`, `GIT_INDEX_FILE`, `GIT_OBJECT_DIRECTORY`, `GIT_ALTERNATE_OBJECT_DIRECTORIES`, `GIT_CONFIG`, `GIT_CONFIG_PARAMETERS`, `GIT_CONFIG_COUNT`, `GIT_CEILING_DIRECTORIES`, `GIT_PREFIX`, `GIT_SHALLOW_FILE`, `GIT_GRAFT_FILE`, `GIT_REPLACE_REF_BASE`, `GIT_ATTR_SOURCE`) e fixando `GIT_TERMINAL_PROMPT=0` e `GIT_NO_LAZY_FETCH=1`.
3. Prefixar chamadas com `-c core.hooksPath=/dev/null -c core.fsmonitor=false`, usar `--` / `--end-of-options` antes de paths/refs em `worktree add` e `worktree remove`, adotar fluxo `--no-checkout` + filtro neutralizado antes de `reset --hard --no-recurse-submodules`, e interromper/truncar `git status --porcelain=v1 -z` com segurança em `cleanupAgentWorktree`.

## Testes necessários

- Testes Vitest offline em `packages/coding-agent/test/` usando repositórios git temporários:
  - definir `GIT_DIR`/`GIT_WORK_TREE` hostis em `env` e verificar que `createAgentWorktree` cria o worktree no caminho certo sem tocar o alvo externo;
  - repositório com hook `post-checkout` malicioso e verificar que o hook não é disparado;
  - worktree com > `2 MiB` de nomes/arquivos modificados e verificar retorno `kept` sem falhar por `maxBuffer`;
  - simular `AbortSignal`/timeout em `createAgentWorktree`.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e suítes Vitest de `packages/coding-agent`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e suítes Vitest de subagent/worktree verdes; cobertura >= 80% no diff.
- **Rollback**: restaurar `packages/coding-agent/src/extensions/subagent/core/worktree.ts`.

## Prioridade

**Alta (Classe A)** — Mitigação direta de segurança e robustez operacional em worktrees com zero custo de tokens.
