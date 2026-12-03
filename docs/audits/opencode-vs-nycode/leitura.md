# Cobertura de leitura do OpenCode

Fecha a lacuna "lógica sem registro de feature não lida" (`README.md`, "O que foi lido e o que não foi"). A pergunta da
auditoria é se algum mecanismo do OC mudaria o que, quando ou quanto vai ao modelo (ou a assertividade e a segurança do
agente) de um jeito que o Nycode deveria copiar. A cobertura tem cinco camadas, todas feitas em 2026-11-30; a quinta é a
leitura linha a linha de 100% dos arquivos de produção, conferida por selo (`leitura/`, uma tabela por pacote).

## Universo

8860 arquivos do clone `fc31a485`: os 8809 de código do `inventario.md` mais 51 prompts (`.txt`/`.md` sob `src/`).
Gerado por `verificacoes.md`, V5.

| Parte | Arquivos | Regra |
|---|---:|---|
| Produção (lida nas camadas abaixo) | 5342 (973.155 linhas, 37,5 MB) | o resto |
| Teste | 2613 | `test/`, `tests/`, `e2e/`, `perf/`, `bench/`, `stories/`, `*.test.*`, `*.spec.*`, `*.fixture.*`, `tests.rs`, fixtures |
| Tradução | 834 | `i18n/`, `locale(s)/`, `lang/` |
| Gerado | 58 | `*.gen.*`, `generated/`, `gen/` fora de `script/`, `.d.ts`, cabeçalho "@generated"/"DO NOT EDIT" fora de `script/` |
| Vendor | 12 | `vendor/`, `public/`, `*.min.js` |
| Dados | 1 | `packages/core/src/models-dev/snapshot.txt` (catálogo models.dev, 9,8 MB) |

Teste, tradução, gerado e vendor não carregam mecanismo de produção: o código que os gera ou consome está na parte de
produção.

## Camada 1: censo mecânico de 100% da produção

Cada um dos 5342 arquivos lido por inteiro por script: SHA-256, número de linhas, última linha não vazia e acertos por
categoria (prompt, tools, loop, cache, modelo, extensões, segurança). Manifesto `caminho<TAB>linhas<TAB>sha256` ordenado
com SHA-256 `e9ba3f58e42b9855bf72a51224b74657be78ca4f1d57c542d0daa71e42dfac64` (V5). Prova que o universo está fechado e
fixo; não é leitura de sentido.

## Camada 2: fronteira entre clientes e modelo

Só o lado servidor fala com provedores. Grafo de dependências por pacote (imports `@opencode/*` dos 5342 arquivos, V5):

- Servidor: `core` → `ai`, `codemode`, `plugin`, `plugin-browser`, `pty`, `schema`, `util`; `server` → `core`, `protocol`.
- Clientes (`app`, `desktop`, `gui-plugins`, `session-ui`, `ui`, `tui`, `cli`, `client`, `cli-rs`, `services/site`,
  `data`, `stories`, `nav-menus`, `theme`, `latex`, `merman`, `sdks/vscode`): nenhum importa `@opencode/ai`; de
  `@opencode/core` só `tui` importa um utilitário (`@opencode/core/util/slug`).
- Endereços de provedor em clientes: 4 arquivos, nenhum no caminho do agente: `packages/app/src/session/story-model.tsx:36`
  (dado de storybook), `packages/cli-rs/crates/cli/src/commands/debug.rs:276,299` (exemplo de config impresso pelo
  `debug`), `packages/cli-rs/parity/sim/run.ts:444` (simulador de paridade, ferramenta de teste), `services/site/src/routes/api/voice/answer.ts:52` (voz do site, produto web).

Um cliente só influencia o modelo pelo que manda em `session.prompt` (`packages/protocol/src/groups/session.ts:382-400`):
texto, arquivos por URL (`file:` com intervalo de linhas, `data:`, `media:`), agentes, skills, `metadata` ("The model
doesn't see it") e `delivery`. Caminhos de envio conferidos: TUI `packages/tui/src/component/prompt/index.tsx:1404`
(texto colado volta inteiro: `expandPastedTextPlaceholders`, `:38`), app `packages/app/src/composer/submit.ts:1007`,
`packages/cli/src/run/noninteractive.ts:217`, ACP `packages/cli/src/acp/turn.ts:286,441`. Imagens e arquivos são lidos e
normalizados no servidor (R37). Conclusão: UI, renderização, desktop, site e o CLI em Rust não têm como mudar tokens ou
o loop; o que muda está do lado servidor.

## Camada 3: varredura semântica do lado servidor (lida pelo modelo)

Lidas por inteiro, uma a uma, na sessão principal:

- as 769 linhas de comentário com termos de custo e contexto (token, cache, prompt, truncamento, redimensionar,
  orçamento, prefixo, "the model") em 267 arquivos de `core`, `ai`, `codemode`, `plugin`, `plugin-browser`, `plugins`,
  `schema`, `util`, `server` e `protocol` (o OC documenta o porquê de cada mecanismo em comentário);
- as 406 constantes nomeadas com número dos mesmos pacotes (limites, tetos, orçamentos, prazos);
- o esqueleto (declarações, comentários, constantes e textos longos, com número de linha; `oc-skeleton.py`, V5) de
  todos os arquivos de `packages/core/src/session`, `packages/core/src/tool` e `packages/core/src/plugin` (fora os
  plugins de provedor em `plugin/provider/`, já triados em R35), onde moram o loop, o histórico enviado, a
  compactação, as tools, o formato dos resultados e os plugins internos;
- o código em volta de cada item novo.

Resultado: 2 achados novos (21 e 22), 5 rejeitados novos (R37-R41), 1 complemento em R16 (recarga das instruções aninhadas após compactação), 2 complementos (achado 09: instrução nas tool
calls cortadas; achado 17: política de edição por modelo) e 2 correções (achado 14 e `censo.md`: busca de
sessões, memória do home, skills por MCP, máquinas, Code Mode completo e listas de compactação são flags experimentais,
desligados em release).

## Camada 4: execução

`verificacoes.md`, V2 e V4: a requisição inteira de cada harness e o comportamento em vários turnos (tool calls reais,
saídas grandes, erro de edição, parada por `max_tokens`), capturados num endpoint falso. Pega qualquer transformação do
caminho percorrido, esteja o código onde estiver: confirmou 09, 11 e R08 e não mostrou outro mecanismo nesses cenários.

## Camada 5: leitura linha a linha

Os 5342 arquivos de produção (973.155 linhas) foram lidos do início ao fim, em lanes de até 200 KB (depois 150 KB e
120 KB nas repescagens), por workers que só tinham a ferramenta de leitura e a escrita do próprio arquivo de saída. Por
arquivo, o worker gravou o número de linhas, um selo (os primeiros 40 caracteres da última linha não vazia), o papel, as
categorias e se há candidato; os candidatos vão numa seção à parte. `oc-coverage.py` (`verificacoes.md`, V6) confere
cada linha contra o arquivo real: número de linhas (±1) e selo de uma das duas últimas linhas não vazias, que só se
conhecem lendo o fim. Uma linha que não bate não conta; o arquivo volta para uma lane nova até bater.

| Leitor | Arquivos | Como |
|---|---:|---|
| Devin CLI, SWE-2.1 Flash (gratuito na conta), 2 por vez | 3200 | os subagentes do Nycode com Devin estavam sem cota semanal ("Your weekly usage quota has been exhausted"); o Devin CLI da mesma máquina, com configuração mínima (`--config`: leitura do clone, escrita só em `out/`), rodou o modelo gratuito |
| subagentes `claude-haiku-5-5` do Nycode, até 4 por vez | 2131 | a política de roteamento passou a Anthropic durante a rodada |
| sessão principal | 11 | arquivos cujo selo falhou duas vezes, lidos por inteiro com `read` |
| **Total** | **5342 / 5342** | 973.155 / 973.155 linhas; 0 arquivos sem linha conferida |

Pilotos descartados: SWE-2.1 Low errou selos (inventou a última linha) e foi trocado. Das 5528 linhas gravadas pelos workers em
283 arquivos de saída, 186 não bateram (mais comum: gravar `}` quando o arquivo termina em `})`, ou o fechamento de um
bloco anterior); todas voltaram para repescagem.

Resultado: 1970 candidatos registrados pelos workers, cada um com veredito em `leitura/<pacote>.md` (regra por caminho
em `verificacoes.md`, V6). Clientes (app, desktop, plugins de GUI, TUI, CLI em Rust, site, dados) ficam em C pela camada 2.
Do lado servidor, cada candidato de `packages/core` e `packages/ai` foi lido pela sessão principal e conferido no
Nycode quando havia dúvida. Saíram daqui:

- achado 23 (mudança de arquivo de instruções enviada como diff, `packages/core/src/instruction-discovery.ts:138-165`);
- R42 (compactação nativa do provedor, opt-in);
- paridade conferida no Nycode para: continuação incremental com `previous_response_id`
  (`packages/ai/src/api/openai-codex-responses.ts:2237,2292`), `additional_tools`
  (`packages/ai/src/api/openai-responses-shared.ts:161-284`), `configuration_update` de effort
  (`packages/ai/src/api/openai-codex-responses.ts:73-74,677-690`), prompt de sistema como item `developer`
  (`packages/ai/src/api/openai-codex-responses.ts:730`), sessão MCP expirada
  (`packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:86-92`) e resultado do Code Mode em JSON compacto (nenhum
  `JSON.stringify(..., null, 2)` no caminho do modelo no Nycode).

Os achados 21 e 22 e os rejeitados R37-R41 vieram da camada 3 e foram confirmados aqui.
