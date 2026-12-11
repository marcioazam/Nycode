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

## Próxima alavanca (não medida)

O supervisor ainda ocupa ~18 MiB de RssAnon, contra 3,4 MiB de um processo `bun` ocioso. Ele carrega o bundle inteiro
do CLI, embora só execute `launch.ts` e `supervisor.ts`. A hipótese para fechar a maior parte da lacuna de 20 MiB é um
entrypoint mínimo para o supervisor, com o CLI num arquivo embutido à parte e importado só quando roda.

## Reverter

Voltar `runtime-setup.ts` para `registerBunOAuthFlows()` e `setBedrockProviderModule(bedrockProviderModule)`.
