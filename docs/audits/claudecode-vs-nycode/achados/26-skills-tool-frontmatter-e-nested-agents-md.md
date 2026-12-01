# Achado 26 — Ferramenta `Skill` Unificada, Frontmatter Completo e `AGENTS.md` Aninhado

## 1. Metadados

- **Classe:** B (introduz ferramenta `Skill` no toolset, altera listagem/orçamento de skills no system prompt, executa hooks/model/effort/allowed-tools de skills e injeta `AGENTS.md` aninhados em `tool_result`; exige eval pareada)
- **Prioridade:** P1
- **Tamanho:** M
- **Onda / PR proposto:** Onda 3 — PR 3.3 (em conjunto com [Achado 27](27-headless-json-schema-structured-output-e-verbatim-prompts.md)) ([plano-execucao.md](../plano-execucao.md))
- **Dependência:** PR 0.3 ([Achado 05](05-exit-code-json-e-headless-noninteractive-guards.md)) e PR 2.1 ([Achado 20](20-regras-declarativas-permissoes-e-fechamento-guard-tools.md))
- **Base `nycode` verificada:** `origin/main` (`34ac275fc`)
- **Base Claude Code verificada:** `v2.1.332` (`eb8e6d25`), `settings-schema.json`, docs oficiais (`2026-11-29`)

---

## 2. O que o CC faz (com evidência)

- **(a) `AGENTS.md` nativo, aninhado e modo corporativo `managed-only` (`mods/agents-md/.claude-plugin/plugin.json:9-21`, `mods/agents-md/hooks/register.ts:50-317`, `CHANGELOG.md` `2.1.277`):**
  - Desde a `v2.1.277`, o Claude Code carrega `AGENTS.md` oficialmente com opção `instructionFiles` em 4 modos (`claude-md-or-agents-md` padrão, `claude-md-and-agents-md`, `claude-md`, e **`managed-only`** que descarta arquivos de instrução de projeto, locais privados e do usuário, preservando apenas instruções gerenciadas e memória).
  - Ao ler arquivos em subdiretórios abaixo da raiz (`tool.call` em `Read`), descobre e anexa `AGENTS.md` aninhados dinamicamente no resultado (`register.ts:184`), e propaga o conjunto já entregue para subagentes `fork` (`register.ts:169`).
- **(b) Ferramenta `Skill` unificada, 20 campos de frontmatter e orçamento de listagem (`https://code.claude.com/docs/en/skills`, `tools-reference.md`, `settings-schema.json:3411,3935,3975`):**
  - O modelo invoca skills através da ferramenta **`Skill`** (e não fazendo `Read` cru no arquivo `SKILL.md`), garantindo que toda invocação pelo modelo execute o pipeline completo: expansão de `$ARGUMENTS` / `$N` / `$name`, pré-processamento `` !`<cmd>` `` / ```` ```! ```` (respeitando `disableSkillShellExecution`), expansão `@path`, `context: fork` (+ `agent`/`background`), registro de `hooks` (`once: true`), e aplicação de `skillOverrides` (`"on" | "name-only" | "user-invocable-only" | "off"`).
  - Honra os campos de frontmatter: `allowed-tools` (escopo por turno), `disallowed-tools`, `model`, `effort`, `paths` (carregamento condicional por glob quando arquivos correspondentes são tocados), `user-invocable` (oculta do menu `/...` do usuário quando `false`), `disable-model-invocation`, `when_to_use`, `argument-hint`, `arguments`, `shell`.
  - Controla o tamanho da lista de skills no system prompt via **`skillListingBudgetFraction`** (`settings-schema.json:3975`, padrão `0.01` da janela de contexto) e **`skillListingMaxDescChars`** (`settings-schema.json:3935`, padrão `1536` chars para `description + when_to_use`).

---

## 3. Como o `nycode` faz

- **(a) Lacunas em `AGENTS.md` aninhado e `instructionFiles`:**
  - `packages/coding-agent/src/extensions/context-imports/nested.ts:91` fixa `const NESTED_CONTEXT_NAMES = ["CLAUDE.md", "CLAUDE.local.md"] as const;` — **nunca carrega `AGENTS.md` aninhados** quando o modelo lê ou edita arquivos em subdiretórios de um monorepo!
  - `packages/coding-agent/src/extensions/context-imports/sources.ts:132-135` mantém comentário desatualizado: `"Claude Code reads CLAUDE.md and never AGENTS.md"`.
  - Não existe seletor `instructionFiles` (especialmente o modo corporativo `managed-only` para descartar instruções de projeto/usuário/local).
- **(b) Lacunas em `core/skills.ts` e `extensions/skills-compat/index.ts`:**
  - `packages/coding-agent/src/core/skills.ts:293-345`: `loadSkillFromFile` extrai apenas `name`, `description` e `disable-model-invocation`. Ignora todos os demais campos de frontmatter (`user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `paths`, `when_to_use`, `context`, `agent`, `background`, `hooks`, `arguments`, `shell`).
  - `packages/coding-agent/src/core/skills.ts:358-388`: `formatSkillsForPrompt` manda o modelo usar `read` diretamente no `SKILL.md` (`:368`), sem orçamento `skillListingBudgetFraction` nem truncamento `skillListingMaxDescChars`.
  - Porque o modelo lê `SKILL.md` via `read` em vez de chamar uma ferramenta `Skill`, **todo o pipeline dinâmico é contornado**: `$ARGUMENTS` fica literal, `` !`cmd` `` não executa, `@path` não expande, `context: fork` não bifurca, `hooks` não registram e `skillOverrides: "off"` pode ser contornado lendo o arquivo.
  - `packages/coding-agent/src/extensions/skills-compat/index.ts:404-470`: só intercepta `/skill:<name>` e `/<plugin>:<skill>` digitados pelo usuário (além de `plugin_skill` exclusivo para plugins); e mesmo nesse fluxo **parseia e descarta** `allowed-tools`, `disallowed-tools`, `model`, `effort`, não implementa `paths`, não impede o core de registrar `/skill:<name>` quando `user-invocable: false`, e só aplica parcialmente `skillOverrides` (`"off"` ativo; `"name-only"` e `"user-invocable-only"` incompletos).

---

## 4. Diferença concreta

- **Problema:** em monorepos modernos que padronizam instruções por pacote em `packages/*/AGENTS.md`, o `nycode` carrega apenas o `AGENTS.md` ancestral do `cwd` e ignora os `AGENTS.md` de subdiretórios ao abrir arquivos lá dentro. Paralelamente, skills ricas com `allowed-tools`, `model`, `effort`, `paths`, `context: fork`, `hooks` ou `$ARGUMENTS` funcionam só parcialmente quando digitadas pelo usuário e **quebram completamente** quando acionadas pelo modelo via `read`.
- **Exemplo concreto / traço curto:**
  - *Monorepo (`AGENTS.md` aninhado):* sessão aberta na raiz de um monorepo; agente chama `read("apps/billing/src/tax.ts")`, e existe `apps/billing/AGENTS.md` com regras fiscais críticas do módulo.
    - Hoje (`nested.ts:91`): `nestedContextAttachments` só procura `CLAUDE.md` e `CLAUDE.local.md`; `apps/billing/AGENTS.md` nunca é anexado.
    - Após o fix: `NESTED_CONTEXT_NAMES` inclui `AGENTS.override.md` e `AGENTS.md` (deduplicado por `realpath` e respeitando `instructionFiles` + `claudeMdExcludes`), anexando as instruções do subdiretório no `tool_result` da primeira leitura/edição.
  - *Invocação de skill pelo modelo:* skill `pr-review` (ou skill de projeto) declara `allowed-tools: Bash(git diff *), Read`, `effort: high` e `context: fork`.
    - Hoje: o modelo faz `read(".../SKILL.md")`, lê o YAML cru, não executa `context: fork`, não aplica `allowed-tools` nem `effort`, e recebe `$ARGUMENTS` sem substituição.
    - Após o fix: o modelo chama `skill({ name: "pr-review", args: "HEAD~1" })` → o motor valida `disable-model-invocation` e `skillOverrides`, executa expansão (`$ARGUMENTS`, `` !`cmd` ``, `@path`), registra `hooks` (incluindo `once: true`), aplica `allowed-tools`/`disallowed-tools`/`model`/`effort` com escopo do turno (ou executa `context: fork` no subagente configurado) e devolve o resultado expandido.
- **Solução necessária vs complexidade opcional:**
  - **Necessário:** (a) adicionar `AGENTS.override.md`/`AGENTS.md` a `NESTED_CONTEXT_NAMES`, atualizar comentário em `sources.ts:132`, suportar `instructionFiles: "managed-only"` (+ modos de compatibilidade); (b) criar ferramenta `skill` unificada (substituindo/englobando `plugin_skill` para o modelo), aplicar frontmatter completo (`allowed-tools`, `disallowed-tools`, `model`, `effort`, `paths`, `user-invocable`, `context: fork`, `hooks`) tanto para invocação do modelo quanto `/skill:<name>`, e aplicar `skillListingBudgetFraction`/`skillListingMaxDescChars` + `skillOverrides`.
  - **Opcional / adiado:** skills sincronizadas de nuvem (`anthropic-skills:`) e Skills over MCP (tratado na frente MCP / Achado 30).

---

## 5. Benefício

- **Suporte real a monorepos `AGENTS.md`:** instruções locais de subpacotes passam a ser entregues sob demanda exatamente quando o modelo entra no pacote, sem inflar o prefixo global no startup.
- **Governança corporativa (`instructionFiles: "managed-only"`):** permite que organizações bloqueiem instruções arbitrárias de repositórios externos mantendo apenas políticas gerenciadas.
- **Skills executáveis de verdade pelo modelo:** unifica o comportamento entre usuário (`/skill:<name>`) e modelo (ferramenta `skill`), eliminando falhas silenciosas de `allowed-tools`, `model`, `effort`, `paths`, `context: fork` e `hooks`.
- **Controle de bloat no system prompt:** `skillListingBudgetFraction` (`0.01`) e `skillListingMaxDescChars` (`1536`) impedem que repositórios com dezenas de skills explodam o custo do prefixo.

---

## 6. Custo (tokens/turno, latência, manutenção)

- **Tokens por turno:**
  - Schema da ferramenta `skill` (`name`, `args?`): **`~+120 tokens`** no prefixo quando há skills invocáveis pelo modelo (compensado pela remoção de `plugin_skill` redundante, pelo encurtamento das instruções de `<available_skills>` que deixam de listar caminhos absolutos longos `<location>` de cada skill quando o modelo usa `skill`, e pelo teto `skillListingBudgetFraction`/`skillListingMaxDescChars` — saldo líquido próximo de **`0` a negativo** em projetos com >4 skills!). Em `-p` com `--no-skills` ou 0 skills visíveis, a ferramenta `skill` **não é registrada** (`0` tokens).
  - `AGENTS.md` aninhado: `0` tokens no prefixo inicial; pago apenas sob demanda quando o agente toca um subdiretório que contém `AGENTS.md`.
- **Latência:** desprezível (`< 2 ms` para stat de diretórios aninhados e lookup de skill em memória).
- **Manutenção:** moderada (`M`). Unificar `plugin_skill` e skills comuns em uma só ferramenta `skill` reduz duplicação entre `core/skills.ts`, `extensions/commands/` e `extensions/skills-compat/`.

---

## 7. Riscos

- **Duplicação de contexto quando um subdiretório tem tanto `AGENTS.md` quanto `CLAUDE.md`:** se `CLAUDE.md` fizer `@AGENTS.md`, carregar ambos sem deduplicação duplicaria tokens. Mitigação: semear o `seen` de `@imports` com o `realpath` dos arquivos já carregados no diretório (exatamente como `sources.ts:139-140` já faz para o nível raiz) e respeitar `instructionFiles` (`claude-md-or-agents-md` evita carregar ambos salvo se configurados em `claude-md-and-agents-md` ou quando `CLAUDE.md` acrescenta texto além do `@AGENTS.md`).
- **Mudança de `model`/`effort` durante execução de skill invalidando prompt cache:** trocar de modelo mid-turn por causa do frontmatter `model:` de uma skill quebra o cache do turno seguinte se restaurar logo depois. Mitigação: aplicar `model`/`effort` preferencialmente quando a skill usa `context: fork` (subagente isolado, sem afetar o cache da conversa principal) ou restaurar no fim do turno aproveitando `mid-conversation-output-config-2026-07-01` para `effort` (que não quebra cache no `nycode`!).
- **Regressão de compatibilidade com `headless-lean`:** lembrar que `headless-lean/index.ts:97-102` (corrigido no Achado 15) procurava `<skills>` no prompt; garantir que o marcador de seção `skills` permaneça íntegro.

---

## 8. Nota de clean-room

Especificação estritamente clean-room baseada nos comportamentos públicos documentados (`skills.md`, `memory.md`, `settings-schema.json:3411,3935,3975`, `mods/agents-md/README.md` e `plugin.json`). Nenhum código de `anthropics/claude-code` (inclusive `mods/agents-md/hooks/*`) é copiado ou portado.

---

## 9. Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/extensions/context-imports/nested.ts`:
  - estender `NESTED_CONTEXT_NAMES` (`:91`) para incluir `"AGENTS.override.md"` e `"AGENTS.md"` respeitando a política `instructionFiles` (`claude-md-or-agents-md` padrão, `claude-md-and-agents-md`, `claude-md`, `managed-only`) e `seen` por `realpath`.
- `packages/coding-agent/src/extensions/context-imports/sources.ts` e `index.ts`:
  - atualizar comentário desatualizado em `sources.ts:132-135`;
  - ler `instructionFiles` (precedência `managed > --settings > local > project > user`) e, quando `"managed-only"`, descartar arquivos de instrução de projeto/local/usuário preservando apenas `<managedDir>/CLAUDE.md`, chave managed `claudeMd` e memória.
- `packages/coding-agent/src/core/skills.ts`:
  - estender `SkillFrontmatter` e `Skill` com os campos opcionais: `userInvocable` (`user-invocable`, default `true`), `whenToUse` (`when_to_use`), `argumentHint` (`argument-hint`), `arguments`, `allowedTools` (`allowed-tools`), `disallowedTools` (`disallowed-tools`), `model`, `effort`, `paths`, `context`, `agent`, `background`, `hooks`, `shell`;
  - atualizar `formatSkillsForPrompt` (`:358-388`) para: (1) instruir o uso da ferramenta `skill` quando ativa; (2) excluir skills com `paths:` não ativadas no startup (anexando-as sob demanda quando um arquivo casar com o glob, igual a `.claude/rules/`); (3) aplicar `skillOverrides` (`off` omite, `name-only` emite só `<name>`, `user-invocable-only` omite do prompt do modelo); (4) respeitar `skillListingMaxDescChars` (padrão `1536`) e `skillListingBudgetFraction` (padrão `0.01` da janela de contexto).
- `packages/coding-agent/src/core/agent-session.ts` — não registrar `/skill:<name>` no catálogo de comandos do usuário quando `skill.userInvocable === false`.
- `packages/coding-agent/src/extensions/skills-compat/index.ts` e `packages/coding-agent/src/extensions/skills-compat/skill-tool.ts` (novo):
  - registrar ferramenta unificada `skill` (`{ name: string, args?: string }`), ativa apenas quando houver `≥ 1` skill invocável pelo modelo (absorvendo `plugin_skill` para nomes `<plugin>:<skill>` e mantendo alias temporário interno se necessário);
  - unificar execução de `/skill:<name>` e `skill({ name, args })`: validar `disable-model-invocation` e `skillOverrides`, expandir `$ARGUMENTS` / `$N` / `$name` / `` !`cmd` `` / `@path`, emitir `SKILL_HOOKS_CHANNEL` (com `once: true`), aplicar escopo de turno `allowed-tools` / `disallowed-tools` (reutilizando o motor de regras do Achado 20 e o mecanismo já usado por `extensions/commands/`), aplicar `effort` / `model` no turno (ou no subagente de `context: fork`), e executar `context: fork` + `agent` + `background`;
  - ativar skills com frontmatter `paths:` sob demanda no `tool_result` quando arquivos casados forem lidos/editados (uma vez por sessão, rearmado pós-compactação).
- `packages/coding-agent/src/core/settings-nycode-schema.ts` — adicionar `instructionFiles`, `skillOverrides`, `skillListingBudgetFraction` (`(0, 1]`, default `0.01`) e `skillListingMaxDescChars` (inteiro `> 0`, default `1536`).

### Contrato

```ts
export type InstructionFilesMode =
   | "claude-md-or-agents-md"
   | "claude-md-and-agents-md"
   | "claude-md"
   | "managed-only";

export type SkillOverrideMode = "on" | "name-only" | "user-invocable-only" | "off";
```

- **Ferramenta `skill`:**
  - Entrada: `{ name: string, args?: string }`.
  - Se `disable-model-invocation: true` ou `skillOverrides[name] === "off"` ou `"user-invocable-only"` → recusa com erro claro.
  - Executa expansão completa + hooks + escopo de turno (`allowed-tools`/`disallowed-tools`/`effort`/`model`) ou `context: fork`.
- **Listagem no system prompt:** descrição combinada (`description` + `when_to_use`) truncada em `skillListingMaxDescChars` (`1536`); lista total limitada a `Math.floor(contextWindow * skillListingBudgetFraction * 4)` chars, degradando entradas excedentes para `name-only` ou truncando com aviso de quantas skills foram omitidas.

### Passos de implementação

1. Atualizar `context-imports/nested.ts`, `sources.ts` e `index.ts` para `AGENTS.override.md`/`AGENTS.md` aninhados, novo comentário em `sources.ts:132` e `instructionFiles` (`managed-only`).
2. Estender parsing de frontmatter e orçamento de listagem (`skillListingBudgetFraction`/`skillListingMaxDescChars`/`skillOverrides`) em `core/skills.ts` e filtro `user-invocable: false` em `core/agent-session.ts`.
3. Criar `extensions/skills-compat/skill-tool.ts` unificando invocação pelo modelo (`skill` tool) e invocação por usuário (`/skill:<name>`), honrando `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context: fork`, `hooks` e carregamento lazy por `paths:`.
4. Atualizar schema em `core/settings-nycode-schema.ts`.

### Testes

- `packages/coding-agent/test/harness/extensions/context-imports/nested-agents-md.test.ts`:
  - ler arquivo em `packages/sub/src/a.ts` anexa `packages/sub/AGENTS.md` uma única vez (rearmado após compactação);
  - testa todos os 4 modos de `instructionFiles`, garantindo que `"managed-only"` descarta `AGENTS.md`/`CLAUDE.md` de projeto, local e usuário;
  - verifica ausência de duplicação quando `CLAUDE.md` importa `@AGENTS.md`.
- `packages/coding-agent/test/harness/extensions/skills-compat/skill-tool.test.ts`:
  - invocação pelo modelo via `skill({ name, args })` executa `$ARGUMENTS`, `` !`cmd` `` (bloqueado se `disableSkillShellExecution: true`), `@path`, `context: fork` e registra `hooks`;
  - valida `allowed-tools` e `disallowed-tools` ativos apenas durante o turno da skill;
  - valida aplicação e restauração de `effort`/`model`;
  - valida `user-invocable: false` oculto de `/skill:<name>` mas invocável pela tool, `disable-model-invocation: true` recusado pela tool, `paths:` carregado sob demanda e `skillOverrides` nos 4 modos;
  - valida `skillListingMaxDescChars` e `skillListingBudgetFraction` com 30 skills sintéticas.

### Plano de eval (baseline vs candidato)

Conforme `docs/bench/RUNBOOK.md`:

1. **Eval de monorepo e invocação de skills (`packages/evals/`):** criar `packages/evals/evals/skills-and-nested-agents.eval.ts` (`describeEval`, `runs-per-variant 3`):
   - **Cenário 1 (monorepo `AGENTS.md`):** tarefa exige seguir convenção declarada apenas em `packages/sub/AGENTS.md` ao editar `packages/sub/index.ts` — baseline (não carrega `AGENTS.md` aninhado) vs candidato (carrega). Meta: `≥ 90%` acerto no candidato.
   - **Cenário 2 (skill dinâmica via ferramenta `skill`):** tarefa pede acionar skill com `$ARGUMENTS` e `allowed-tools` — baseline (`read` cru no `SKILL.md`) vs candidato (`skill` tool). Meta: `100%` expansão correta e respeito às restrições no candidato.
2. **Gate de regressão e orçamento de prefixo (`bench/`):**
   - Medir `tiktoken o200k_base` do prefixo padrão (4 skills embutidas visíveis): exigir variação líquida `≤ +120 tokens` no interativo e `0` tokens extras em `-p` quando sem skills dinâmicas.
   - Rodar `bench-pr` (`tier pr`, Base 42 tarefas) contra `docs/bench/baseline-main` — meta: `PASS` no olhar 1 (`IC90 > -10 pp`, razão de custo `≤ 1,05`, razão de turnos `≤ 1,05`).

---

## 10. Critério de aceite

1. `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura ≥ 80% no diff) passam sem erros nem avisos.
2. `AGENTS.md` aninhado é carregado sob demanda em subdiretórios, comentário obsoleto em `sources.ts:132` atualizado e `instructionFiles: "managed-only"` comprovado por teste.
3. Ferramenta `skill` unificada executa `$ARGUMENTS`, `` !`cmd` ``, `@path`, `context: fork`, `hooks`, `skillOverrides`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `paths`, `user-invocable`, `skillListingBudgetFraction` e `skillListingMaxDescChars`.
4. Eval `skills-and-nested-agents.eval.ts` e `bench-pr` Base 42 verdes dentro do orçamento de tokens e custo.

---

## 11. Rollback

- **Runtime:** `instructionFiles: "claude-md"` restaura comportamento restrito a `CLAUDE.md`; `skillOverrides` pode desligar skills específicas individualmente.
- **Código:** reverter PR 3.3 remove `skill-tool.ts` e restaura `nested.ts:91` e `core/skills.ts` ao estado anterior, sem impacto em sessões persistidas.
