# Ficha 50 — agent-ste (0.5.4)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#50` | `50-agent-ste` | Score `47.24` | Categoria: `git-pr-review`
- **Pacote npm:** `agent-ste@0.5.4` | Repositório: `ctotheameron/agent-ste` | `head_oid`: `6dcabfac81`
- **Tarball local:** `~/source/pi-ext-ref-r2/50-agent-ste/pkg` | `tarball_sha256`: `02a8c07c636f182641440dd10c486cc071281258df747abe60000a173d4eaf91`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `80` arquivos regulares extraídos (`reconciled_100pct: true`), `49` arquivos de código JS (`18.795` LOC: `package/extension.mjs` 316 L, `5` arquivos `package/src/host/*.mjs` 823 L, `3` arquivos `package/bin/*.mjs` 170 L, `10` módulos do motor `package/dist/ste/ste*.mjs` 2.987 L e `30` módulos da stdlib Gleam compilada `package/dist/{prelude,gleam_*}.mjs` 14.499 L), `2` docs (`package/README.md` 266 L, `package/commands/ste.md` 23 L), `29` arquivos ignorados (`package/package.json`, `package/LICENSE`, `.claude-plugin/*`, `hooks/hooks.json` e fontes/artefatos Erlang `.erl` não usados no runtime Node).
- **Prova de leitura (100% do código runtime próprio):** lidos integralmente `package/extension.mjs` (316 L), todos os `5` arquivos de `package/src/host/*.mjs` (823 L), todos os `3` arquivos de `package/bin/*.mjs` (170 L), todos os `10` módulos do motor `package/dist/ste/ste*.mjs` (2.987 L), `package/package.json`, `package/LICENSE`, `package/README.md` e `package/commands/ste.md` (os 14.499 LOC restantes são stdlib Gleam gerada por compilador).
- **Dependências npm (`package/package.json`):** `0` dependências de runtime. Manifesto Pi: `extensions: ["./extension.mjs"]`.

## 2. Função, Arquitetura e Superfície Pi

`agent-ste` impõe as regras do padrão aeroespacial **ASD-STE100 (Simplified Technical English)** sobre prosa em inglês escrita pelo agente — tanto em respostas no chat quanto em arquivos, comentários de código e mensagens `git commit -m`.

- **Arquitetura:**
  - **Motor compilado de Gleam para JS (`package/dist/ste/ste/{checks,dictionary,rule,scan,segment,select,source,suppress,token}.mjs`):** aplica 12 regras determinísticas exclusivas para língua inglesa (bloqueia contrações, ponto e vírgula, tempos progressivos/perfeitos, frases >25 palavras, parágrafos >6 frases e vocabulário comum como `ensure`, `modify`, `begin`, `require`, `additional`).
  - **Camada 1 — Injeção no system prompt (`package/extension.mjs:L177-L194`):** injeta dinamicamente `promptText(compiled)` (`package/dist/ste/ste.mjs:L164-L197`, gerado a partir da tabela de regras e dicionário) em `before_agent_start` em **todo turno**.
  - **Camada 2 — Gate bloqueante em `tool_call` (`package/extension.mjs:L198-L213`):** intercepta `write`, `edit`, `say` e `bash` com `-m` (commit messages), bloqueando a ferramenta (`{ block: true, reason }`) em caso de violação dura.
  - **Camada 3 — Retroloop em `message_end` / `agent_settled` (`package/extension.mjs:L221-L310`):** audita cada resposta do assistente e injeta notas de correção via `steer`/`nextTurn` (até `NOTE_CAP = 3`), forçando turnos extras de reescrita.
- **Superfície Pi:**
  - **Tools registradas (2):** `ste_lint` (`package/extension.mjs:L95-L127`) e `say` (`exposure: "model-only"`, `package/extension.mjs:L131-L174`).
  - **Comandos slash (1):** `/ste [off|strict|strict off]` (`package/extension.mjs:L71-L93`).
  - **Hooks Pi (5):** `session_start`, `before_agent_start`, `tool_call`, `message_end`, `agent_settled`, `session_shutdown`.

## 3. Trechos Técnicos Relevantes

### Injeção dinâmica em todo turno e bloqueio de escritas (`package/extension.mjs:L177-L213`)

```js
  pi.on("before_agent_start", (event) => {
    const sections = event.systemPromptOptions?.sections;
    if (!enabled) {
      return undefined;
    }
    const parts = [promptText(compiled)];
    if (strict) {
      parts.push(STRICT_NOTE);
    }
    const text = parts.join("\n\n");
    if (sections) {
      sections.ste = text;
      return undefined;
    }
    return { systemPrompt: `${event.systemPrompt}\n\n${text}` };
  });

  pi.on("tool_call", (event, ctx) => {
    if (!enabled) {
      return undefined;
    }
    const target = subjectOf(event);
    if (!target) {
      return undefined;
    }
    const result = check(compiled, target);
    report(ctx, result.violations);
    return result.reason === undefined
      ? undefined
      : { block: true, reason: result.reason };
  });
```

O custo de prompt é oculto na análise estática porque `promptText(compiled)` monta a tabela completa de regras e substituições em runtime (~1.300 tokens por turno), enquanto o hook `tool_call` bloqueia edições válidas de código/documentação em repositórios multilíngues ou com terminologia técnica padrão.

### Caminhada de `.ste.json` em diretórios pais sem trust check (`package/src/host/config.mjs:L44-L59`)

Percorre os diretórios ancestrais a partir de `cwd` carregando `.ste.json` sem checar confiança do projeto; no adaptador auxiliar para Claude Code (`package/src/host/session.mjs:L30,L72-L75`), grava estado em caminho previsível compartilhado `/tmp/ste-session/<sessionId>.json` sem `0o700`/`0o600`.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `0` high, `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/extension.mjs:L1`), `0` low.
- **Auditoria manual:**
  - Zero acesso de rede, zero `eval`, zero `child_process`.
  - Carregamento de `.ste.json` em `cwd` e diretórios pais sem gate de confiança do projeto (`package/src/host/config.mjs:L44-L59`).
  - Diretório compartilhado previsível `/tmp/ste-session/` sem permissões restritas no adaptador de sessão (`package/src/host/session.mjs:L30,L72-L75`).
  - Artefatos `.erl` não utilizados empacotados desnecessariamente no tarball npm.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens:** o inventário estático registra apenas `249` tokens (schemas de `ste_lint`/`say`), mas o custo real em runtime é muito maior: `promptText(compiled)` (`package/dist/ste/ste.mjs:L164-L197`) injeta **~1.300 tokens/turno** permanentemente em `before_agent_start`, além de disparar até `NOTE_CAP = 3` turnos adicionais de retrabalho via `steer`/`nextTurn` quando o modelo usa vocabulário normal em inglês ou escreve em português.
- **Latência:** baixa na análise lexical local, porém alta no tempo total de resposta por bloqueios em `tool_call` e reescritas forçadas de turno.
- **Manutenção:** 18.795 LOC compilados de Gleam (incluindo 14.499 LOC de runtime/stdlib Gleam) e escopo estritamente restrito ao padrão ASD-STE100 em inglês.

## 6. Licença e Viabilidade Jurídica

- Licença **MIT** verificada em `package/package.json:L30` e `package/LICENSE:L1-L21` (`Copyright (c) 2026 Cameron Austgen`). O próprio autor documenta em `package/dist/ste/ste/dictionary.mjs:L420-L427` que a ASD restringe a redistribuição do dicionário completo ASD-STE100, limitando o pacote a um subconjunto curado.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `agent-ste@0.5.4` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Escopo e compatibilidade linguística | Linter rígido ASD-STE100 exclusivo para inglês; bloqueia palavras corriqueiras (`ensure`, `modify`, `require`) e gera ruído em documentação pt-BR | `AGENTS.md` e regras de projeto configuráveis por repositório (suportando docs em pt-BR e código/comentários em inglês) | Incompatível com uso geral e multilíngue do `nycode` |
| Custo de prompt e turnos | +~1.300 tok/turno fixos + bloqueios em `write`/`edit`/`bash -m` + até 3 turnos extras por resposta | `0` tok/turno e zero retroloop forçado de estilo prosaico | Prejuízo direto de tokens, latência e assertividade |
| Garantia de qualidade em edições | Foca estilo de prosa aeroespacial | `extensions/syntax-check/index.ts` + `extensions/lsp/` + `npm run check` | Validação sintática e de tipos no `nycode` ataca erros reais de engenharia |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. Ferramenta ultranicho de prosa aeroespacial (ASD-STE100 exclusivo para inglês) que injeta ~1.300 tokens por turno dinamicamente no system prompt, bloqueia `write`/`edit`/`git commit -m` por regras léxicas rígidas, força turnos extras de reescrita (`steer`/`nextTurn`), carrega `.ste.json` sem trust check e é incompatível com repositórios multilíngues (incluindo documentação em pt-BR do próprio `nycode`).
