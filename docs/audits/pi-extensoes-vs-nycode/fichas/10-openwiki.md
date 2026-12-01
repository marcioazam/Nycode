# Ficha 10 — openwiki (0.9.0)

## 1. Metadados e Rastreabilidade

- **Slug / Rank / Score:** `10-openwiki` | Rank `#10` (top30) | Score `68.13` (`D=0.8396`, `G=1.0`, `S=0.803`, `A=0.8188`, `P=0.1577`, `M=0.2139`)
- **Pacote npm:** `openwiki@0.9.0` (`<https://registry.npmjs.org/openwiki/-/openwiki-0.9.0.tgz>`)
- **Repositorio:** `langchain-ai/openwiki` (`<https://github.com/langchain-ai/openwiki>`) | `git_head`: `c6cac5edfcd9193e3525f469d24bd4ac33d74c85` | Release: `v0.9.0`
- **Tarball local:** `~/source/pi-ext-ref/10-openwiki/pkg` | `tarball_sha256`: `8591d4ecd43310d0a11034c6245cf41173bae62e56fc788b94073700d70f3d32`
- **Licenca:** `MIT` (`package/package.json:5`, `package/LICENSE:1-21`, Copyright (c) 2026)
- **Sinais de adocao (2026-11-29):** `328.797` downloads/mes | `18.168` stars | `1.334` forks | `175` commits em 90d | Pi Gallery `#8` | `1` mencao independente
- **Dependencias npm (`package/package.json:46-74`):** **27 dependencias diretas** (`@anthropic-ai/vertex-sdk`, `@aws-sdk/client-bedrock-runtime`, `@azure/identity`, `@langchain/{anthropic,aws,core,google,langgraph-checkpoint-sqlite,openai,openrouter,protocol,tavily}`, `@modelcontextprotocol/sdk`, `ci-info`, `cron-parser`, `cronstrue`, `deepagents`, `google-auth-library`, `ink`, `jsonc-parser`, `langchain`, `langsmith`, `marked`, `posthog-node`, `react`, `yaml`, `zod`) | `engines.node >= 22.22.0`
- **Lifecycle scripts:** nenhum
- **Manifesto Pi (`package/package.json:38-45`):** `extensions: ["./dist/integrations/pi/openwiki.js"]`, `skills: ["./integrations/openwiki"]`

## 2. Inventario e Cobertura de Leitura

O tarball contem **362 arquivos regulares** (`52.084` linhas totais incluindo `.js`, `.d.ts` e `.md`; `186` arquivos fonte primarios / `40.771` linhas no metricador, zero bundles minificados).

- **Lidos 100% integralmente:**
  - `package/package.json` (130 linhas)
  - `package/LICENSE` (21 linhas)
  - `package/README.md` (754 linhas; secoes 1-300 lidas integralmente)
  - `package/dist/integrations/pi/openwiki.js` (208 linhas — 100% da extensao Pi)
  - `package/integrations/openwiki/SKILL.md` (212 linhas — 100% da habilidade Pi)
  - 100% do nucleo de integracao invocado pelo Pi:
    - `package/dist/integrations/core/retrieval-tools.js` (182 linhas)
    - `package/dist/integrations/core/protocol.js` (92 linhas)
    - `package/dist/integrations/core/session-manager.js` (262 linhas)
    - `package/dist/integrations/core/begin-view.js` (39 linhas)
    - `package/dist/integrations/core/repository-root.js` (101 linhas)
    - `package/dist/integrations/mcp/server.js` (113 linhas)
    - `package/dist/integrations/mcp/stdio.js` (13 linhas)
  - 100% do modulo de telemetria PostHog para vetting:
    - `package/dist/telemetry/config.js` (29 linhas)
    - `package/dist/telemetry/client.js` (82 linhas)
    - `package/dist/telemetry/gates.js` (77 linhas)
  - Amostra do motor de busca local: `package/dist/retrieval/wiki.js` (linhas 1-150 de 730)
- **Declaracao honesta de arquivos nao lidos linha-a-linha:**
  - Os modulos da CLI standalone DeepAgents/LangChain (`dist/agent/*`, `dist/cli/*`, `dist/connectors/*` para Slack/Notion/X/Google/LangSmith, `dist/visualize/*`, `dist/scheduling/*`, `dist/auth/*`) e os arquivos de declaracao `.d.ts` nao sao executados pela ponte Pi em modo consulta/geracao guiada pelo host (exceto `dist/generation/*`, `dist/claims/*`, `dist/linking/*` e `dist/okf/*`, acionados pelo subprocesso `cli.js mcp --host pi`). Esses subsistemas foram inventariados por estrutura e escaneados por telemetria e chamadas de rede.

## 3. Funcao e Arquitetura

`openwiki` (da LangChain) gera e mantem wikis Markdown versionadas dentro de repositorios (`openwiki/*.md` no formato OKF v0.2), alem de um modo "personal brain" (`~/.openwiki/wiki`) e um visualizador de grafo local.

No Pi, a extensao (`package/dist/integrations/pi/openwiki.js:177-208`) adota uma arquitetura de **ponte MCP stdio sob demanda**:

1. **Registro de 10 tools sequenciais sem hooks de prompt:** no carregamento, `openwiki(pi)` registra 4 tools de consulta somente-leitura (`openwiki_list_workspaces`, `openwiki_list_wikis`, `openwiki_search`, `openwiki_read`) e 6 tools de ciclo de vida de geracao (`openwiki_begin`, `openwiki_submit_plan`, `openwiki_next_page`, `openwiki_inspect_page_claims`, `openwiki_submit_page`, `openwiki_finish`), todas com `executionMode: "sequential"` (`package/dist/integrations/pi/openwiki.js:9-59`). O unico hook Pi registrado e `session_shutdown` (`package/dist/integrations/pi/openwiki.js:207`).
2. **Spawn tardio do servidor MCP:** o subprocesso `node dist/cli/cli.js mcp --host pi` so e iniciado na primeira chamada de tool (`bridge()` em `package/dist/integrations/pi/openwiki.js:105-146`), propagando `ELECTRON_RUN_AS_NODE` ou `BUN_BE_BUN` quando necessario (`package/dist/integrations/pi/openwiki.js:92-104`).
3. **Claims ancoradas em codigo + reconciliacao esparsa (`package/integrations/openwiki/SKILL.md:158-196`, `package/dist/integrations/core/protocol.js:65-83`):** cada pagina factual exige ao menos um *Claim* falsificavel citando spans `repo://<caminho>#Linicio-Lfim`. Em atualizacoes (`openwiki_begin({ mode: "update" })`), o OpenWiki cruza o diff do Git com as evidencias armazenadas em `openwiki/.claims` e devolve apenas paginas afetadas e Claims `stale`/`unresolved`. O agente host pesquisa o codigo com suas proprias tools, edita a pagina atribuida e envia apenas decisoes esparsas (`confirmedClaimIds`, `claims`, `retractedClaimIds`).
4. **Busca compacta + leitura exata por ancora (`package/dist/retrieval/wiki.js:97-150`, `package/dist/integrations/core/retrieval-tools.js:14-75`):** `openwiki_search` indexa secoes Markdown em memoria (sem chamada de modelo), aceita `paths` relativos para dar boost a secoes ligadas a arquivos em edicao e retorna refs compactas `pagina.md#ancora-secao` (incluindo busca federada entre repositorios ligados em workspaces via `openwiki link`). `openwiki_read` le apenas as secoes pedidas, com `includeProvenance` opcional.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Hooks Pi registrados (`package/dist/integrations/pi/openwiki.js:207`):**
  - `session_shutdown`: encerra o transporte MCP stdio (`closeBridge`).
  - Zero hooks em `before_agent_start`, `tool_call`, `tool_result` ou compactacao.
- **Tools registradas (`package/dist/integrations/pi/openwiki.js:9-59`):** 10 tools (`executionMode: "sequential"`):
  - Consulta (4): `openwiki_list_workspaces` (38 tok), `openwiki_list_wikis` (28 tok), `openwiki_search` (136 tok), `openwiki_read` (80 tok)
  - Ciclo de vida de geracao/manutencao (6): `openwiki_begin` (9 tok), `openwiki_submit_plan` (11 tok), `openwiki_next_page` (9 tok), `openwiki_inspect_page_claims` (11 tok), `openwiki_submit_page` (11 tok), `openwiki_finish` (7 tok)
- **Comandos slash:** nenhum via `registerCommand`; expoe 1 habilidade sob demanda em `package/integrations/openwiki/SKILL.md`.
- **Custo de tokens (`o200k_base`, medido diretamente via `tiktoken`):**
  - Injecao no system prompt por turno: **0 tokens**
  - Descricoes das 10 tools no Pi: **340 tokens** (note que o servidor MCP em `dist/integrations/core/session-manager.js:158-192` tem descricoes bem mais longas que o metricador automatico estimou em `1.618` tokens, mas `dist/integrations/pi/openwiki.js:17-58` sobrescreve as 6 tools de ciclo de vida com descricoes curtas de 1 linha; ainda assim, os schemas JSON de 10 tools permanecem carregados em toda sessao)
  - Habilidade sob demanda `package/integrations/openwiki/SKILL.md` (212 linhas): **2.401 tokens** (11.309 chars; o metricador automatico contabilizou `3.916` tokens por incluir tambem arquivos em `skills/` fora do manifesto Pi)

## 5. Trechos-Chave Comentados

### Ponte MCP lazy com suporte a Electron/Bun (`package/dist/integrations/pi/openwiki.js:92-116`)

```js
function bridgeEnvironment() {
    const inheritedElectron = process.env.ELECTRON_RUN_AS_NODE;
    if (inheritedElectron)
        return { ELECTRON_RUN_AS_NODE: inheritedElectron };
    if (process.versions.electron)
        return { ELECTRON_RUN_AS_NODE: "1" };
    const inheritedBun = process.env.BUN_BE_BUN;
    if (inheritedBun)
        return { BUN_BE_BUN: inheritedBun };
    if (process.versions.bun)
        return { BUN_BE_BUN: "1" };
    return undefined;
}
```

Cuidado tecnico exemplar ao usar `process.execPath` em ambientes empacotados (como binarios standalone Bun ou Electron), onde o allowlist de ambiente do SDK MCP derrubaria `BUN_BE_BUN`/`ELECTRON_RUN_AS_NODE` e faria o subprocesso relancar o binario host em vez do servidor stdio.

### Guarda de raiz segura de repositorio (`package/dist/integrations/core/repository-root.js:95-101`)

```js
async function assertSafeRepositoryRoot(repositoryRoot) {
    const filesystemRoot = path.parse(repositoryRoot).root;
    const homeDirectory = await realpath(os.homedir()).catch(() => path.resolve(os.homedir()));
    if (repositoryRoot === filesystemRoot || repositoryRoot === homeDirectory) {
        throw new HostIntegrationError("invalid_input", "OpenWiki refuses to use the filesystem root or home directory as a repository root.");
    }
}
```

Recusa explicita de `/` e `$HOME` como raiz de repositorio evita que um agente lancado na pasta pessoal indexe ou gere artefatos sobre todo o diretorio do usuario.

## 6. Vetting de Seguranca (presente-de-grego)

- **Relatorio automatizado (`2026-11-29-vetting-grego.json`):** `0` `high`, `2` `medium` (`pi-package-manifest`, `pi-extension-code`).
- **Analise manual de superficie de ataque e achados relevantes:**
  - **Telemetria PostHog opt-out ativa por padrao na CLI (`package/dist/telemetry/config.js:6-7`, `client.js:15-54`, `gates.js:9,23-35`):** o pacote instala `posthog-node` e envia o evento `openwiki_run` para `https://us.i.posthog.com` com chave publica embutida (`phc_Cki9DqcLbYkGudQaiaTSAfQZxXvjL6EyoaQjEJGJrwPF`) e identificador persistente por maquina em `~/.openwiki/install-id`, **inclusive em ambientes de CI** (usando sentinela `ci-<provider>`), a menos que o usuario defina `OPENWIKI_TELEMETRY_DISABLED=1` ou `DO_NOT_TRACK=1`. A ponte Pi (`dist/integrations/mcp/stdio.js:8-12`) nao chama `withRunTelemetry`, mas qualquer uso direto da CLI `openwiki` dispara o envio.
  - **Dependencias massivas (27 pacotes diretos):** instalar `openwiki` como pacote Pi puxa toda a arvore LangChain, DeepAgents, LangSmith, AWS Bedrock, Azure Identity, Google Vertex/Auth, Tavily, React, Ink e PostHog — superficie de *supply chain* completamente desproporcional para quem quer apenas memoria/wiki local no Pi.
  - **Visualizador depende de CDN publica (`package/README.md:203-204`):** `openwiki visualize` carrega bibliotecas de grafo/Markdown/Mermaid de CDNs externas (`cdn.jsdelivr.net`, `fonts.googleapis.com`).
  - **Sem `eval`/`new Function` nem lifecycle scripts.**

## 7. Comparacao Direta vs nycode

| Dimensao | `openwiki` v0.9.0 | `nycode` (SHA `34ac275fc`) | Avaliacao |
|---|---|---|---|
| Proposito principal | Gerar e consultar wiki de documentacao do repositorio (`openwiki/*.md`) com Claims verificaveis e links entre repositorios | Memoria persistente por projeto orientada a preferencias, decisoes, feedback e referencias (`~/.nycode/agent/memory/<slug>/MEMORY.md` em `packages/coding-agent/src/extensions/memory/index.ts:1-9`) + carregamento de `CLAUDE.md`/`AGENTS.md` com `@import` seguro (`extensions/context-imports/index.ts:1-48`) | **Dominios distintos e complementares**: `openwiki` e documentacao versionada do codigo, nao memoria pessoal/de sessao |
| Rastreamento de obsolescencia (drift) | Claims ancoradas em `repo://<path>#L1-L2` verificadas contra diff Git com reconciliacao esparsa (`confirmedClaimIds`/`retractedClaimIds`) | `memory/index.ts:109-120` carimba apenas `modified: <iso>` no frontmatter; nao ha verificacao automatica de obsolescencia de fatos contra mudancas no codigo | **Ideia util do `openwiki`** para memoria tecnica de projeto e documentacao viva |
| Busca e recuperacao graduada | `openwiki_search` retorna refs `pagina#ancora` com boost por `paths`; `openwiki_read` le secoes exatas + proveniencia (`dist/integrations/core/retrieval-tools.js:14-150`) | `memory` tem `list`/`read` de arquivo inteiro (limitado por `capForContext` em `memory/index.ts:271-275`), sem busca por query nem leitura por secao | **Padrao de recuperacao em 2 passos (`search -> read section`) superior para bases grandes** |
| Pegada de dependencias e privacidade | 27 deps diretas (LangChain/cloud SDKs/PostHog), telemetria opt-out na CLI, subprocesso MCP com 10 tools sempre registradas | Zero telemetria externa por padrao (`packages/telemetry/src/` e abstracao local/opcional), extensao `memory` usa apenas `node:fs`/`node:crypto` + `typebox` e 1 tool (`memory`) | **nycode muito mais enxuto, privado e focado** |

## 8. Veredito

- **Acao:** `ADOTAR ideia (clean-room)`
- **Classe:** `B`
- **Justificativa:** O pacote `openwiki` nao deve ser adotado nem ter codigo aproveitado no nycode: e uma CLI pesada de documentacao sobre LangChain/DeepAgents com 27 dependencias diretas, telemetria PostHog opt-out e 10 tools registradas permanentemente no Pi. Como ferramenta standalone opcional do usuario via MCP, atende um nicho proprio (geracao de wiki de codebase), nao o nucleo do harness. Ainda assim, duas ideias de design merecem adocao *clean-room* em prioridade B:
  1. **Claims ancoradas em spans de codigo (`repo://<path>#Linicio-Lfim`) com reconciliacao esparsa:** util se o nycode evoluir memoria de projeto ou verificacao de `docs/`/`MEMORY.md` contra mudancas no Git (detectando fatos potencialmente obsoletos sem reescrever arquivos inteiros).
  2. **Recuperacao em duas fases (`search` -> `read(page, sections)`) com boost por `paths`:** padrao limpo para consultar bases grandes de documentacao ou notas de projeto sem despejar arquivos inteiros na janela.
