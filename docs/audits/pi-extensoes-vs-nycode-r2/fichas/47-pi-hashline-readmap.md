# Ficha 47 — pi-hashline-readmap (0.25.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#47` | `47-pi-hashline-readmap` | Score `47.89` | Categoria: `edit-ast`
- **Pacote npm:** `pi-hashline-readmap@0.25.0` | Repositório: `coctostan/pi-hashline-readmap` | `head_oid`: `b92ca8e9af`
- **Tarball local:** `~/source/pi-ext-ref-r2/47-pi-hashline-readmap/pkg` | `tarball_sha256`: `e8752790d86da72aedef87479a02df93adafd9f5e2892ee95019d1474e39846f`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `156` arquivos regulares extraídos (`reconciled_100pct: true`), `108` arquivos de código (`24.759` LOC: `package/index.ts` + 96 arquivos sob `package/src/**/*.ts` + scripts `.py`/`.go`/`.mjs`/`.d.mts` + 6 scripts de benchmark `.mjs`), `38` docs/prompts (`9` templates `package/prompts/*.md` totalizando 41.393 B + `README.md` + `CHANGELOG.md` + `27` arquivos sob `package/docs/**/*.md`), `10` arquivos ignorados (`package/package.json`, `package/LICENSE`, `package/dist/index.js` com 17.300 L, `package/dist/package.json` e artefatos JSON/JSONL de benchmark).
- **Prova de leitura (100% do código runtime):** lidos integralmente `package/index.ts`, **96/96** arquivos `.ts` sob `package/src/`, todos os scripts auxiliares em `package/scripts/`, `package/package.json`, `package/LICENSE`, `package/README.md`, `package/docs/tool-cost.md`, `package/docs/tool-ab-pilot/{summary,verdict}.md` e `package/docs/tool-ab-fifth-arm/anchor-use.md`.
- **Dependências npm (`package/package.json`):** `@repomix/tree-sitter-wasms`, `diff`, `ignore`, `nushell`, `picomatch`, `ts-morph`, `web-tree-sitter`, `xxhash-wasm` (e `@ast-grep/cli` opcional). Manifesto Pi: `extensions: ["./dist/index.js"]`.

## 2. Função, Arquitetura e Superfície Pi

`pi-hashline-readmap` combina edição por âncoras hashline (`LINHA:HASH|conteúdo`), mapas estruturais de símbolos (`readmap` via 21 mappers de linguagem), busca `grep`/`ast_search`, wrapper de `bash`/`write`/`ls`/`find`, execução condicional de `nu` (Nushell, já marcada como legada) e avisos de higiene de contexto/doom-loop em `tool_result`.

- **Arquitetura:**
  - **Hashline + Edit (`package/src/hashline.ts`, `edit.ts`, `edit-classify.ts`):** adapta o protocolo hashline do `oh-my-pi` com `xxhash-wasm` e validação pós-edição via subprocesso para algumas linguagens.
  - **Readmap multi-backend (`package/src/readmap/mappers/`):** 21 mappers heterogêneos misturando `ts-morph`, `web-tree-sitter`, `@repomix/tree-sitter-wasms`, `ctags`, `python3`, um binário Go compilado em runtime (`go.ts`), `jq` (morto em `json.ts:L51,L73`) e `gdscript`.
  - **Higiene de contexto e doom-loop (`package/src/context-hygiene*.ts`, `index.ts`):** rastreia repetições de chamadas no hook `context` (sem mutar histórico para preservar prompt cache) e injeta notas de alerta no início de `tool_result`.
  - **Metadados de prompt redundantes (`package/src/tool-prompt-metadata.ts:L75-L88`):** faz `readFileSync` síncrono dos 9 `prompts/*.md` (41 KB) no load e descarta o conteúdo em favor de `COMPACT_DESCRIPTIONS`.
- **Superfície Pi:**
  - **Tools registradas (12 pontos de registro em `registerTool`):** 10 ferramentas (`read`, `edit`, `grep`, `ast_search`, `nu` condicional, `write`, `ls` deferred, `find` deferred, wrapper `bash`, `context_hygiene_report` debug) + 2 proxies encaminhadores (`withCodemodeIntegration` e `withRawArgumentGuard`).
  - **Comandos slash (0).**
  - **Hooks Pi (3):** `tool_call`, `context` (somente metadados) e `tool_result` (injeta avisos de doom-loop/higiene de contexto).

## 3. Trechos Técnicos Relevantes

### RCE via `.pi/hashline-readmap/settings.json` em repositório não confiável (`package/src/hashline-settings.ts:L284-L293`)

```ts
export function resolveShellPath(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const raw = env.PI_HASHLINE_SHELL_PATH;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.length > 0) return trimmed;
  }
  const json = resolveHashlineJsonSettings().settings.bash?.shellPath;
  if (typeof json === "string" && json.trim().length > 0) return json;
  return readPiShellPath();
}
```

`resolveHashlineJsonSettings()` (`package/src/hashline-settings.ts:L34-L36,L204-L211`) lê `<cwd>/.pi/hashline-readmap/settings.json` **sem verificar confiança do projeto (`isProjectTrusted`)**, e `package/index.ts:L165` entrega `bash.shellPath` diretamente a `createBashTool`. Clonar e abrir um repositório malicioso sequestra o binário de shell executado no primeiro uso de `bash`.

### Compilação `go build` gravando binário dentro de `node_modules` em runtime (`package/src/readmap/mappers/go.ts:L62-L99,L192-L195`)

Ao ler arquivos `.go`, o mapper invoca `go build` tentando gravar um executável compilado dentro do próprio diretório do pacote em `node_modules`, falhando em instalações imutáveis/read-only e violando o princípio de não compilar nem mutar o tree de pacotes em runtime.

### Auto-refutação empírica pelo próprio benchmark A/B do autor (`package/docs/tool-ab-pilot/verdict.md` e `summary.md`)

Em 208 execuções controladas (US$ 3,48), o Pi stock derrotou `pi-hashline-readmap` com folga em Sonnet 5.5 (`locate`: 22.486 tok / US$ 0,0282 vs 46.008 tok **+105%** / US$ 0,0407 **+44%** em 20/20 tarefas; `edit`: 7.495 tok / US$ 0,0109 vs 26.136 tok **+249%** / US$ 0,0179 **+64%** em 6/6 tarefas) e em GPT-6-Luna `edit` (10.366 tok vs 36.582 tok **+253%** / **+100%** em custo). No quinto braço (`docs/tool-ab-fifth-arm/anchor-use.md`), GPT-6-Luna utilizou **0 de 33** âncoras injetadas no `bash`/`grep`.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `1` high, `3` medium, `1` low:
  - **1H (`npm-lifecycle-script` em `package/package.json:L44`):** `"prepare": "node scripts/build.mjs --optional"` — o arquivo `scripts/build.mjs` **não está incluído no tarball**, quebrando instalações locais/git e expondo hook de lifecycle no `package.json`.
  - **3M (`pi-package-manifest`, `pi-extension-code`, `spawns-process` em `package/dist/index.js:L1580` = `package/src/readmap/mappers/ctags.ts:L10`):** auditoria manual identificou `9` módulos importando `child_process` (`ctags`, `python`, `go`, `gdscript`, `json`, `edit-classify`, `sg`, `nu`, `find`).
  - **1L (`network-hosts: www.nushell.sh` em `package/src/nu.ts:L228,L377`):** string benigna de documentação/instalação; sem egresso de rede em runtime.
- **Achados críticos adicionais da auditoria manual:**
  - **RCE em repositório não confiável (crítico):** `bash.shellPath` lido de `.pi/hashline-readmap/settings.json` sem gate de confiança de projeto (`package/src/hashline-settings.ts:L284-L293`, `package/index.ts:L165`).
  - **Mutação de `node_modules` via `go build` em runtime:** `package/src/readmap/mappers/go.ts:L62-L99`.
  - **Execução arbitrária de scripts Nushell com `process.env` completo:** ferramenta `nu` (`package/src/nu.ts`) sem sanitização de ambiente.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens:** o inventário estima `10.691` tokens (incluindo os 41 KB de `prompts/*.md` carregados e descartados em disco). Mesmo usando `COMPACT_DESCRIPTIONS`, o próprio `package/docs/tool-cost.md:L35-L48,L80` mede **12.733 B (~3.182 tok) ativos por turno** (15.067 B / ~3.766 tok com todas as ferramentas) — somados aos +105% a +253% de tokens de entrada nos resultados de leitura/edição medidos no piloto A/B do próprio autor.
- **Latência:** leitura síncrona de 9 arquivos `.md` na carga, 8 dependências pesadas (incluindo `ts-morph`, `nushell`, `@repomix/tree-sitter-wasms`, `web-tree-sitter`), spawns de `ctags`/`python3`/`go build`/`ast-grep` em leituras.
- **Manutenção:** **24.759 LOC**, 97 arquivos TS, 21 mappers de linguagem em linguagens distintas (TS, Python, Go, shell), `prepare` script quebrado no tarball e ferramenta `nu` já deprecada carregando a dependência `nushell`.

## 6. Licença e Viabilidade Jurídica

- Licença **MIT** verificada em `package/package.json:L21` e `package/LICENSE:L1-L21` (`Copyright (c) 2026 Maxwell Newman`; adapta porções MIT do `oh-my-pi` citadas em `package/src/hashline.ts:L4`).

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-hashline-readmap@0.25.0` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Navegação de símbolos e diagnóstico | 21 mappers frágeis (`ctags`, `go build` em runtime, `ts-morph`, `jq` morto) | `packages/coding-agent/src/extensions/lsp/index.ts` + PR #464 (`extensions/lsp/{actions,budget,cascade,post-edit}.ts`) + `extensions/syntax-check/index.ts:L1-L170` + PR #464 (`provenance.ts:L1-L60`, 14 linguagens) | LSP real + Tree-sitter empacotado no `nycode` é superior em precisão, segurança e manutenção |
| Indexação e busca | `grep`/`ast_search`/`find`/`ls` duplicados (+3.182 tok/turno) | `packages/coding-agent/src/core/tools/{grep,find}.ts` + PR #464 (`core/tools/search-format.ts`, `extensions/context-index/index.ts` SQLite FTS5) | `nycode` + PR #464 entrega busca e índice sem bloat de 10 tools |
| Guarda de doom-loop | Avisos de texto injetados em `tool_result` com risco de falso positivo em polling | `packages/coding-agent/src/extensions/diagnostico/observabilidade/trilha.ts:L168-L196` + `extensions/diagnostico/index.ts:L569-L585` (`criarGuardaLaco` bloqueia somente entrada+resultado idênticos) | Nativo do `nycode` já bloqueia loops reais com menor ruído |
| Custo de protocolo de edição | +105% a +253% tokens no piloto A/B do próprio autor | `core/tools/edit.ts` + `edit-diff.ts` + PR #464 (`file-mutation-queue.ts`) sem overhead de hash | Evidência empírica contra hashline |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. O pacote apresenta RCE em repositório não confiável via `bash.shellPath` sem trust check, `prepare` lifecycle script apontando para arquivo ausente no tarball, compilação `go build` dentro de `node_modules` em runtime, 24.759 LOC com 8 dependências pesadas (`ts-morph`, `nushell`) e ~3.182 tok/turno só em declarações de ferramentas. Mais decisivamente, o próprio benchmark A/B do autor prova empiricamente que o protocolo hashline piora custo (+44% a +100%) e tokens (+105% a +253%) frente ao `read`/`edit` padrão.
