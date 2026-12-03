# Achado 17: Ordem Segura na Expansao `!` vs `$ARGUMENTS` e Protecao Contra Ciclos de Symlink em Habilidades

- **Classe**: **A** (0 tokens extras no modelo; corrige ordem de pre-processamento local e evita loop infinito de leitura em disco)
- **Prioridade**: **P1 (Alta dentro da Classe A)**

## Problema

Dois bugs locais de pre-processamento antes mesmo de qualquer envio ao modelo ocorrem no carregamento de comandos customizados e habilidades:

1. Em `packages/coding-agent/src/extensions/commands/expand.ts`, a substituicao de `$ARGUMENTS` e variaveis (`substituteArgsDetailed` / `substituteVars`) ocorre *antes* de `expandDynamicContent`. Caso o usuario (ou argumento vindo de fluxo externo) informe texto contendo delimitadores `` !`cmd` `` ou blocos cercados de comando dinamico em `$ARGUMENTS`, `expandDynamicContent` interpreta o argumento como comando shell do template e o executa localmente.
2. Em `packages/coding-agent/src/core/skills.ts`, `loadSkillsFromDirInternal` segue symlinks de diretorio recursivamente via `statSync` sem teto de profundidade nem conjunto de diretorios canonicos visitados (`realpath`), permitindo loop infinito (`StackOverflow` / `ELOOP` parcial ou hang) em arvores de skills com link circular ou `junction` no Windows. O mesmo padrao recursivo raso sem rastreio de ciclo ocorre ao aceitar `entry.isSymbolicLink()` em `skills-compat/plugin-skills.ts`.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/contracts/src/commands/index.ts:150-166`, `packages/services/src/skills/skillDiscoveryWalk.ts:35-100`, `packages/shared/src/skill-scan-policy.ts:21-61` e `apps/zcode-cli/packages/adapters/src/skills/scan.ts:16-92` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `expandCustomCommandPrompt` (`commands/index.ts:154-162`) processa blocos `!` *antes* da substituicao de `$ARGUMENTS` e argumentos posicionais (`$1`), com comentario explicito de que texto de parametro jamais deve virar bloco shell.
  2. `walkSkillMarkdownPaths` (`skillDiscoveryWalk.ts:35-100`) combina `MAX_SKILL_SCAN_DEPTH = 8`, exclusao de subarvores pesadas (`node_modules`, `dist`, `build`, `.venv`, `__pycache__`) definidas em `skill-scan-policy.ts:21-43` e um `Set` `visitedSymlinkTargets` indexado pelo `realpath` de cada link de diretorio. Para escopo de plugins, `adapters/src/skills/scan.ts` usa `lstat` estrito quando `followSymbolicLinks: false`.

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/contracts/src/commands/index.ts:154-161
// 改写在参数替换之前：参数文本永远不会被当成 shell 块。
const content = handOffCustomCommandShellBlocks(input.command.content, {
  metadata: input.command.metadata,
});
const expanded = expandCustomCommandTemplate({
  args: input.args,
  command: { ...input.command, content },
});
```

## Como o Nycode faz hoje (`~/source/nycode-audit-zcode`)

- **Arquivos e linhas**: `packages/coding-agent/src/extensions/commands/expand.ts:165-216`, `packages/coding-agent/src/core/skills.ts:173-275`, `packages/coding-agent/src/extensions/skills-compat/plugin-skills.ts:58-76` e `packages/coding-agent/src/extensions/_shared/settings/plugins.ts:243-253,471-484`.
- Em `expand.ts:182-210`, `expandCommand` chama `substituteArgsDetailed(parsed.body, ...)` e `substituteVars(...)` primeiro e so passa o resultado combinado para `expandDynamicContent(withVars, ...)`: qualquer ocorrencia de crase com exclamacao em `$ARGUMENTS` acaba capturada por `expandDynamicContent`. Note-se que o mecanismo local `runner.exec` + `disableSkillShellExecution` (`expand.ts:110-131`) do `nycode` e melhor do que o handoff para `Bash` do ZCode (`rejeitados.md`), portanto muda-se apenas a *ordem* de expansao.
- Em `skills.ts:173-275`, a descoberta recursiva segue `isDirectory` (apos `statSync` em symlinks) sem profundidade maxima ou `visitedRealpaths`. Ja `localPluginRoot` em `plugins.ts:251` valida contencao por `realpathOr` corretamente, enquanto `pluginComponentPath` (`plugins.ts:471-484`) mantém checagem lexica proposital para modo link do root.

## Diferenca concreta

- **Necessario**:
  1. In `expandCommand` (`expand.ts:181-211`), expandir spans `!` estaticamente no `parsed.body` (substituindo apenas `${VAR}` estaveis do comando se necessario) *antes* de interpolar `$ARGUMENTS` e `$1..$N`, ou registrar offsets imutaveis.
  2. Em `loadSkillsFromDirInternal` (`core/skills.ts:173-275`), passar `depth` limitada (`<= 8`) e `visitedRealpaths: Set<string>` via `realpathSync` em links de diretorio, alem de pular diretórios pesados irrelevantes (`.venv`, `__pycache__`, `dist`, `target`) sem recorrer a spawn.
- **Opcional a rejeitar**: nao importar a troca de modelo onde comandos `!` viram handoff para tool `Bash` (`rejeitados.md` item 19).

## Beneficio esperado

- Elimina risco de injecao de spans `!` via argumentos de slash command e impede travamentos por symlinks ciclicos em workspaces ou `~/.claude/skills`.

## Custo

- **Tokens/turno**: **0** (`o200k_base`).
- **Latencia**: 0 ms adicionais (ate reduz IO ao pular loops e subdiretorios pesados).
- **Manutencao**: muito baixa (<35 linhas entre `expand.ts` e `skills.ts`).

## Riscos e armadilhas

- Manter suporte a comandos cujos spans `!` referenciam `${CLAUDE_SKILL_DIR}` ou `$1` quando intencional: caso algum comando dependa de `$1` dentro de um span `!`, escapar/neutralizar apenas args se nao vierem em bloco declarado ou validar que `$ARGUMENTS` fora do bloco nao seja re-escaneado pela regex de `!` (marcando os intervalos expandidos com placeholders antes da substituicao de args e restaurando depois — custo zero e 100% compativel!).

## Licenca e proveniencia

- Referencia ZCode sob **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao propria no `nycode`.

## Proposta de desenho no Nycode

- `packages/coding-agent/src/extensions/commands/expand.ts:181-215`: executar `expandDynamicContent` antes de `substituteArgsDetailed` (ou extrair spans `!` do template cru, expandir o template restante com args e re-injetar saidas dos spans sem re-varrer `$ARGUMENTS`).
- `packages/coding-agent/src/core/skills.ts:173-275`: adicionar parametro `{ depth: number, visited: Set<string> }` com `MAX_DEPTH = 8` e checagem `realpathSync` em links de diretorio.

## Testes previstos

- Teste unitario passando argumento `` $ARGUMENTS = "!`touch /tmp/pwn`" `` para um template com `$ARGUMENTS` garantindo que o comando injetado no argumento nunca e executado.
- Teste com symlink circular `skills/a -> ../skills` comprovando termino imediato sem stack overflow.

## Plano de eval

- **Classe A — verificacao deterministica offline**: coberto integralmente por testes Vitest unitarios em `packages/coding-agent/test/`.

## Criterios de aceite e rollback

- **Aceite**: argumento com sintaxe de span `!` volta literal no prompt final sem spawnar shell; symlink ciclico retorna em <5 ms.
- **Rollback**: reverter os dois trechos pontuais em `expand.ts` e `skills.ts`.
