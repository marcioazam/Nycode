# Setup do binário sob demanda (2026-12-11)

Critério (c) de `docs/bench/goal-2026-12-11.md`: memória não pior que a do Claude Code e a do Pi.

## Problema

`packages/coding-agent/src/bun/runtime-setup.ts` roda só no binário Bun. Até aqui ele importava
`@nycode/ai/bun-oauth` (os 9 fluxos de login OAuth), `@nycode/ai/bedrock-provider` (o provedor Bedrock com o AWS SDK)
e `@nycode/ai/compat`. Todo processo do binário avaliava esses módulos na partida: o supervisor da TUI, o `--version`,
o `-p` e cada subagente. O pacote npm não passa por esse arquivo e já carrega os mesmos módulos no primeiro uso.

## Mudança

O setup chama `registerLazyOAuthFlows()` (`@nycode/ai/lazy-oauth`) e `registerLazyBedrockProvider()`
(`@nycode/ai/lazy-bedrock-provider`), que já existiam para o pacote npm. São `import()` literais. No
`bun build --compile` o código continua embutido no binário e só é avaliado no primeiro uso; no binário aparece como
`Promise.resolve().then(() => (init_anthropic(), exports_anthropic))`.

No conjunto de módulos do binário, conferido pelos comentários de caminho que o Bun guarda, só os dois registradores
trocam. Os módulos do AWS SDK ganham o invólucro de inicialização sob demanda, o que soma 57 KB ao binário.

## Medidas

Os binários foram compilados com o comando do `build:binary` (Bun 1.4.5) numa árvore `npm ci` de `85dcb369b`, com e
sem a mudança. Home H1 e stub Anthropic do leveza (`docs/perf/leveza-sota-2026-12-10.md`), com o Pi 1.8.0 nas mesmas
rodadas intercaladas.

| Medida | Antes | Depois | Pi 1.8.0 |
|---|---|---|---|
| TUI ociosa por 20 s: RssAnon somado dos processos (mediana, n=3) | 95,2 MiB (94,7–95,3) | 88,9 MiB (88,5–89,2) | 68,6 MiB (1 processo) |
| Supervisor: RssAnon (smaps, n=1) | 22,2 MiB | 18,0 MiB | sem supervisor |
| CLI: RssAnon (smaps, n=1) | 80,6 MiB | 78,8 MiB | — |

- No pico de RSS do `--version` e do `-p`, os pares intercalados na mesma janela deram mediana de −2,3 MiB (8 pares,
  faixa de 0 a −3,4 MiB).
- Na parede e no CPU da partida, a diferença ficou dentro do ruído (carga da máquina entre 5 e 26, com uma rodada paga
  de benchmark ao lado).

## Armadilha de medida: o pico de RSS do binário depende da residência do executável

- O pico de RSS (`ru_maxrss`) do binário soma as páginas do próprio executável que o processo mapeou. Com o
  fault-around do kernel, esse número depende de quantas páginas do arquivo estão residentes naquele momento, no
  tmpfs ou no cache de página.
- O mesmo binário mediu entre 93 e 95 MiB no `--version` em quatro janelas e 121,7 MiB numa quinta, 10 minutos
  depois. Entre elas, a memória livre da máquina subiu de ~1 para ~2,9 GB. Cópias recém-escritas também mediram
  121,6 MiB.
- Antes disso ficar claro, uma comparação entre duas árvores com o mesmo código sugeriu um ganho de 29 MiB que não
  existe.
- Regra: comparar builds só em rodadas intercaladas na mesma janela, e usar RssAnon (smaps) como custo por processo.
- A "lacuna de 32 MiB" de pico de RSS contra o Pi, no scorecard do leveza, tem esse componente. Medida em memória
  privada, a lacuna é de 20 MiB na TUI ociosa.

## Aceite

- `nycode auth login anthropic --no-browser`, em tmux, mostra a URL PKCE antes e depois da mudança.
- `-p` com `amazon-bedrock/anthropic.claude-sonnet-4-5-20250929-v1:0`, credenciais falsas e
  `AWS_ENDPOINT_URL_BEDROCK_RUNTIME` apontando para um stub local: o pedido `POST /model/.../converse-stream` chega ao
  stub e o erro dele volta ao usuário ("Validation error: bedrock smoke stub"), antes e depois.
- `-p "say ok"` contra o stub Anthropic: rc 0 em todas as execuções.
- `test/bun/runtime-setup.test.ts` falha se o setup importar `bun-oauth`, `bedrock-provider` ou `compat`. Vermelho
  observado antes da mudança: "runtime setup imported the eager Bedrock module".

## Launcher mínimo

Problema: o supervisor da TUI (usado por `/restart` e `/update`, só espera o filho) ocupava ~18 MiB de RssAnon, contra
6,5 MiB do mesmo código de supervisor compilado sozinho (261 módulos). Os ~11,5 MiB são o custo de o bundle do CLI
(3.980 módulos) fazer parte do programa de entrada, embora o supervisor nunca o execute.

Desenho: o binário embute dois entrypoints.

- `src/bun/cli.ts` (launcher, primeiro entrypoint do `--compile`): `./sandbox-env-setup.ts` e `launchWith(args, loader)`
  (`core/lifecycle/supervisor.ts`). O loader importa o CLI por um especificador calculado em tempo de execução
  (`cliMainSpecifier(import.meta.url)`), que o Bun não incorpora ao bundle do launcher.
  - **No binário** (URL com `$bunfs`, `~BUN` ou `%7EBUN`) o especificador é a string relativa `./dist/bun/cli-main.js`.
    O Bun embute os entrypoints no caminho relativo ao diretório comum deles, a raiz do pacote, e o `import.meta.url` do
    launcher é `file:///$bunfs/root/nycode`. A string relativa, e não uma URL absoluta, segue o precedente do worker
    (`resolveCodemodeWorkerSpecifier`, `config.ts`): no Windows o Bun 1.3 não mapeava uma URL absoluta `B:\~BUN` de
    volta para um entrypoint embutido.
  - **Fora do binário** é o arquivo ao lado do launcher: `./cli-main.ts` no fonte e `./cli-main.js` no `dist`. Assim
    `bun dist/bun/cli.js` volta a funcionar; antes, ele procurava `dist/bun/dist/bun/cli-main.js`.
  - Um `import type` de `cli-main.ts`, apagado antes do bundle, faz o `tsc` checar que o módulo carregado ainda exporta
    o `runCli` que o `CliLoader` espera.
- `src/bun/cli-main.ts` (segundo entrypoint): `./runtime-setup.ts` e `runCli` de `../cli/run.ts`.
- `launch()` (`core/lifecycle/launch.ts`) ganhou o parâmetro opcional `loadCli`; o padrão continua
  `import("../../cli/run.ts")` para o entry Node `src/cli.ts`, cuja linha `launch(...)  // nycode: K24` não mudou.
- `./dist/bun/cli-main.js` entra logo depois de `./dist/bun/cli.js` no `build:binary` e nos dois `bun build` de
  `scripts/build-binaries.sh`; `knip.json` lista `src/bun/cli-main.ts` como entrada.

Regra de duplicação de módulos: o bundle do launcher não pode conter módulo com estado que o CLI também use
(`config.ts`, `@nycode/ai/*`, o registro dos fluxos OAuth). Dois bundles teriam uma cópia cada, e o estado registrado
numa é invisível na outra (o sintoma é `Cannot find module '/$bunfs/root/authorization-code/anthropic.ts'` no login,
ver `docs/MEMORY.md`). Por isso `runtime-setup.ts` fica só em `cli-main.ts`, e o launcher importa apenas
`sandbox-env-setup.ts` (só altera `process.env`) e o ciclo de vida (`supervisor.ts`, `request.ts`).

Locais que decidem o modo binário ou resolvem recursos continuam válidos com o CLI em `$bunfs/root/dist/bun/cli-main.js`
em vez de `$bunfs/root/nycode`: `config.ts:22` e `supervisor.ts:123` testam só se `import.meta.url` contém `$bunfs`;
`image-resize.ts:91` e `config.ts:591` usam caminhos relativos à raiz embutida (`./src/...`), não ao importador;
`process.argv[1]` continua sendo `/$bunfs/root/nycode` (o entrypoint principal) em `config.ts:291`, `process.ts:55` e
`supervisor.ts:124`; `loader.ts:41,69` e `photon.ts:23` só valem fora do binário ou não dependem do diretório.

`process.title`: o launcher não o define. No Bun 1.4.5 (Linux) `process.title = x` muda só o valor lido em JS: `ps`
(`comm` e `args`) segue mostrando o nome do executável, com ou sem a atribuição (conferido com `bun -e`). Medido no
binário com `nycodeConfig.name = "mycode"` no `package.json` ao lado: supervisor e filho aparecem como `nycode` no `ps`.
Antes, o supervisor também aparecia como `nycode`; só o valor JS de `process.title` do supervisor (que nada lê) mudava,
de `APP_NAME` para o padrão do Bun. O filho continua definindo `APP_NAME` em `runtime-setup.ts`.

Testes: `test/bun/cli-launcher.test.ts` falha se o launcher avaliar `runtime-setup.ts` ou `cli/run.ts` ou se o loader
não apontar para `cli-main`, e confere o especificador para o binário de Linux e macOS (`$bunfs`), o de Windows
(`~BUN` e `%7EBUN`), o fonte e o `dist` sem compilar; `test/bun/launch-loader.test.ts` falha se `launch()` ignorar o
loader dado. Vermelho observado com os arquivos de `HEAD`: "the launcher evaluated runtime-setup.ts" e "Test timed out"
(o loader dado nunca roda); o caso do especificador, com "cliMainSpecifier is not a function".

Aceite (binário compilado desta árvore com `npm run build:binary`, stub Anthropic em 127.0.0.1:18790, home H1):

- `nycode --version` imprime `2.1.0`; `-p --model anthropic/claude-sonnet-5-5 "say ok"` sai com 0 e imprime `ok`.
- TUI em tmux (socket `f1launch`): tela de partida, prompt `say ok` respondido `ok`, `/restart` volta com a sessão
  (histórico preservado, novo processo filho), Ctrl+D devolve o prompt do shell (código 0), sem processo restante.
- `nycode auth login anthropic --no-browser` mostra a URL PKCE (`claude.ai/oauth/authorize?...code_challenge_method=S256`):
  os carregadores OAuth do bundle do CLI estão registrados.
- RssAnon da TUI ociosa após ~8 s (n=1): supervisor 4,9 MiB (era ~18 MiB), filho 71,9 MiB; após `/restart`, 5,2 MiB e
  69,0 MiB. Soma 76,8 MiB, contra 88,9 MiB da medida acima.

Risco: o caminho `./dist/bun/cli-main.js` depende de o diretório comum dos entrypoints ser a raiz do pacote
(os workers em `src/`). Mudar a lista de entrypoints exige conferir esse caminho. O binário de Windows e o de macOS não
foram executados aqui: o especificador relativo segue o caminho que o worker já usa nessas plataformas, e o smoke entre
sistemas do `publish.yml` (que roda `--version`, passando pelo launcher e pelo CLI) é a prova antes de um release.

Workers no binário com o launcher separado (2026-12-11, binários `main` = `85dcb369b` e `f2` = `d056e05fd` compilados
com o comando do `build:binary`; servidor falso que pede uma chamada de ferramenta e devolve o resultado,
`~/.local/state/bench/goal11-tools/worker-check.sh`; carga da máquina ~100):

- Redimensionamento de imagem (`read` de um PNG de 3000×3000): os dois binários devolvem a imagem em 2000×2000 com a
  nota de escala, sem erro (6,2 s no main e 3,1 s no F2, com a máquina em carga). Com `strace -f -e
  trace=clone,clone3,prctl`, os dois criam a mesma assinatura de uma VM nova ao redimensionar (2 threads `Worker`, 23
  threads auxiliares de heap e 2 de coleta), ausente quando não há imagem a redimensionar: o F2 segue o mesmo caminho de
  worker do main, e o fallback em processo, que é silencioso, não foi o que respondeu no F2 sem também responder no main.
- Codemode (`return` de um valor calculado com `await`): os dois devolvem `{"answer":42,"typeofProcess":"undefined"}`
  em ~0,1 s (sandbox QuickJS sem `process`), com dois pedidos ao servidor falso.
- TUI (smoke da dimensão 11 da meta, `dim11-smoke.py`, tmux 80×24): partida, prompt respondido, Escape interrompe o
  stream (o servidor vê a desconexão e o texto para de crescer), redimensiona para 120×40 e sai com código 0 e o
  terminal restaurado, nos modos fullscreen e regular, igual ao main.

## Reverter

Launcher: reverter o commit `d056e05fd` (o binário volta a ter um só entrypoint). Setup sob demanda: voltar
`runtime-setup.ts` para `registerBunOAuthFlows()` e `setBedrockProviderModule(bedrockProviderModule)`.
