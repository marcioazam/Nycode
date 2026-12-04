# Ficha 18 — gentle-engram (0.8.0)

## 1. Metadados e Rastreabilidade

- **Slug / Rank / Score:** `18-gentle-engram` | Rank `#18` (top30) | Score `60.21` (`D=0.6702`, `G=1.0`, `S=0.7394`, `A=0.836`, `P=0.0`, `M=0.1618`)
- **Pacote npm:** `gentle-engram@0.8.0` (`<https://registry.npmjs.org/gentle-engram/-/gentle-engram-0.8.0.tgz>`)
- **Repositorio:** `Gentleman-Programming/engram` (subdiretorio `plugin/pi`, `<https://github.com/Gentleman-Programming/engram>`) | `git_head`: `c6ba9e3c0e98ffa0d5591481d8670a575e7b70b0` | Release do monorepo: `v3.7.2`
- **Tarball local:** `~/source/pi-ext-ref/18-gentle-engram/pkg` | `tarball_sha256`: `6acea0aa5faf963aa475402c54449dd9e22b30b0ae989876717ddc866b4b5eb1`
- **Licenca:** `package/package.json:6` declara `MIT`, mas **nao ha arquivo `LICENSE` no tarball** (`files` em `package/package.json:46-59` omite `LICENSE`)
- **Sinais de adocao (2026-11-29):** `25.338` downloads/mes | `8.350` stars (monorepo) | `839` forks | `819` commits em 90d | Pi Gallery `#121` | `0` mencoes independentes
- **Dependencias npm:** `0` dependencias diretas (`peerDependencies` opcionais: `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`, `typebox`) — depende de um binario externo em Go (`engram`) nao empacotado no tarball
- **Lifecycle scripts:** nenhum
- **Manifesto Pi (`package/package.json:40-45`):** `extensions: ["./index.ts"]`

## 2. Inventario e Cobertura de Leitura

O tarball contem **59 arquivos regulares** (`19.253` linhas totais incluindo 47 arquivos de teste em `test/*.test.mjs`; `10` arquivos de codigo/documentacao primarios fora `test/` somando `5.166` linhas e `1` imagem PNG).

- **Lidos 100% integralmente (todos os arquivos de execucao e contrato):**
  - `package/package.json` (80 linhas)
  - `package/index.ts` (3.377 linhas — 100% lido)
  - `package/cli.js` (114 linhas)
  - `package/compaction-recovery.js` (106 linhas)
  - `package/memory-tool-chrome.js` (167 linhas)
  - `package/private-redaction.js` (44 linhas)
  - `package/runtime-contract.js` (26 linhas)
  - `package/runtime-contract.json` (278 linhas)
  - `package/README.md` (961 linhas; linhas 1-200 lidas diretamente)
- **Declaracao honesta de arquivos nao lidos linha-a-linha:**
  - Os 47 arquivos de teste em `package/test/*.test.mjs` (`~14.000` linhas) e `package/mcp-template.json` (13 linhas) nao sao carregados em producao pelo Pi; apenas os hits de `eval` em `test/index-source.test.mjs` foram verificados como codigo de teste estatico (nao de runtime).
  - O servidor de persistencia real (`engram`, binario Go com SQLite + FTS5 e replicacao Engram Cloud) e externo ao pacote npm e nao integra este tarball.

## 3. Funcao e Arquitetura

`gentle-engram` e um adaptador HTTP Pi-nativo de 3.377 linhas que conecta eventos de sessao do Pi a um servidor externo em Go (`engram serve` ou `engram run -d`), expondo memoria persistente entre sessoes, projetos, compactacoes e agentes MCP.

A arquitetura possui cinco blocos bem marcados:

1. **Gerenciamento de ciclo de vida do daemon Go (`package/index.ts:782-1585`):**
   - Modo padrao compartilhado: consulta `engram instance-id`, sonda `GET /health` para distinguir servidores `ready`, `refused`, `foreign`, `legacy` e `identity_missing`, recusa adotar ou matar servidores estrangeiros (*fail-closed*) e, se ausente, tenta `engram run -d` com fallback para `engram serve` desacoplado (`package/index.ts:1246-1347`).
   - Modo `ENGRAM_SERVER_MODE=session-owned` (`package/index.ts:1349-1464`): lanca filho nao-desacoplado `engram serve --session-owned` vinculado ao EOF do `stdin`, passando token Bearer aleatorio de 256 bits por `ENGRAM_TOKEN`, validando um registro JSON estrito em `stdout` (`127.0.0.1:<porta>`, `pid` exato, `instance_id` hex-32) e verificando o contrato HTTP em `GET /runtime-contract` contra `runtime-contract.json` (`package/index.ts:794-877`).
2. **Identidade de sessao, continuacoes e sessoes satelite (`package/index.ts:1657-1967`):**
   - Persiste mapeamento `runtimeID -> effectiveID` (incluindo continuacoes `:resume:N`) como custom entries `engram-effective-session` no branch do Pi para sobreviver a reloads e retomadas.
   - Escritas direcionadas explicitamente a outro projeto (`project`/`cwd`) abrem uma sessao satelite isolada (`<runtimeID>@<targetProject>`) para nao contaminar a posse de projeto da sessao principal (`package/index.ts:1836-1928`).
3. **Politica de escrita e recuperacao de replay (`package/index.ts:264-284`, `556-683`):**
   - Leituras fazem ate 3 tentativas com backoff exponencial; escritas sao *single-attempt* (`timeout = 3000 ms`) para evitar duplicacao em timeout ambiguo.
   - `mem_save` usa `postObservationWithReplayRecovery` com `operation_id` (UUID) congelado e consulta `GET /observations/save-result?operation_id=...` antes de autorizar um unico replay identico em bytes.
4. **Captura passiva e recuperacao pos-compactacao (`package/index.ts:3220-3376`, `compaction-recovery.js:1-106`):**
   - `before_agent_start` envia todo prompt do usuario > 10 chars (apos redacao de `<private>` e truncamento em 2.000 chars) para `POST /prompts`.
   - `tool_execution_end` envia toda saida > 50 chars de tools nao-Engram para `POST /observations/passive`.
   - `session_compact` extrai o resumo compactado, arquiva em `POST /observations` (`topic_key: "session/compaction-recovery"`), carrega `GET /context/compaction` e enfileira uma mensagem oculta no proximo `before_agent_start` parametrizada por 4 estados explicitos de `ArchiveOutcome` (`confirmed`, `failed`, `unknown`, `unavailable`).
5. **Protocolo de posse em ponte (`engram:bridge:claim:v1`, `package/index.ts:2994-3070`):** responde no barramento local `pi.events` para coordenar com pontes Claude/Pi sem duplicar registros de sessao nem capturas de prompt (usando SHA-256 do prompt).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Hooks Pi registrados (`package/index.ts:3105-3376`):**
  - `input`: registra proveniencia do input (`user` vs `extension`).
  - `message_start`: limpa contexto de prompt em turnos enfileirados (steer/follow-up).
  - `session_start`: inicializa daemon/contrato, instala bridge responder e atualiza status `engram` no rodape.
  - `session_shutdown`: encerra sessao principal e satelites (ignora persistencia em `reason === "reload"`) e fecha transporte `session-owned`.
  - `session_compact`: arquiva resumo compactado e agenda aviso de recuperacao.
  - `before_agent_start`: injeta `MEMORY_INSTRUCTIONS` via `systemPromptOptions.appendSystemPrompt` (ou retorna `systemPrompt`), entrega aviso pos-compactacao como mensagem oculta e envia prompt do usuario para `/prompts`.
  - `tool_execution_end`: envia saida de tools nao-Engram (> 50 chars) para `/observations/passive`.
- **Tools registradas (`ENGRAM_TOOLS` em `package/index.ts:88-129`, `2945-2983`):** **23 tools `mem_*`** (`14` diretas + `9` com `exposure: "deferred"` que voltam a diretas caso a sessao nao tenha `codemode` nem `tool_search`, `index.ts:2987-2992`):
  - Diretas (14): `mem_search`, `mem_save`, `mem_update`, `mem_suggest_topic_key`, `mem_save_prompt`, `mem_session_summary`, `mem_context`, `mem_get_observation`, `mem_session_end`, `mem_current_project`, `mem_doctor`, `mem_capture_passive`, `mem_review`, `mem_judge`.
  - Diferidas (9): `mem_search_prompts`, `mem_consolidate`, `mem_session_finalize`, `mem_session_start`, `mem_judge_many`, `mem_compare`, `mem_list_projects`, `mem_pin`, `mem_unpin`.
  - Observacao: `MEMORY_TOOL_SCHEMAS` (`index.ts:2213-2370`) e `memory-tool-chrome.js` tambem definem `mem_delete`, `mem_stats` e `mem_timeline`, mas essas 3 nao constam no array `ENGRAM_TOOLS` registrado.
- **Comandos slash:** nenhum via `registerCommand` (possui binario CLI `pi-engram init` em `package/cli.js`).
- **Custo de tokens (`o200k_base`, medido diretamente via `tiktoken`):**
  - `MEMORY_INSTRUCTIONS` injetado em todo turno via `before_agent_start` (`package/index.ts:135-227`): **1.305 tokens** (5.876 chars; suprimivel apenas com `ENGRAM_DEFER_MEMORY=1`)
  - Descricoes geradas das 23 tools (`package/index.ts:2958`): **385 tokens** (14 diretas) + **249 tokens** (9 diferidas) = **634 tokens** no total (o metricador automatico estimou `418` tokens)
  - Schemas TypeBox (`MEMORY_TOOL_SCHEMAS`, `package/index.ts:2213-2370`): ~**2.271 tokens** no codigo-fonte (peso substancial de declaracoes JSON de parametros por turno)
  - **Custo fixo minimo por turno (com 14 tools diretas):** > **1.690 tokens** de texto + schemas JSON de 14 a 23 tools.

## 5. Trechos-Chave Comentados

### Exposicoes diferidas com degradacao segura (`package/index.ts:119-129`, `2945-2953`, `2987-2992`)

```ts
const ENGRAM_DEFERRED_TOOLS = new Set<string>([
  "mem_search_prompts", "mem_consolidate", "mem_session_finalize",
  "mem_session_start", "mem_judge_many", "mem_compare",
  "mem_list_projects", "mem_pin", "mem_unpin",
]);

function sessionCannotReachDeferredTools(options: { selectedTools?: unknown } | undefined): boolean {
  const selected = options?.selectedTools;
  if (!Array.isArray(selected)) return true;
  return !selected.includes("codemode") && !selected.includes("tool_search")
    && selected.some((name) => typeof name === "string" && ENGRAM_TOOL_NAMES.has(name));
}
```

Bom padrao de economia de contexto: ferramentas secundarias ficam como `exposure: "deferred"` quando `codemode` ou `tool_search` estao ativos, e sao re-registradas como diretas caso contrario.

### Maquina de estados de recuperacao pos-compactacao (`package/compaction-recovery.js:25-30`, `78-105`)

```js
export const ArchiveOutcome = Object.freeze({
  Confirmed: "confirmed",
  Failed: "failed",
  Unknown: "unknown",
  Unavailable: "unavailable",
});
```

Distinguir `Unknown` ("nao tente salvar de novo cegamente para nao duplicar; verifique antes") de `Failed` ("salve manualmente") e `Confirmed` ("ja salvo") e um desenho maduro para persistencia idempotente.

## 6. Vetting de Seguranca (presente-de-grego)

- **Relatorio automatizado (`2026-11-29-vetting-grego.json`):** `1` `high` (`instruction-override` em `package/index.ts:1467`), `3` `medium` (`pi-extension-code`, `spawns-process`, `pi-package-manifest`).
- **Verificacao manual do achado `high` (FALSO POSITIVO confirmado):** `package/index.ts:1466-1470` e um comentario defensivo acima de uma trava *fail-closed*, nao uma tentativa de bypass:

```ts
async function initializeEngramServer(): Promise<void> {
  // Defense in depth: a future caller must not bypass policy via an explicit URL
  // or reach the potentially state-writing instance-id command.
  if (!ENGRAM_STARTUP_ALLOWED) throw new Error(ENGRAM_DISABLED_NOTICE);
```

- **Riscos reais verificados manualmente:**
  - **Captura passiva ampla sem scanner de segredos (`package/index.ts:3341-3376`, `private-redaction.js:4-9`):** toda saida de ferramenta > 50 chars (leitura de arquivos, saidas de `bash`, logs) e todo prompt > 10 chars sao enviados ao daemon Go removendo apenas blocos literais `<private>...</private>`. O proprio comentario de `private-redaction.js:5` avisa que isso *nao* e um scanner de segredos. Combinado com `ENGRAM_CLOUD_AUTOSYNC: "1"` injetado em todo spawn do daemon (`package/index.ts:1232,1409`), se o usuario tiver Engram Cloud configurado, segredos em saidas de `bash`/`read` podem chegar ao servidor sem filtragem na extensao Pi.
  - **Ausencia de arquivo `LICENSE` no tarball:** apenas o campo `"license": "MIT"` em `package.json:6`.
  - **Dependencia de binario externo (`engram`) + spawn de processos:** o pacote executa `spawnSync`/`spawn` do binario `ENGRAM_BIN` (`index.ts:941,970,1250,1326,1408`); sem ele, registra 23 tools e injeta 1.305 tokens/turno para retornar erros de indisponibilidade.
  - **Telemetria externa:** nenhuma na extensao Pi; `eval_hits` do scanner estao restritos a `test/index-source.test.mjs`.

## 7. Comparacao Direta vs Nycode

| Dimensao | `gentle-engram` v0.8.0 | `nycode` (SHA `34ac275fc`) | Avaliacao |
|---|---|---|---|
| Arquitetura de armazenamento | Daemon externo em Go (`engram`) + SQLite/FTS5 + HTTP local + cloud opcional | Markdown local puro em `~/.nycode/agent/memory/<project-slug>/MEMORY.md` (ou store do Claude via `autoMemoryStorage: "claude"`), escrita atomica e fila de mutacao (`packages/coding-agent/src/extensions/memory/index.ts:216-268`, `claude-store.ts:1-70`) | **Nycode muito mais simples, auditavel e autossuficiente** (zero daemon externo) |
| Superficie de tools e custo de prompt | 23 tools `mem_*` + `1.305` tokens fixos de protocolo em todo `before_agent_start` (`package/index.ts:88-227`) | 1 tool (`memory`: `save`, `read`, `delete`, `list`) + injecao apenas do indice `MEMORY.md` limitado a 200 linhas / 25 KB (`packages/coding-agent/src/extensions/memory/index.ts:38-47,524-621`) | **Nycode drasticamente mais enxuto em tokens e superficie** |
| Fluxo de atualizacao sem duplicacao | Protocolo explicito *search -> get -> update by `topic_key`* com fatos superados registrados como historico (`index.ts:141-176`) + `expected_project` | `memory` faz `save` por `slugifyName(name)` sobrescrevendo `<name>.md` sem instruir leitura previa nem historico de revisao (`memory/index.ts:236,598`) | **Ponto forte aproveitavel de `gentle-engram`** |
| Captura passiva e seguranca de segredos | Envia toda saida de tool > 50 chars e prompts ao daemon com redacao apenas de `<private>` (`index.ts:3341-3376`, `private-redaction.js:7-9`) | Apenas escrita deliberada pelo agente/usuario; sem captura passiva de saidas brutas de tools | **Nycode mais seguro contra vazamento acidental de segredos** |
| Sobrevivencia a compactacao | `session_compact` arquiva resumo e injeta aviso com 4 estados de confirmacao (`compaction-recovery.js:25-106`) | `core/compaction/compaction.ts` mantem o resumo na propria sessao; `memory` nao arquiva resumos de compactacao automaticamente | **Complementares**: arquivamento opcional nao e necessario se a sessao ja preserva o resumo, mas a maquina de estados de entrega e boa referencia |

## 8. Veredito

- **Acao:** `MELHORAR existente`
- **Classe:** `B`
- **Justificativa:** Nao faz sentido adotar `gentle-engram` nem sua dependencia de daemon externo em Go (nem sua sobrecarga de 23 tools e 1.305+ tokens/turno ou captura passiva sem scanner de segredos). A extensao nativa `packages/coding-agent/src/extensions/memory/index.ts` do Nycode ja entrega memoria persistente limpa, atomica e local com uma unica tool. Duas melhorias *clean-room* inspiradas em `gentle-engram` fortalecem o `memory` existente sem inflar o contexto:
  1. **Disciplina de topico canonico na descricao da tool `memory` (`memory/index.ts:598`):** instruir o modelo a conferir o indice/ler a nota existente (`read`) antes de salvar (`save`) um topico ja coberto, preservando fatos ainda validos e registrando mudancas superadas em vez de duplicar notas sob slugs parecidos.
  2. **Marcacao de redacao explicita `<private>...</private>` (combinada com scanner real de segredos — ver Ficha 20):** sanitizar blocos privados antes de gravar qualquer nota em disco.
