# Leitura integral: packages-plugins

OpenCode `fc31a485`. 10/10 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (4)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/plugins/figma/index.ts:17-36` | \[X\] skills carregadas do disco com autoinvoke = disable-model-invocation !== true; o conteúdo do SKILL.md entra na skill sem limite de tamanho. | C (R31): plugins de terceiros (skills Figma) |
| `packages/plugins/figma/index.ts:8-38` | \[X\] Plugin Figma registra MCP remoto e skills de SKILL.md; autoinvoke = false quando disable-model-invocation é true, sem sobrescrever entradas existentes. | C (R31): plugins de terceiros (skills Figma) |
| `packages/plugins/figma/skills/figma-generate-library/scripts/cleanupOrphans.js:1-60` | \[S\] remove só IDs do ledger de estado; recusa lista vazia, DOCUMENT e a única página; IDs ausentes viram skippedIds. | C (R31): plugins de terceiros (skills Figma) |
| `packages/plugins/figma/skills/figma-generate-library/scripts/validateCreation.js:1-83` | \[S\] checagem pós-criação por nodeId (tipo, nome, número de filhos) que devolve passed/failed para detectar falha parcial. | C (R31): plugins de terceiros (skills Figma) |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/plugins/figma/index.ts` | 39 | `})` | Plugin Figma: MCP remoto e skills locais do Figma | X | S |
| `packages/plugins/figma/script/sync-skills.ts` | 61 | `}` | Script de sincronização das skills oficiais do Figma | U | N |
| `packages/plugins/figma/skills/figma-generate-library/scripts/bindVariablesToComponent.js` | 119 | `}` | Vincula variáveis de design a propriedades visuais de componente | U | N |
| `packages/plugins/figma/skills/figma-generate-library/scripts/cleanupOrphans.js` | 93 | `}` | Remove entidades pelos IDs do ledger de estado | U,S | S |
| `packages/plugins/figma/skills/figma-generate-library/scripts/createComponentWithVariants.js` | 141 | `}` | Cria component set com produto cartesiano de variantes | U | N |
| `packages/plugins/figma/skills/figma-generate-library/scripts/createDocumentationPage.js` | 131 | `}` | Cria página de documentação com seções | U | N |
| `packages/plugins/figma/skills/figma-generate-library/scripts/createSemanticTokens.js` | 101 | `}` | Cria variáveis semânticas por modo com alias e cores | U | N |
| `packages/plugins/figma/skills/figma-generate-library/scripts/createVariableCollection.js` | 39 | `}` | Cria coleção de variáveis com modos nomeados | U | N |
| `packages/plugins/figma/skills/figma-generate-library/scripts/inspectFileStructure.js` | 120 | `}` | Inventário somente leitura da estrutura do arquivo Figma | U | N |
| `packages/plugins/figma/skills/figma-generate-library/scripts/validateCreation.js` | 83 | `}` | Valida nós criados por ID, tipo, nome e filhos | U,S | S |
