# Achado 33 — Guardrails de Descoberta/YAML em `skills` e Paginação de `memory` / `team` `readBoard`

- **Classificação**: **Classe B** (adiciona parâmetros opcionais de paginação/busca `line_offset`/`max_lines`/`query` no schema de `memory` [`+23` tok `o200k_base`], trunca saídas de `plugin_skill`/`memory(list)`/`readBoard`, e altera descoberta/parse de `SKILL.md` — exige testes + eval pareada).
- **Prioridade no backlog**: #16 (Classe B — **P2**).

## 1. Como o Codex faz

1. **Descoberta recursiva limitada de skills**: `discover_skills` (`codex-rs/ext/skills/src/loader/discovery.rs:67-86`) impõe `MAX_SCAN_DEPTH = 6`, `MAX_SKILLS_DIRS_PER_ROOT = 2_000` e `MAX_SKILLS_ENTRIES_PER_ROOT = 20_000` mesmo seguindo symlinks de diretório.
2. **Reparo line-oriented no YAML frontmatter de `SKILL.md`**: `parse_skill_frontmatter_metadata` e `repair_frontmatter_scalar_fields` (`codex-rs/skills/src/parser.rs:50-125`) tentam parse estrito e, em falha por texto não cotado (como `description: Build for AWS: ECS`), envolvem escalares em aspas preservando comentários e blocos literais `|`/`>`.
3. **Budget em leitura de skill, memória com paginação/busca e `readBoard` limitado em bytes**: `skills.read` impõe `response_byte_budget`; `memories/local/search.rs` suporta busca paginada; `codex-rs/message-board/src/tools.rs:446-463` usa `bounded_read()` reduzindo dinamicamente o limite até a serialização JSON caber no orçamento sem truncar no meio do JSON.

## 2. Como o `nycode` faz

1. **Recursão sem guarda de ciclo nem limite em `skills.ts`**: `loadSkillsFromDirInternal` (`packages/coding-agent/src/core/skills.ts:238-274`) chama `statSync` e desce recursivamente via `loadSkillsFromDirInternal(fullPath, ...)` sem checar profundidade, número de entradas ou conjunto de diretórios visitados (ciclo `ln -s .. loop` estoura pilha), além de usar `parseFrontmatter` estrito (`L295`) que descarta `SKILL.md` de terceiros contendo dois-pontos seguidos de espaço (`":"`) na descrição.
2. **`plugin_skill` sem `capForContext`**: em `packages/coding-agent/src/extensions/skills-compat/plugin-skills.ts:177-184`, `outcome.text` é devolvido integralmente (`return { content: [{ type: "text", text: outcome.text }], details: {} }`) sem passar por `capForContext` (diferente da irmã `slash_command`).
3. **`memory` e `team` `readBoard` sem paginação nem teto de saída JSON**: em `packages/coding-agent/src/extensions/memory/index.ts:271-342`, `capIndexForPrompt` instrui chamar `memory(action="list")` quando `MEMORY.md` passa de `200` linhas / `25 KB`, porém `list` devolve todo o conteúdo bruto e `readMemory` (`L271-275`) não oferece paginação `line_offset`/`max_lines` nem `search`; no modo equipe, `readBoard` (`packages/coding-agent/src/extensions/subagent/team/tasks.ts:35-40`) devolve `all.slice(from)` de até `8 MiB`, estourando truncamento bruto em JSON.

## 3. Diferença Concreta

Enquanto `slash_command` e `before_agent_start` de memória já possuem tetos bem definidos no `nycode`, suas ferramentas e fluxos irmãos (`plugin_skill`, `memory(list/read)`, `team readBoard`, `skills.ts`) carecem de guardrails equivalentes contra symlinks cíclicos, frontmatter de terceiros e dumps JSON gigantes.

## 4. Benefício e Custo

- **Benefício**: previne crash de boot por symlink cíclico, recupera skills de terceiros hoje rejeitados pelo parser estrito, e impede estouro de janela de contexto por `plugin_skill`, `MEMORY.md` grande ou `board.jsonl`.
- **Custo em tokens**: **`+23` tok (`o200k_base`)** se `line_offset`, `max_lines` e `query` forem adicionados ao schema da tool `memory` (`{"line_offset":{"type":"integer"},"max_lines":{"type":"integer"},"query":{"type":"string"}}`); `0` tok nos guardrails de `skills.ts`, `plugin_skill` e `readBoard` (economia líquida quando retornos grandes são limitados).
- **Custo em latência**: evita varreduras explosivas de disco no startup.
- **Custo de manutenção**: baixo (~80 linhas).

## 5. Riscos e Licença

- **Riscos**: reparar escalares YAML só pode ocorrer como fallback do `yaml.parse` estrito e nunca deve alterar campos estruturais (`allowed-tools`, listas); `boundedRead` no `readBoard` reduz `next` dinamicamente mantendo paginação idempotente.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); reutiliza helpers `truncate`/`withQuotedFreeText` do próprio `nycode`.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/coding-agent/src/core/skills.ts`: rastrear `visitedRealDirs: Set<string>`, `MAX_SCAN_DEPTH = 6` e `MAX_SCAN_ENTRIES = 20_000`; adicionar fallback line-oriented em erros escalares da descrição de `SKILL.md`.
  - `packages/coding-agent/src/extensions/skills-compat/plugin-skills.ts`: envolver `outcome.text` com `capForContext`.
  - `packages/coding-agent/src/extensions/memory/index.ts`: paginar `list` / `read` com `line_offset`/`max_lines` + ação opcional `search` em `dir`.
  - `packages/coding-agent/src/extensions/subagent/team/tasks.ts`: limitar serialização JSON de `readBoard` a teto de bytes (ex.: `16 KiB` ou limite de contexto) devolvendo cursor `next` correspondente ao último item incluído.
- **Testes unitários**:
  - Symlink cíclico em pasta de skills termina limpo com diagnóstico; `SKILL.md` com `description: Deploy AWS: ECS` carrega corretamente.
  - `readBoard` com 500 entradas retorna página JSON válida cabendo no teto e avança `next` corretamente; `plugin_skill` respeita `capForContext`.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` em `packages/evals` e `bench` (`docs/bench/RUNBOOK.md`).
  - **Suites**: `packages/evals` (tarefas com memória extensa / `board.jsonl` longo) + validação de carregamento de skills de terceiros.
  - **Critério de aprovação**: `MARGIN = -0.10`, custo/turnos `<= 1.10`.
- **Critério de aceite**: testes + `npm run check` + eval pareada aprovada.
- **Rollback**: reverter paginação em `memory`/`team` e manter só guardrails de ciclo/cap.
