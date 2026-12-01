# Leitura integral: packages-util

OpenCode `fc31a485`. 49/49 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (13)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/util/src/bom.ts:25-30` | \[T\] split e join preservam o BOM UTF-8 ao reescrever arquivo; syncBytes so regrava bytes quando o BOM muda. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/cross-spawn-spawner.ts:52-58` | \[L,S\] killGroups mata grupos de processo filhos no exit do processo, e stop envia SIGTERM e depois SIGKILL apos forceKillAfter (padrao 3 s no release). Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/effect-flock.ts:200-290` | \[L,S\] lock de arquivo por mkdir atomico, com heartbeat, meta.json com token, detecao de lock obsoleto por staleMs (60 s), breaker e retry com jitter ate timeout (5 min). Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/encode.ts:12-38` | \[C\] sampledChecksum limita o custo: conteudo ate 500000 caracteres recebe FNV-1a completo; acima disso, cinco janelas de 4096 caracteres e o tamanho. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/flock.ts:155-225` | \[L,S\] lock de arquivo com mkdir atomico, heartbeat por intervalo, meta.json com token, breaker para lock obsoleto e espera com jitter ate 5 min. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/heap-snapshot.ts:18-26` | \[S\] snapshot de heap cria o arquivo com modo 0600 e 'wx' antes de o runtime escrever, porque o arquivo pode conter segredos. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/npm.ts:330-390` | \[L,S\] install gera uma nova geracao em staging, troca por rename atomico, mantem duas geracoes, marca rejeitadas e recolhe antigas por idade (7 dias; staging 1 h). Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/observability/logging.ts:76-112` | \[L\] log compartilhado e limitado: trim in place a partir de 50 MB para ~25 MB alinhado a linha, com lock por mkdir e quebra de lock obsoleto apos 5 min. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/open.ts:3-8` | \[T\] openUrl so abre URL http ou https (URL.canParse, protocolo checado) e recusa o resto antes de chamar o navegador. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/patch.ts:348-364` | \[T\] parser de apply\_patch valida limites e hunks; seek busca contexto em 4 niveis (exato, rstrip, trim, normalizado Unicode), com ancora de EOF. Linhas aproximadas (contagem manual). | C (R36): utilitários |
| `packages/util/src/process.ts:127-186` | \[T,L\] run e runStream limitam stdout e stderr em bytes, aplicam timeout e abort, e devolvem AppProcessError com exit code e stderr. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/retry.ts:14-51` | \[L\] retry reexecuta so erros transitorios (mensagens de rede, ate 5 niveis de cause), 3 tentativas, backoff exponencial limitado a 10 s. Linhas aproximadas. | C (R36): utilitários |
| `packages/util/src/text-boundary.ts:16-31` | \[T\] corta texto por orcamento de UTF-16 ou bytes sem quebrar par de surrogates nem caractere UTF-8 (head, tail, utf8Tail). Linhas aproximadas. | C (R36): utilitários |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/util/script/build.ts` | 9 | `await $'bun tsc -p tsconfig.build.json'` | limpa dist e roda tsc de build | U | N |
| `packages/util/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | empacota o pacote util | U | N |
| `packages/util/src/abort.ts` | 9 | `}` | aborta controller com motivo unico para evitar retencao de memoria | U | N |
| `packages/util/src/activity-calendar.ts` | 50 | `}` | monta grade semanal de atividade em UTC sem bug de DST | U | N |
| `packages/util/src/artifact.ts` | 95 | `}` | mapeia extensao de arquivo para MIME e tipo de exibicao | T | N |
| `packages/util/src/base64.ts` | 29 | `}` | base64 com codec nativo e fallback | U | N |
| `packages/util/src/binary.ts` | 30 | `}` | busca e insercao binaria por id | U | N |
| `packages/util/src/bom.ts` | 46 | `}` | separa e restaura BOM UTF-8 ao ler e gravar | T | S |
| `packages/util/src/cross-spawn-spawner.ts` | 694 | `export * as CrossSpawnSpawner from "./cr` | spawner de processos com escopo, SIGKILL por grupo e captura limitada | L,S | S |
| `packages/util/src/duration.ts` | 22 | `}` | formata duracao compacta | U | N |
| `packages/util/src/effect-flock.ts` | 313 | `}` | lock de arquivo com heartbeat, obsolescencia e timeout | L,S | S |
| `packages/util/src/effect/app-node-platform.ts` | 40 | `export * as LayerNodePlatform from "./ap` | nos de plataforma (fs, path, fetch) do grafo | U | N |
| `packages/util/src/effect/app-node.ts` | 14 | `export * as Node from "./app-node.js"` | define nos globais do grafo de camadas | U | N |
| `packages/util/src/effect/layer-node.ts` | 451 | `}` | grafo de camadas com ciclos detectados, substituicao e memo | U | N |
| `packages/util/src/encode.ts` | 39 | `}` | base64 e checksum amostrado para conteudo grande | C | S |
| `packages/util/src/execute-output.ts` | 23 | `}` | formata saida de execute do code mode com JSON indentado | T | N |
| `packages/util/src/flock.ts` | 346 | `}` | lock de arquivo por mkdir com heartbeat e obsolescencia | L,S | S |
| `packages/util/src/fs-util.ts` | 271 | `}` | utilitarios de arquivo: subir diretorios, escrever com pastas, acesso negado | U | N |
| `packages/util/src/glob.ts` | 38 | `}` | glob e match com padrao compilado uma vez | U | N |
| `packages/util/src/global-roots.ts` | 19 | `}` | raizes XDG do app | U | N |
| `packages/util/src/global-roots.workerd.ts` | 16 | `}` | raizes globais em tmp para workerd | U | N |
| `packages/util/src/global.ts` | 86 | `export * as Global from "./global.js"` | caminhos globais do app e criacao de diretorios | U | N |
| `packages/util/src/hash.ts` | 11 | `}` | hashes sha1 e sha256 | U | N |
| `packages/util/src/heap-snapshot.ts` | 44 | `export * as HeapSnapshot from "./heap-sn` | grava snapshot de heap com permissao 0600 e fila unica | L,S | S |
| `packages/util/src/no-timeout-fetch.ts` | 5 | `fetch(request, { ...init, timeout: false` | fetch sem timeout do Bun para requisicoes longas | M | N |
| `packages/util/src/npm-config.ts` | 41 | `)` | carrega config do npm e URL do registro | M | N |
| `packages/util/src/npm.ts` | 557 | `}` | instala pacotes npm em geracoes com staging e rollback | L,S | S |
| `packages/util/src/observability.ts` | 60 | `})` | camadas de log e trace por OTLP com fallback local | U | N |
| `packages/util/src/observability/logging.ts` | 179 | `export * as Logging from "./logging.js"` | logs em arquivo compartilhado limitado por trim in place | L,S | S |
| `packages/util/src/observability/otlp.ts` | 109 | `export * as Otlp from "./otlp.js"` | exportador OTLP de logs e traces com atributos de recurso | U | N |
| `packages/util/src/observability/shared.ts` | 8 | `}` | identificador de execucao gerado na primeira chamada | U | N |
| `packages/util/src/open.ts` | 12 | `}` | abre URL so em http ou https e caminho local | T | S |
| `packages/util/src/patch.ts` | 382 | `const stripHeredoc = (input: string) =>` | parser e aplicador do formato apply\_patch com fuzzy de contexto | T | S |
| `packages/util/src/path.ts` | 149 | `}` | helpers de nome, diretorio e sufixo de linha de caminhos | T | N |
| `packages/util/src/process-signal.ts` | 23 | `}` | assina sinais do processo uma vez e distribui a assinantes | U | N |
| `packages/util/src/process.ts` | 270 | `export * as AppProcess from "./process.j` | servico de processo com limites de saida, timeout e abort | T,L | S |
| `packages/util/src/qr.ts` | 323 | `}` | encoder QR e renderizacao SVG e terminal | U | N |
| `packages/util/src/record.ts` | 3 | `typeof value === "object" && value !== n` | guard de registro que exclui arrays | T | N |
| `packages/util/src/retry.ts` | 51 | `}` | retry com backoff para erros transitorios de rede | L | S |
| `packages/util/src/runtime-import.ts` | 1 | `export { importModule, resolveModule } f` | reexporta importacao de modulo por runtime | U | N |
| `packages/util/src/runtime/import.bun.ts` | 10 | `}` | importa e resolve modulos no runtime Bun | U | N |
| `packages/util/src/runtime/import.node.ts` | 61 | `}` | importa e resolve modulos no Node com hook e extensoes | U | N |
| `packages/util/src/runtime/import.workerd.ts` | 9 | `}` | importacao dinamica recusada no workerd | U | N |
| `packages/util/src/session-mention.ts` | 24 | `}` | reconhece e serializa mencoes de sessao ses\_ | T | N |
| `packages/util/src/session-title-fallback.ts` | 36 | `}` | titulos de fallback de sessao com timestamp | U | N |
| `packages/util/src/session-turn.ts` | 82 | `}` | duracao e tokens por segundo de um turno | U | N |
| `packages/util/src/teardown.ts` | 19 | `}` | registra trabalho pendente para diagnostico de shutdown | L | N |
| `packages/util/src/text-boundary.ts` | 36 | `const decoder = new TextDecoder("utf-8",` | corta texto em orcamento sem partir caractere | T | S |
| `packages/util/src/uuid.ts` | 15 | `}` | gera UUID com fallback quando crypto nao serve | U | N |
