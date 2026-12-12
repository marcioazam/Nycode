# Partida: cortes de carga na inicialização (2026-12-11)

Meta: `docs/bench/goal-2026-12-11.md`, critério (c) "partida não pior que Claude Code e Pi", dimensão 5 (velocidade). Base: `origin/main` 85dcb369b, branch `perf/startup-lazy-2026-12-11`. Medição de origem: relatório "boot2" (perfil `--cpu-prof` de `nycode -p`, seções 1.3 e 2), cujas estimativas em ms de perfil valem como participação, não como ganho.

## O que foi cortado

Cada corte mantém o comportamento. Os imports tardios seguem o padrão `.lazy.ts` (módulo irmão de uma linha, como `codemode/execute.lazy.ts`, com o custo medido no comentário) e `import type` estático para os tipos; não há `import()` em linha no código alterado.

| # | Corte | Onde | Prova |
|---|---|---|---|
| 1 | Validadores typebox compilados no primeiro uso (`getModelsConfigValidator`, `getThemeSchemaValidator`, `getKeybindingValueValidator`). O claude-compat passou a usar o validador de `keybindings.ts` (mesmo schema), em vez de compilar o seu | `core/models/model-config.ts`, `modes/interactive/theme/theme-schema.ts`, `core/keybindings/keybindings.ts`, `extensions/claude-compat/keybindings.ts` | `test/core/startup/lazy-validators.test.ts`: mesma instância em duas chamadas, texto de erro de `models.json`, tema e keybinding inválidos igual ao anterior; um caso espia `Compile` (`typebox/compile`): importar os quatro módulos faz 0 compilações, a primeira chamada de cada `get*Validator()` faz exatamente 1 e a segunda 0 (vermelho com os módulos de 85dcb369b: 4 compilações no import) |
| 2 | antigravity-acp sem zod, SDK do ACP, SDK do MCP e unzipper no caminho de partida. `unzipper` (`acp/process/unzipper.lazy.ts`) e a conexão de validação (`acp/process/connection.lazy.ts`, o mesmo carregador de `binding-pool.ts`; `acp/protocol/` e `acp/setup/` já têm 7 arquivos) viram import tardio em `setup.ts`; a classe real `AntigravityAcpConnection` carrega em `ensureAgentReady()` (`binding-pool.ts`), que todo caminho sem fábrica injetada já aguardava antes de abrir conexão; `PiMcpBridge` carrega ao criar a ponte (`mcp/bridge.lazy.ts`). O que é puro (`piToolFingerprint`, `planToolProjection`) foi para `mcp/projection.ts`, e o zod de `decodeSessionState` para `acp/protocol/session-state-decode.ts` (só `connection.ts` o usa) | `extensions/antigravity-acp/**` | `test/antigravity-acp/lazy-load.test.ts`: o registro expõe o mesmo provedor, a ferramenta de permissão e os dois comandos sem carregar nenhum dos 5 módulos pesados; a primeira abertura de conexão carrega o SDK do ACP e o zod; os 563 testes existentes da extensão passam |
| 3 | Cliente LSP no primeiro uso de um servidor (a `LspManager.getClient`, via `lsp/_shared/client.lazy.ts`; `lsp/` já tem 7 arquivos). As definições das ferramentas (`tools.ts`) não mudaram | `extensions/lsp/index.ts` | `test/extensions/lsp/startup/lazy-client.test.ts`: as 5 ferramentas registradas, `vscode-languageserver-protocol` só carrega na primeira chamada; testes existentes da extensão passam |
| 4 | Chaves de comparação das raízes calculadas uma vez por passagem: `createPathWithin(parent)` (e `isPathWithin` passa a usá-la) e `createSourceInfoFinder` para o laço por skill, prompt e tema. O relatório apontava `skills.ts:610`, mas `getSource` roda uma vez por caminho de skill configurado, não por skill: o custo por skill estava em `findSourceInfoForPath` (cada skill × cada fonte recalculava a chave da fonte). `getSource` também usa as chaves pré-calculadas | `fs/paths.ts`, `core/prompts/skills.ts`, `core/resources/resource-loader/source-resolution.ts` e `prompt-and-theme-loading.ts` | `test/fs/path-within.test.ts` (matriz de raízes e filhos em linux e win32 contra a fórmula anterior) e `test/core/resources/resource-loader/source-info-finder.test.ts` (resultado de `createSourceInfoFinder` igual ao de uma cópia literal da `findSourceInfoForPath` de 85dcb369b, mantida no teste, para cada caminho; `findSourceInfoForPath` hoje delega ao finder, então compará-la com ele não provaria nada; quebrar a ordem de `metadataMatchers` no finder deixa o teste vermelho). O módulo não resolve symlinks nem modela maiúsculas além do win32, então não há caso de symlink |
| 5 | Caminho rápido para frontmatter plano (`parsePlainFrontmatter`): linhas `chave: valor` com valor de uma linha em texto plano, `true`/`false` e `null`/vazio nas grafias do YAML 1.2; qualquer outra coisa cai no `yaml`. Só o espaço ASCII é aparado (linha em branco e fim de valor): NBSP, U+2003, U+3000 e afins são conteúdo para o YAML e levam ao `yaml`, assim como chave com mais de 1024 caracteres (o `yaml` rejeita) | `text/frontmatter.ts` | `test/text/frontmatter-fast-path.test.ts` (ver abaixo) |

### Equivalência do corte 5

O teste roda `parsePlainFrontmatter` e `yaml.parse` em todo cabeçalho de `.md` do repositório e, com `FRONTMATTER_CORPUS` (`HOME` do vitest é descartável), das skills e agentes de `~/.nycode/agent` e de `~/.local/share/nycode/2.1.0/resources`, e exige `toStrictEqual`. Resultado: 745 arquivos com cabeçalho, 240 (32%) no caminho rápido, 0 divergências. Os 505 restantes caem no `yaml` por aspas, números, dois-pontos seguidos de espaço no valor ou valor vazio seguido de bloco indentado. Os casos de fronteira (valor com `:`, aspas, lista, valor vazio, `true`/`false`/números, `yes`/`off`, chave `__proto__`, chave duplicada, tabulação, caractere de controle, espaços Unicode no fim do valor ou em linha só de espaço Unicode, chave de 1024 e de 1025 caracteres) têm teste próprio.

O `import` estático de `yaml` ficou: `parseFrontmatter` é síncrono e a maioria dos arquivos ainda precisa do parser, então o ganho é o tempo de parse, não o de carga do módulo.

## Medição

Carga e janela: máquina compartilhada (benchmark pago e trabalho do dono), `nice -n 5`, um processo por vez. Antes: bundle de main (`nycode-bench-goal11/packages/coding-agent/dist/bundle/cli.js`); depois: bundle deste branch, copiado para `/tmp/goal11/startup/after2/`. Carga: `/tmp/goal11/startup/ab.py` (os scripts `boot-probe.sh` e `stub.py` de `/tmp/goal11` foram apagados durante o trabalho; o `ab.py` refaz a mesma medida com um stub próprio): casa com `~/.cache/bench/bench-nycode-cb98c86e5432` (settings e mcp.json do estágio do bench), `node <bundle> --model anthropic/claude-sonnet-5-5 -p --mode json "say ok"`, execuções alternadas (a ordem inverte a cada rodada), uma execução de aquecimento por bundle, descartada.

Métricas: `boot` (evento `session` até a primeira mensagem do assistente, a medida do bench), `início→session` (início do processo até a linha `session` na saída) e `início→saída`.

Séries 4 e 5 (carga 23-31, n=20 pares cada, 40 pares no total), segundos:

| métrica | antes mediana (mín-máx) | depois mediana (mín-máx) | diferença pareada: mediana, média ± erro padrão | depois mais rápido |
|---|---|---|---|---|
| `boot` | 0,179 (0,144-0,245) | 0,181 (0,145-0,380) | +0,001, +0,004 ± 0,006 | 18/40 |
| início→session | 0,380 (0,320-0,589) | 0,357 (0,293-0,718) | −0,028, −0,026 ± 0,013 | 31/40 |
| início→saída | 0,657 (0,567-0,916) | 0,623 (0,518-1,103) | −0,050, −0,044 ± 0,014 | 31/40 |

Séries 1 a 3 (bundle anterior à última reestruturação do corte 2, carga 34-40, 48 pares): `boot` +0,007 (22/48 mais rápidos), início→session −0,079 (35/48), início→saída −0,083 (38/48). Mesma direção, ruído maior.

Leitura:

- O ganho está na partida (processo até o evento `session`, e processo até a saída): cerca de 28 ms (7%) e 50 ms (8%) com carga baixa, mais com carga alta. Dentro do ruído, o `boot` do bench não mudou: o que saiu do carregamento de módulos é compensado em parte pelo que passou a rodar quando é usado (por exemplo, o `models.json` do estágio é lido nessa janela e compila o validador ali).
- Isso não fecha a distância até o Pi (`boot` do Pi ~0,05 s sem carga contra ~0,18 s aqui): o grosso do `boot` são as 28+ extensões embutidas e a descoberta de recursos.
- Gráfico de módulos: o chunk de entrada da extensão antigravity-acp passou de incluir zod, SDKs e unzipper para nenhum deles; o bundle tem 103 chunks (antes 86), os novos são os imports tardios.

## O que ficou de fora

- Re-export de `Marked` em `packages/tui` (API pública).
- Não registrar extensões inativas em headless (muda o comportamento observável; decisão do dono).
- Cache de `structuredClone` das settings (chamadores podem alterar o objeto devolvido).
- Dispatcher do undici (configurado em toda execução, `main.ts:142`).
- Import tardio de `yaml` (o parse é síncrono).

## Limites e riscos

- `ensureAgentReady()` é um contrato implícito: quem abrir conexão sem fábrica injetada precisa aguardá-lo antes; `createConnection` falha com mensagem explícita se não o fez. Todos os cinco caminhos de produção já aguardavam `ensureAntigravityAcpReady` no mesmo ponto.
- A extração do arquivo `unzipper` (`extractRuntimeArchive`) segue sem teste que a execute (exige um manifesto assinado); o teste só garante que `Open.file` existe no módulo importado tardiamente.
- O build deste worktree usa `node_modules` e `dist/` dos pacotes irmãos do worktree `nycode-bench-goal11` (mesma base 85dcb369b); o `tsc` do build do coding-agent acusou `TS2883` em `bug-report.ts` (arquivo não alterado aqui) na primeira execução, atribuído a esses links (não comparado com main), e emite mesmo assim.
