# Fontes, buscas e lacunas

Data: 2026-11-27. Fonte primária de tudo que vira achado: o código e as docs do clone
`~/source/opencode-ref` (tag `v2.4.2`, SHA `fc31a485317970bcf6be7b431a9830aaef875731`, commit "release: v2.4.2",
2026-11-25 23:52 UTC) e o Nycode em `00fed2ae615016b328ebfb48bfaa49814bf1dbc4` (refs revalidadas em
`025eaf3bea0c68732b9eb44df53da46bf8455109` em 2026-11-30, `verificacoes.md`, V3). As páginas web só serviram para
orientar a leitura; cada afirmação usada foi conferida no clone.

## Obtenção do código

```bash
git ls-remote --tags https://github.com/anomalyco/opencode.git   # última tag estável v2.x: v2.4.2
git clone --depth 1 --branch v2.4.2 https://github.com/anomalyco/opencode.git ~/source/opencode-ref
```

Nada do clone foi instalado ou executado (sem `bun install`, sem scripts). Licença: `LICENSE` (MIT) na raiz do clone.

## Vetting da config de agente do clone (`presente-de-grego`)

`python3 ~/.nycode/agent/skills/presente-de-grego/scripts/grego.py ~/source/opencode-ref`:

| Achado do scanner | Decisão |
|---|---|
| HIGH `npm-lifecycle-script` `package.json` (`postinstall`: `bun run --cwd packages/core fix-node-pty`; `prepare`: `husky`) | Irrelevante: nada foi instalado. |
| HIGH `concealment` `packages/plugins/figma/skills/figma-use-motion/SKILL.md:17` ("Bail out fast on that error...") | Falso positivo: instrução legítima de não repetir chamada falha. |
| MEDIUM `non-registry-dependency` `packages/gui-plugins/package.json` (`ghostty-web` do GitHub, commit fixo) | Irrelevante: nada foi instalado. |
| MEDIUM, regra de detecção de código de extensão, `services/site/src/routes/extensions/{lane,ssh,wsl}.ts` | Falso positivo de caminho (rotas do site, não extensões de harness). |

Leitura manual: `.opencode/opencode.jsonc` (sem provider, MCP ou permissão; desliga a tool `github-pr-search`),
`.opencode/tool/github-pr-search.ts` (usa `GITHUB_TOKEN` contra `api.github.com`; só roda dentro do OpenCode),
`.opencode/{agent,command,skills,themes,glossary}` (markdown/JSON), `AGENTS.md` da raiz (regras de dev do OpenCode).
Nenhum arquivo com caracteres de largura zero (`grep -P '[\x{200B}-\x{200F}\x{2060}\x{FEFF}]'` vazio). O clone nunca foi
aberto como projeto em Nycode nem em OpenCode; foi lido como dado a partir do worktree do Nycode.

## Buscas web

| Provedor | Consulta | Uso |
|---|---|---|
| Perplexity (`perplexity_search`, recência 1 mês) | "OpenCode (anomalyco/opencode) 2.x release changelog: what changed in v2.0 through v2.4.2 (agents, subagents, permissions, compaction, snapshots undo redo, /goal command PR #59437, plugins, MCP OAuth, server API, Code Mode, LSP removal)?" | Mapa de versões e páginas de docs |
| Exa (`web_search_exa`, independente) | "OpenCode v2 release notes anomalyco opencode goal command code mode LSP removed" | Conferência cruzada e conteúdo das páginas |

## URLs e status

`verificado` = conteúdo lido (Exa devolveu o texto da página) **e** o mesmo fato está no clone no local indicado.

| URL | Fato usado | Status | Conferência local |
|---|---|---|---|
| <https://opencode.ai/changelog/v2.2.1> | `/goal` com pause/resume/clear, PR #59437 | verificado | `CHANGELOG.md:1064,1083,1104` |
| <https://github.com/anomalyco/opencode/blob/dev/CHANGELOG.md> | notas 2.x (#65788, #62176, #64341) | verificado | `CHANGELOG.md:107,356,599` |
| <https://opencode.ai/docs/migrate-v1/> | V2 aceita `lsp` mas não roda servidores | verificado | `services/site/src/docs/content/migrate-v1.mdx:455` |
| <https://anoma.ly/notes/opencode-2-0/> | 2.0: Code Mode, subagentes e shell em background | verificado (texto via Exa) | `packages/core/src/tool/plugin/subagent.ts:51-57`, `shell.ts:71-74` |
| <https://opencode.ai/docs/compaction/> | `keep.tokens` 15000, background | verificado | `services/site/src/docs/content/compaction.mdx:13,35,87-88,129` |
| <https://opencode.ai/docs/permissions/> | last-match, padrão ask | verificado | `services/site/src/docs/content/permissions.mdx:25`, `services/site/src/docs/content/agents.mdx:267` |
| <https://opencode.ai/docs/snapshots/> | `/undo`, `/redo` | verificado | `services/site/src/docs/content/snapshots.mdx:11-33` |
| <https://opencode.ai/docs/mcp-servers/> | OAuth padrão em remotos | verificado | `services/site/src/docs/content/mcp-servers.mdx:3,23,159` |
| <https://opencode.ai/changelog/v2.4.2> | Esc devolve mensagem; Always allow por site | verificado | `CHANGELOG.md:11,15` |
| <https://leanopstech.com/blog/opencode-v2-lsp/> | opinião: LSP substituído por comando de checagem | secundária, não usada como evidência | o motivo real está nos TODOs do código (`rejeitados.md` R14) |
| <https://www.turboai.dev/blog/opencode-2-versions>, <https://qcode.cc/en/opencode-2-1-breaking-changes>, <https://terminalblog.com/...>, reddit r/opencode | resumos de terceiros | não usadas | — |

## Medições

Instrumento: `tiktoken` `o200k_base` num venv descartável em `/tmp/tokvenv` (fora do repositório). É o tokenizer da
OpenAI; o da Anthropic difere em poucos por cento, então os números servem para comparar os dois lados, não para cobrança
exata. Textos medidos:

- OpenCode: arquivos `.txt` de prompt lidos como estão; prompt base renderizado substituindo `${OPENCODE_TOOL_GUIDANCE}`
  pelas 4 linhas de `packages/core/src/session/system-prompt.ts:9-28` + `anthropic.txt`; payload das tools reconstruído
  verbatim do código (`read.ts:22-44`, `edit.ts:23-34,283`, `write.ts:20-25,57-58`, `shell.ts:45-75`) no mesmo formato
  JSON `{name, description, input_schema}`. Não foi possível executar o OpenCode, então é reconstrução textual.
- nycode: `buildSystemPrompt` e `createAllToolDefinitions` executados pelo próprio código do Nycode (checkout principal,
  arquivos idênticos ao HEAD `00fed2ae`, conferido com `git diff --quiet HEAD -- <arquivos>`).
- Execução (2026-11-30, substitui a reconstrução como fonte dos totais): a primeira requisição real de cada harness,
  capturada num endpoint Anthropic falso; OC em contêiner sem rede, canal `latest`; Nycode `025eaf3be`. Procedimento,
  scripts e saída em `verificacoes.md`, V2. Confirma 413 (prompt base) e 1013 (read + edit + write + shell) da
  reconstrução e corrige o total: OC 6203, Nycode 3115.

## Lacunas

Estado em 2026-11-30 (lista da rodada 1 com o desfecho de cada item):

- Execução: fechada. Requisições reais dos dois harnesses capturadas (`verificacoes.md`, V2 e V4); custos dos achados B
  seguem estimativas até o eval de cada um.
- Esc retira mensagem (achado 03): fechada; o mecanismo está no cliente (TUI e app) sobre o revert do core.
- MCP com URL com query string (#66036): fechada; Nycode não afetado (`verificacoes.md`, V1).
- Leitura parcial: fechada. As cinco camadas de `leitura.md` foram feitas; a camada 5 leu e conferiu por selo 100% dos
  5342 arquivos de produção (`verificacoes.md`, V6).
- Workers de subagente: na rodada 1, 4 `code-mapper` falharam por cota (`Devin quota exceeded ... reset at 06:21 UTC`);
  na rodada 2 a cota semanal acabou de novo; a leitura usou o Devin CLI com o modelo gratuito SWE-2.1 e, depois que a
  política de roteamento mudou para Anthropic, subagentes `claude-haiku-5-5` (`leitura.md`, camada 5).

## Censo mecânico (cobertura de toda a codebase)

- `/tmp/oc-census.py` sobre `git ls-files` de `fc31a485`: `files=8809 read=76.7MB errors=0`.
- Extraídos 113 plugins, 64 tools, 10 namespaces, 12 hooks, 1 mensagem sintética, 122 rotas HTTP e 161 flags.
- Itens não citados antes foram lidos por inteiro (18 arquivos, ~4,5 mil linhas) e triados em `censo.md`: 2 achados
  novos (19, 20), 10 rejeitados novos (R27-R36), 1 correção (achado 18: no Nycode os runs em background seguem para o
  fork).
- A lacuna "lógica sem registro de feature" passou para `leitura.md` (camadas 1-5). As 161 flags `OPENCODE_*` estão
  triadas em `censo-flags.md`.
