# Ficha 20 — pi-hermes-memory (0.11.0)

## 1. Metadados e Rastreabilidade

- **Slug / Rank / Score:** `20-pi-hermes-memory` | Rank `#20` (top30) | Score `59.46` (`D=0.6813`, `G=1.0`, `S=0.5155`, `A=0.7688`, `P=0.3155`, `M=0.3236`)
- **Pacote npm:** `pi-hermes-memory@0.11.0` (`<https://registry.npmjs.org/pi-hermes-memory/-/pi-hermes-memory-0.11.0.tgz>`)
- **Repositorio:** `chandra447/pi-hermes-memory` (`<https://github.com/chandra447/pi-hermes-memory>`) | `git_head`: `ccdae89064e52a72a1cf55043e7a21964108fa31` | Release: `v0.11.0`
- **Tarball local:** `~/source/pi-ext-ref/20-pi-hermes-memory/pkg` | `tarball_sha256`: `2babef74631b719249769433bc65c7c7b093120bcb4cb87b28f82672beae9b8a`
- **Licenca:** `MIT` (`package/package.json:45`, `package/LICENSE:1-21`, Copyright (c) 2025 Chandra Teja)
- **Sinais de adocao (2026-11-29):** `29.991` downloads/mes | `541` stars | `142` forks | `53` commits em 90d | Pi Gallery `#87` | `2` mencoes independentes
- **Dependencias npm (`package/package.json:64-67`):** `better-sqlite3` (`^13.0.3`, addon nativo C++), `strip-ansi` (`7.2.0`)
- **Lifecycle scripts:** nenhum
- **Manifesto Pi (`package/package.json:14-18`):** `extensions: ["./src/index.ts"]`

## 2. Inventario e Cobertura de Leitura

O tarball contem **92 arquivos regulares** (`22.948` linhas em `85` arquivos de codigo/documentacao primarios, `7` imagens SVG/PNG, zero bundles minificados). O codigo-fonte TypeScript esta organizado em `src/` (`58` arquivos, sendo `src/index.ts`, `src/store/*`, `src/tools/*`, `src/handlers/*`).

- **Lidos 100% integralmente (nucleo Pi, prompts, scanner de seguranca, schema, tools e handlers-chave):**
  - `package/package.json` (68 linhas)
  - `package/LICENSE` (21 linhas)
  - `package/src/index.ts` (481 linhas — ponto de entrada completo)
  - `package/src/constants.ts` (492 linhas — todos os prompts, padroes de correcao e limites)
  - `package/src/config.ts` (288 linhas — configuracao completa e defaults)
  - `package/src/prompt-context.ts` (71 linhas — composicao de prompt por modo)
  - `package/src/store/content-scanner.ts` (101 linhas — scanner de prompt injection, Unicode invisivel e segredos)
  - `package/src/store/schema.ts` (121 linhas — schema SQLite FTS5 trigram)
  - `package/src/store/standing-instructions.ts` (258 linhas — instrucoes fixadas pelo usuario)
  - `package/src/tools/memory-tool.ts` (487 linhas — `memory_add`/`memory_replace`/`memory_remove`)
  - `package/src/tools/memory-search-tool.ts` (111 linhas — `memory_search` com `hit_count`)
  - `package/src/tools/session-search-tool.ts` (246 linhas — `session_search` modos `legacy` e `anchors`)
  - `package/src/handlers/correction-detector.ts` (linhas 1-250 de 305)
- **Inspecionados parcialmente por estrutura e secoes-chave:**
  - `package/src/handlers/background-review.ts` (linhas 1-120 de 358), `src/handlers/session-flush.ts` (linhas 1-120 de 290), `src/handlers/pi-child-process.ts` (linhas 1-120 de 525), `src/store/memory-store.ts` (linhas 1-150 de 1.309), `src/store/session-anchor-search.ts` (linhas 1-80 de 472).
  - Demais modulos auxiliares de migracao, lock de arquivo, comandos slash e `docs/*` foram inventariados por lista de arquivos e escaneados por comandos/spawn/credenciais.

## 3. Funcao e Arquitetura

`pi-hermes-memory` traz para o Pi a arquitetura de memoria persistente e ciclo de aprendizado do Hermes Agent, combinando armazenamento hibrido Markdown + SQLite FTS5 (`better-sqlite3`), busca de sessoes passadas, scanner de seguranca em escritas, instrucoes permanentes fixadas pelo usuario e gerenciamento de habilidades procedurais.

Os componentes centrais verificados sao:

1. **Modo `policy-only` por padrao + `STANDING.md` com proveniencia estrutural (`src/config.ts:86-87`, `src/prompt-context.ts:43-71`, `src/store/standing-instructions.ts:1-258`):**
   - Em vez de despejar `MEMORY.md` e `USER.md` inteiros em todo turno (modo `legacy-inject`), o modo padrao `policy-only` injeta apenas a politica de uso (`<memory-policy>`) e instrui o modelo a consultar `memory_search` sob demanda.
   - Para proibicoes e diretivas que o modelo nao saberia procurar antes de agir, `STANDING.md` e um armazenamento fisicamente separado (teto de 20 entradas / 2.000 chars) gravavel **apenas** pelo usuario (`/memory-pin` ou edicao manual) e nunca por revisoes automaticas ou pelo detector de correcoes.
2. **Scanner de seguranca na escrita (`src/store/content-scanner.ts:7-101`):** toda escrita de memoria ou standing instruction passa por `scanContent()`, que rejeita: (a) 10 caracteres Unicode invisiveis/BiDi (`U+200B..U+2060`, `U+FEFF`, `U+202A..U+202E`), (b) 11 padroes de prompt injection e exfiltracao (`ignore previous instructions`, `you are now`, `do not tell the user`, `curl $API_KEY`, `~/.ssh`, `authorized_keys`) e (c) 20 padroes de credenciais/segredos (`sk-ant-api`, `sk-`, `AKIA`, `ghp_`, `xoxb-`, `Bearer`, chaves privadas PEM, variaveis `*_API_KEY`/`DATABASE_URL`, atribuicoes `password=`/`secret=`/`token=`).
3. **Espelho SQLite FTS5 trigram + busca de sessoes (`src/store/schema.ts:13-121`, `src/tools/session-search-tool.ts:52-246`):**
   - Mantem `sessions`, `session_files`, `messages` + `message_fts` (`tokenize='trigram'`) e `memories` + `memory_fts` (`tokenize='trigram'`), com triggers de sincronizacao, backfill incremental dos JSONLs em `~/.pi/agent/sessions`, indexacao live em `message_end`, checkpoint `TRUNCATE` no `session_shutdown` e rastreamento de `hit_count` / `last_hit_at` em cada busca (`src/tools/memory-search-tool.ts:87-93`).
   - Oferece ainda um modo opt-in `sessionSearch.variant = "anchors"` (`src/store/session-anchor-search.ts`) que busca diretamente nos arquivos JSONL sem SQLite e devolve apenas ancoras compactas `caminho:inicio-fim`.
4. **Loop de aprendizado automatico em background (`src/handlers/{background-review,correction-detector,session-flush,auto-consolidate}.ts`):**
   - Ligado por padrao (`reviewEnabled`, `flushOnCompact`, `flushOnShutdown`, `autoConsolidate`, `correctionDetection` todos `true` em `src/config.ts:93-104`).
   - Usa transporte `direct` por padrao (chamada LLM *in-process* retornando JSON `{"operations":[...]}` para preservar o prompt cache da sessao pai), com fallback para subprocesso `pi -p` restrito por `--tools memory_add,memory_replace,memory_remove` e protegido por watchdog (`src/handlers/child-process-watchdog.mjs`).
   - `correction-detector.ts:82-124` usa filtro em dois passos: padroes negativos (suprimem `no worries`, `no problem`, `actually looks great`) -> padroes fortes (`don't do that`, `not like that`, `I told you`) -> padroes fracos (`no`, `wrong`, `actually`, `stop`) exigindo verbo diretivo em seguida, com rate limit de 1 captura a cada 3 turnos.
5. **Habilidades procedurais (`skill_manage`, `src/index.ts:66-91,345`):** grava arquivos `SKILL.md` estruturados em pasta propria da extensao (`pi-hermes-memory/skills` ou `projects-memory/<proj>/skills`) descobertos via hook `resources_discover`, evitando sobrescrever habilidades instaladas manualmente pelo usuario.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Hooks Pi registrados (`src/index.ts`, `src/tools/memory-tool.ts`, `src/handlers/*`):**
  - `session_start`: carrega `STANDING.md`, inicializa/sincroniza SQLite (se nao `lazy`), dispara backfill e atualiza contexto de habilidades.
  - `resources_discover`: expoe diretorios de habilidades geradas pela extensao (`src/index.ts:88-90`).
  - `before_agent_start`: injeta `<memory-policy>` + `<standing-instructions>` via `systemPromptOptions.appendSystemPrompt` quando `sections` existe (Pi >= 0.86), ou anexa a `event.systemPrompt` (`src/index.ts:312-339`).
  - `tool_result`: converte `details.success === false` das tools `memory_*` em `{ isError: true }` (`src/tools/memory-tool.ts:309-313`).
  - `message_end`: indexacao live da sessao + sinalizacao de possiveis correcoes do usuario.
  - `turn_end`: revisao periodica de aprendizado (a cada `nudgeInterval = 10` turnos ou `nudgeToolCalls = 15`) e captura imediata de correcao.
  - `session_before_compact`: flush de memorias antes da compactacao (`flushOnCompact: true`, teto 60 s).
  - `session_shutdown`: flush final (teto 10 s), indexacao da sessao ativa, espera de backfill/live-index e `dbManager.close()`.
- **Tools registradas (6 tools por padrao):**
  1. `memory_add` (**329 tokens** de descricao)
  2. `memory_replace` (**333 tokens**)
  3. `memory_remove` (**330 tokens**)
  4. `memory_search` (**152 tokens**)
  5. `session_search` (**91 tokens** no modo `legacy`; **156 tokens** no modo `anchors`)
  6. `skill_manage` (**836 tokens**; desativavel via `skillsEnabled: false`)
- **Comandos slash registrados (10 comandos):**
  - `/memory-consolidate`, `/memory-index-sessions`, `/memory-insights`, `/memory-interview`, `/learn-memory-tool`, `/memory-preview-context`, `/memory-skills`, `/memory-pin`, `/memory-switch-project`, `/memory-sync-markdown`.
- **Custo de tokens (`o200k_base`, medido diretamente via `tiktoken`):**
  - `MEMORY_POLICY_PROMPT` (padrao `"full"`, `src/constants.ts:111-163`): **809 tokens** (4.118 chars); modo `"compact"` (`src/constants.ts:165-188`): **330 tokens** (1.792 chars)
  - Descricoes das 6 tools registradas (config padrao): **2.071 tokens** (notar redundancia: `MEMORY_TOOL_DESCRIPTION` de 303 tokens e repetida integralmente nas 3 tools `memory_add`, `memory_replace` e `memory_remove`, somando `992` tokens; o metricador automatico estimou `1.058` tokens porque leu apenas as literais sem expandir o template compartilhado)
  - **Custo fixo por turno na configuracao padrao:** ~**2.880 tokens** (politica + descricoes das 6 tools, fora schemas JSON e eventual `STANDING.md` de ate 2.000 chars), **alem de chamadas LLM extras automaticas em background** (revisao a cada 10 turnos/15 tools, detector de correcao, flush pre-compactacao e auto-consolidacao).

## 5. Trechos-Chave Comentados

### Bloqueio de Unicode invisivel, prompt injection e segredos (`package/src/store/content-scanner.ts:54-86`)

```ts
const INVISIBLE_CHARS = new Set([
  '\u200b', '\u200c', '\u200d', '\u2060', '\ufeff',
  '\u202a', '\u202b', '\u202c', '\u202d', '\u202e',
]);

export function scanContent(content: string): string | null {
  for (const char of content) {
    if (INVISIBLE_CHARS.has(char)) {
      return `Blocked: content contains invisible unicode character U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')} (possible injection).`;
    }
  }
  for (const { pattern, id } of MEMORY_THREAT_PATTERNS) {
    if (pattern.test(content)) {
      return `Blocked: content matches threat pattern '${id}'...`;
    }
  }
  for (const { pattern, id, severity } of SECRET_PATTERNS) {
    if (pattern.test(content)) {
      return `Blocked: content looks like a ${severity}-severity credential or secret ('${id}')...`;
    }
  }
  return null;
}
```

Defesa simples, deterministica, zero-dependencia e extremamente eficaz contra envenenamento persistente de memoria (prompt injection gravado em disco que retorna em sessoes futuras) e vazamento acidental de chaves API para arquivos Markdown.

### Proveniencia estrutural de `StandingInstructions` (`package/src/store/standing-instructions.ts:13-20`)

```ts
 * Provenance is a property of the storage, not of a flag: background review,
 * consolidation and the correction detector all write through MemoryStore and
 * never touch this file, so a model-generated memory has no path into the
 * always-injected block. Only a direct user edit or /memory-pin can write here.
```

Separacao arquitetural exemplar: evita que qualquer memoria gerada pelo modelo (ou contaminada por dados externos) se promova a regra de alta prioridade sempre presente no system prompt.

## 6. Vetting de Seguranca (presente-de-grego)

- **Relatorio automatizado (`2026-11-29-vetting-grego.json`):** `0` `high`, `2` `medium` (`pi-package-manifest`, `pi-extension-code`).
- **Analise manual de superficie de ataque:**
  - **Telemetria / rede externa:** zero telemetria externa. Nenhum envio HTTP a terceiros; `external_hosts` contem apenas `github.com` (links de README/repositorio). Os `cred_hits` apontados pelo scanner (`src/store/content-scanner.ts:18-45`) sao justamente as regexes defensivas que **bloqueiam** credenciais.
  - **Execucao de subprocessos:** quando `reviewTransport: "subprocess"` ou em fallback do modo `direct`, lanca `pi -p` via `child-process-watchdog.mjs` com flag `--tools memory_add,memory_replace,memory_remove` (`src/constants.ts:199`) e env `PI_HERMES_MEMORY_CHILD=1` para impedir recursao infinita e proibir `bash`/`edit`/`write`.
  - **Risco operacional (custo silencioso + addon nativo):** (1) dependencias nativas em C++ (`better-sqlite3`) aumentam fragilidade de instalacao entre versoes de Node/plataformas; (2) todos os gatilhos automaticos de LLM em background (`reviewEnabled`, `flushOnCompact`, `flushOnShutdown`, `correctionDetection`, `autoConsolidate`) vem ligados por padrao, consumindo tokens do provedor do usuario em segundo plano; (3) `atomic-lock-coordinator.ts` usa `child_process` para coordenacao de lock.

## 7. Comparacao Direta vs Nycode

| Dimensao | `pi-hermes-memory` v0.11.0 | `nycode` (SHA `34ac275fc`) | Avaliacao |
|---|---|---|---|
| Seguranca de escrita (segredos + injection + BiDi) | `scanContent()` bloqueia Unicode invisivel, 11 padroes de injection/exfiltracao e 20 padroes de credenciais (`src/store/content-scanner.ts:7-101`) | `packages/coding-agent/src/extensions/memory/index.ts:216-268` grava qualquer texto recebido pela tool `memory` sem scanner de segredos nem de injection | **Lacuna clara no Nycode** — melhoria imediata e barata |
| Busca em sessoes passadas (`session_search`) | Indice SQLite FTS5 trigram sobre JSONLs de sessoes + modo `anchors` leve sem banco (`src/tools/session-search-tool.ts:52-246`, `schema.ts:52-57`) | Nao possui busca indexada sobre sessoes passadas (`~/.nycode/agent/sessions`) | **Capacidade ausente no Nycode** (e implementavel sobre `node:sqlite` sem `better-sqlite3`) |
| Busca em memorias + sinais de uso (`hit_count`) | `memory_search` com filtros `target`/`project`/`category` + contagem de `hit_count`/`last_hit_at` para envelhecimento (`src/tools/memory-search-tool.ts:87-93`) | `memory` carrega indice `MEMORY.md` (teto 200 linhas / 25 KB) + `read`/`list`, sem busca FTS nem `hit_count` (`memory/index.ts:38-47,524-621`) | **Complementares**: indice pequeno do Nycode e otimo em custo fixo; busca FTS5 + `hit_count` ajuda quando o historico cresce |
| Custo de tokens por turno e simplicidade | ~`2.880` tokens/turno (6 tools com descricao repetida + politica de 809 tokens) + 10 comandos + chamadas LLM automaticas em background + `better-sqlite3` nativo | 1 unica tool (`memory`, ~100 tokens) + 1 comando (`/memory`), zero chamadas LLM ocultas em background, zero dependencia nativa | **Nycode muito mais enxuto e previsivel em custo** |
| Habilidades procedurais (`skill_manage`) | Gerencia `SKILL.md` proprios via `resources_discover` (`src/index.ts:66-91`) | Ja possui `skills-compat`, `/learn` e carregamento nativo de habilidades | **Ja coberto no Nycode** |

## 8. Veredito

- **Acao:** `MELHORAR existente`
- **Classe:** `A`
- **Justificativa:** Nao convem instalar `pi-hermes-memory` como extensao pronta no Nycode devido ao custo de ~2.880 tokens/turno (com 6 tools e descricao duplicada 3x), a dependencia nativa `better-sqlite3`, a sobreposicao com o sistema de habilidades do Nycode e as chamadas LLM automaticas ligadas por padrao. Contudo, o codigo (MIT puro, arquitetura limpa) traz melhorias diretas de Classe A para evoluir `packages/coding-agent/src/extensions/memory/` (e uma tool opcional de busca em sessoes):
  1. **Scanner de seguranca na escrita de memoria (`content-scanner`):** bloquear segredos/chaves API, caracteres Unicode invisiveis/BiDi e padroes de prompt injection em `saveMemory()` (`packages/coding-agent/src/extensions/memory/index.ts:216-268`), eliminando risco de envenenamento persistente e vazamento de credenciais.
  2. **Busca em sessoes passadas (`session_search`) sobre `node:sqlite` (ou modo `anchors` zero-banco):** permitir que o agente localize decisoes e discussoes de sessoes anteriores em `~/.nycode/agent/sessions/` retornando ancoras `arquivo:inicio-fim` ou trechos FTS5 limitados, sem `better-sqlite3`.
  3. **Sinais de uso e envelhecimento (`hit_count`/`last_referenced`) + `memory_search` quando o indice passa do teto:** ajudar na poda de entradas obsoletas de `MEMORY.md` sem perder memorias antigas mas frequentemente consultadas.
