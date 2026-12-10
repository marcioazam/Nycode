# Auditoria SOTA de `packages/ai` (2026-12-09)

Pedido do dono: auditar `packages/ai` com a skill `soteiros` em todas as pastas e executar as recomendações com certeza
acima de 90%. A auditoria leu `origin/main` `60db16d9c` com 8 lanes só de leitura, e cada achado foi relido no código.
O plano aprovado está em `~/.nycode/agent/plans/2026-12-09-01a25926.md`.

A execução roda no worktree `fix/ai-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`. O único commit novo desde
`60db16d9c` (#557) mexe só no README do bench, então as âncoras e a contagem de arquivos do plano continuam válidas.

## Progresso

- [x] 1. Criar worktree e build de origin/main
- [x] 2. Validar eventos do fio no nycode-messages
- [x] 3. Limitar corpos de erro sem teto
- [x] 4. Radius: https fora de loopback, no uso
- [x] 5. CLI: auth.json via temporário exclusivo
- [x] 6. Redigir segredos em JSON nos erros
- [x] 7. Google: fixar a Gemini API (vertexai false)
- [x] 8. Retry-After: um parser p/ Codex e Copilot
- [x] 9. Anthropic: catch sem JSON.stringify
- [x] 10. Telemetria: falha do adaptador não quebra
- [x] 11. Testes: KAT do SHA-256 e normalizador real
- [x] 12. Isolar o vitest do packages/ai
- [x] 13. Registrar auditoria e changelog
- [x] 14. Gate único (gate-runner)
- [x] 15. Revisão do plano (plan-reviewer)
- [x] 16. Entrega e captura (se autorizadas)

## Feito

| Tarefa | Antes | Depois | Teste (vermelho antes da correção) |
|:-|:-|:-|:-|
| 2. Eventos do fio no `nycode-messages` | `parseNycodeMessagesEvent` só conferia `type` e a presença de `usage`. Passavam: `text_start` sem `contentIndex` (terminava `stop`, com uma chave `"undefined"` no array), `toolcall_start` com `id: 1`, `reason: "tired"`, `usage: {}` e `responseModel: 5`. O `Object.assign` do `toolcall_end` deixava uma chave própria `__proto__` trocar o protótipo do bloco | cada tipo conhecido tem a forma conferida na fronteira, com o erro `Invalid nycode-messages <tipo> event: <campo> ...`. O `toolcall_end` copia campo a campo. Campos extras e tipos desconhecidos continuam aceitos | `nycode-messages-hardening.test.ts`, "nycode-messages wire event shape": 30 casos vermelhos com o código antigo (a sessão principal restaurou o arquivo e conferiu), 48 de 48 verdes depois |
| 3. Corpos de erro sem teto | `postJsonRequest` (imagens e JSON), o classificador llama.cpp e o OAuth do Radius (descoberta e `readOAuthResponseError`) liam o corpo de erro inteiro com `response.text()` | os quatro pontos usam `readBoundedErrorResponse`, como os irmãos (Copilot, Mistral, `radius-config`): no máximo 256 KiB, HTML do Cloudflare resumido, texto aparado em 4000 caracteres | um corpo de 1 MiB servido em 16 `pull` de 64 KiB: com o código antigo os 4 casos puxam 1.048.576 bytes (teto do teste: 524.288); depois, 30 de 30 verdes nos 3 arquivos |
| 4. Radius: https fora de loopback | o gateway aceitava `http://` em qualquer host (a normalização só acrescenta `https://` quando falta o esquema), e o `baseUrl` devolvido por `/v1/config` não era conferido. A chave da API e os tokens OAuth podiam sair em texto puro, ou para o host que a config indicasse | `assertSecureRadiusGateway` roda antes de qualquer envio, em `loadRadiusGatewayConfig` e no `login`/`refresh` do OAuth. `sanitizeRadiusGatewayConfig` recusa `baseUrl` inseguro, e o catálogo restaurado descarta modelos com `baseUrl` inseguro. A regra: https, ou http só em `localhost`, `127.0.0.1` e `[::1]`, sem credenciais na URL. A mensagem não repete a URL. `normalizeRadiusGatewayUrl` continua sem lançar (D8). O Kimi passou a usar o mesmo `isLoopbackHostname`. O `packages/ai/README.md` documenta a regra | `radius-gateway-url.test.ts` (novo), `radius-provider.test.ts` e `radius-oauth.test.ts`. Com as fontes anteriores (a sessão principal restaurou e conferiu), 28 falham, entre eles os 4 casos de uso: config por http, `baseUrl` http ou com credenciais, modelo restaurado inseguro, `refresh`/`login`. Depois, 59 de 59 no ai e 18 de 18 nos testes Radius do coding-agent |
| 5. `auth.json` do CLI | o `saveAuth` de `src/cli.ts` gravava os tokens OAuth em `auth.json.<pid>.tmp` com `writeFileSync`. Um arquivo ou symlink plantado nesse nome previsível era seguido, e o conteúdo ia para o alvo. Se o `rename` falhasse, o temporário com os tokens ficava no disco | `saveAuthFile(file, auth)` em `src/auth/oauth/auth-file.ts` (D5) cria o temporário com `openSync(..., "wx", 0o600)` (O_CREAT\|O_EXCL) e nome `randomUUID()`. Um caminho que já existe falha com EEXIST e fica intacto. Se a escrita ou o `rename` falharem, só o temporário que a chamada criou é apagado | `auth-file.test.ts` (novo): os 3 casos falham com o código só movido (a sessão principal conferiu): o alvo do symlink foi sobrescrito, não houve EEXIST e sobrou `auth.json.<pid>.tmp`. Depois, 3 de 3 |
| 6. Segredos em forma JSON | a regex chave=valor de `sanitizeErrorText` exige `:` logo depois da chave, então `{"api_key":"…"}`, `{"password":"correct horse battery"}`, `{"secret":"abc"}` e o JSON escapado `{\"api_key\":\"…\"}` saíam inteiros. O `redactOAuthText` com JSON válido só redigia as chaves sensíveis e deixava `Bearer …`, `refresh_token=…` e JSON aninhado dentro de outros valores | duas substituições novas antes da chave=valor, com as mesmas chaves. Uma pega o JSON simples, na forma de `JSON_SECRET_FIELD_PATTERN`. A outra pega o JSON escapado numa string, com gramática própria: `\"` fecha o valor e `\\\"` é aspa dentro dele. O valor some inteiro até a aspa ou o fim de um texto truncado, e a estrutura volta a ser JSON válido. Em `token-validation.ts`, `redactOAuthPatterns` serve o caminho de texto e as folhas string de `redactOAuthValue` | `sanitize-error.test.ts` e `jwt-and-oauth-validation.test.ts`: 9 vermelhos com as fontes do HEAD (a sessão principal conferiu). Depois, 218 de 218 nos arquivos de OAuth e telemetria, e 43 de 43 nos consumidores do coding-agent (relato do worker). A guarda de ReDoS ganhou 3 entradas hostis de 1,2 a 1,5 milhão de caracteres; o protótipo mediu até 8 ms |
| 7. Gemini API fixa | `createClient` criava `new GoogleGenAI({ apiKey, httpOptions })` sem `vertexai`, e o SDK 3.6.1 (`resolveCloudFlag`) lia então `GOOGLE_GENAI_USE_VERTEXAI` e `GOOGLE_GENAI_USE_ENTERPRISE` do ambiente. Com uma delas ligada para outra ferramenta, a chave da Gemini API ia para o caminho do Vertex AI | `vertexai: false` fixa a Gemini API: com o campo definido, o SDK ignora as duas variáveis. O `google-vertex.ts` continua com `vertexai: true` | `google-stream-errors.test.ts`, um `it.each` sobre as duas variáveis (`vi.stubEnv`). Com o código antigo, a requisição foi para `https://upstream.test/v1/publishers/google/models/test-model:streamGenerateContent?alt=sse` (2 vermelhos; a sessão principal conferiu). Depois, o caminho é `/v1/models/test-model:streamGenerateContent` |
| 8. Um parser de Retry-After | o Codex (`getRetryAfterDelayMs`, com `Number()`) lia `retry-after-ms: ""` como 0 e grampeava `retry-after: -5` em 0, então tentava de novo na hora contra um servidor que pedia espera. O Copilot também esperava 0 ms com `-5`, devolvia o 429 com `abc` em vez de tentar de novo e ignorava `retry-after-ms` | `parseRetryAfterHeaders(headers, now)` sai de `utils/retry/provider-retry.ts` com as regras que o `readServerRetryDelayMs` já tinha (e que ele agora usa): primeiro `retry-after-ms` ≥ 0, depois segundos ≥ 0 ou data HTTP (uma data passada vale 0). Vazio, negativo, ilegível ou infinito dá `undefined`, e quem chama cai no próprio backoff (RFC 9110 §10.2.3). O Codex e o Copilot usam-no, e o `getRetryAfterDelayMs` foi removido | tabela de 15 casos do parser em `provider-retry.test.ts`; 2 linhas no Codex (`-5` e `retry-after-ms` vazio esperam 1000 ms, antes 0); `github-copilot-rate-limit-retry.test.ts` (novo), com 3 casos no catálogo do login (`-5` e `abc` esperam 500 ms, `retry-after-ms: 1500` espera 1500 ms). Com as fontes do HEAD, 15 + 2 + 3 vermelhos, entre eles o 429 rejeitado no `abc` (a sessão principal conferiu) |
| 9. Catch do Anthropic | o catch externo do stream formatava um valor que não é `Error` com `JSON.stringify`, que lança `TypeError` com BigInt ou objeto cíclico. O `TypeError` dentro do catch rejeitava a IIFE sem ninguém ouvindo, e o stream ficava aberto | `safeJsonStringify(error)` (`utils/errors/error-body.ts:385`), o helper que o catch do Mistral (`mistral-conversations.ts:165`) e o `normalizeProviderError` (`error-body.ts:269`) já usam: devolve o JSON do valor e, quando o JSON falha, o `String()`. O plano pedia `String(error)`, como `api/lazy.ts:27`, mas isso regredia o objeto de protótipo nulo (Surpresas e Log de decisões) | `anthropic-on-response-error.test.ts`, um `it.each` com 4 valores lançados pelo `onPayload`: BigInt (`"10"`), objeto cíclico (`"[object Object]"`), objeto simples e objeto de protótipo nulo (os dois `'{"code":7}'`). Com o HEAD, o BigInt e o cíclico ficam vermelhos: `Unhandled Rejection TypeError` (`Do not know how to serialize a BigInt`, `Converting circular structure to JSON`), e o stream não termina. Com `String(error)`, ficam vermelhos o objeto simples (`[object Object]`) e o de protótipo nulo (`TypeError: Cannot convert object to primitive value`). Depois, 6 de 6. A sessão principal conferiu os três estados |
| 10. Falha do adaptador de telemetria | `observeModelRequest` chamava sem isolamento o adaptador que o chamador passa. Um `startSpan` que lança quebrava `models.stream()`. A promise rejeitada do span ficava sem tratamento. Se o adaptador nunca chamava o callback, `span` ficava indefinido e o `addEvent` lançava `TypeError`. E uma chamada que lança pulava as seguintes: com `setAttributes` lançando, os contadores de tokens e custo e o `finish()` não rodavam, e o stream entregava `start` e um erro no lugar da resposta | cada chamada ao adaptador roda em `safely`, que descarta o erro sem log (D4). A leitura de `metrics` e a criação dos instrumentos caem em instrumentos no-op (`instrumentsFor`). `span` é opcional, a promise do span tem `.catch` e `finish()` está num `finally` | `telemetry.test.ts`, "AI telemetry adapter failures": 7 adaptadores feitos à mão (os 5 do plano mais "counter factory throws" e "reading metrics throws", que cobrem o fallback) e um caso que exige os 5 `add` (4 de tokens e o de custo) com os métodos do span lançando. Com o HEAD, 7 vermelhos e rejeições não tratadas (`span export failed`, `setAttributes` de undefined) (a sessão principal conferiu). Os testes antigos passam sem mudança |
| 11. KAT do SHA-256 e normalizador real | nenhum teste rodava o `sha256HexPure` (`utils/ids/hash.ts`), o fallback em JS puro que os bundles de navegador e workerd usam quando `process.getBuiltinModule` não existe. O teste Copilot→Anthropic de `transform-messages` usava uma cópia local do normalizador, então uma mudança no `normalizeToolCallId` real passaria despercebida | só testes, nenhuma fonte mudou. `hash.test.ts` (novo) esconde `process.getBuiltinModule` durante a chamada e restaura o descritor num `finally`. Ele roda os dois exemplos da NIST CSRC (`abc` e a entrada de 448 bits) pelo caminho puro e pelo padrão, e compara o caminho puro com o `node:crypto` em `""`, 55, 56, 64, 119 e 120 bytes e UTF-8 multibyte. O teste de `transform-messages` importa o `normalizeToolCallId` de `anthropic-convert.ts` | defeitos semeados pela sessão principal e desfeitos com `git show HEAD:`: com a primeira constante K trocada (`0x428a2f98` por `0x428a2f99`), 9 vermelhos (os 9 do caminho puro; o caminho padrão, pelo `node:crypto`, segue verde). Com o normalizador trocando por `-` em vez de `_`, 2 vermelhos (`call_123_fc_123` e `call_2_fc_2`). Depois de restaurar, 31 de 31 verdes em 7 arquivos |
| 12. Vitest isolado no `packages/ai` | `packages/ai/vitest.config.ts` passava aos workers o ambiente do shell e o HOME real. Rodado direto numa sessão Nycode, o teste via as `NYCODE_*` da sessão e as chaves reais. O `test/live-credentials/auth-json.ts` lê e grava `~/.nycode/agent/auth.json` pelo `homedir()`. Só o `./test.sh` (ambiente vazio) e o config do coding-agent isolavam | `scrubTestSessionEnv(env)` em `vitest.base.ts` é o laço que estava no config do coding-agent, agora compartilhado. Ele tira as `NYCODE_*` exceto `NYCODE_TEST_LIVE` e `NYCODE_NO_LOCAL_LLM` e, sem `NYCODE_TEST_LIVE`, também `*_API_KEY`, `*_TOKEN`, `AWS_*` e `GOOGLE_APPLICATION_CREDENTIALS`; mantém `AWS_EC2_METADATA_DISABLED` (ver Surpresas). O config do `ai` chama os dois helpers. Sem `NYCODE_TEST_LIVE`, dá aos workers um HOME `mkdtemp` apagado na saída; com ele, mantém o HOME real e as credenciais (A5). O coding-agent usa o helper e continua com o HOME descartável sempre. A frase do AGENTS.md cobre os dois pacotes | `vitest-env-isolation.test.ts` (novo). Com o config do HEAD e o ambiente do shell mais variáveis de sonda, 2 vermelhos: o HOME do worker era o HOME real do shell e 32 nomes vazados (a sessão principal conferiu). Depois, 4 de 4 direto e sob VT, e 2 verdes e 2 pulados com `NYCODE_TEST_LIVE=1`. O `vitest-proxy-scrub.test.ts` do coding-agent segue 2 de 2. A sessão principal também carregou o config direto pelo Node. No modo unitário, o HOME fica em `/tmp/nycode-vitest-home-*`, removido na saída, e as sondas de credencial e de sessão somem. No live, o HOME não muda, a credencial fica e a variável de sessão some |

## Não feito

As âncoras `arquivo:linha` desta seção são do `origin/main`. Em `packages/ai`, o `2e2649f4e` é igual ao `60db16d9c`.

### Achados da execução

- **`extractRetryAfterMs` espera 0 ms com `retry-after: -5`** (`utils/retry/retry.ts:339-346`, arquivo sem mudança). O caso está em Surpresas (tarefa 8). A RFC 9110 §10.2.3 só admite `HTTP-date / delay-seconds`.
  - Correção proposta: no ramo `retry-after`, ignorar um valor que falha a regex de número mas que o `Number.parseFloat` ainda lê como número (como `-5`). O `Date.parse` só roda quando o `parseFloat` dá `NaN`.
  - A correção fica no próprio `retry.ts`, por dois motivos. O `provider-retry.ts` já importa o `retry.ts`, então usar ali o `parseRetryAfterHeaders` criaria um ciclo. E a entrada `./utils/retry` tem um orçamento de 5 arquivos (`scripts/dependencies/check-entry-graphs.mjs:67`).
  - Ficou fora porque o plano (D3) manteve esta cópia, supondo que ela já recusava negativos.
- **Três formas de chave que o `sanitizeErrorText` ainda deixa passar** (`utils/text/text.ts`): a chave com prefixo `{"openai_api_key":"…"}`, a chave com hífen `{"x-api-key":"…"}` e o repr de Python `{'api_key': '…'}`, com aspas simples.
  - Uma sonda de 2026-12-09 com o valor neutro `correct horse battery` mostrou que as três saem com o segredo, e `{"api_key":"…"}` sai redigido. A sonda não usa um valor `sk-…` porque a regra do prefixo `sk-` o apaga em qualquer forma.
  - As três formas estão fora do AC7. Correção proposta: aceitar prefixo e hífen no nome da chave e aspas simples no valor, com a mesma guarda de ReDoS da tarefa 6.
- **`String()` com objeto de protótipo nulo.** `String(Object.create(null))` lança `TypeError: Cannot convert object to primitive value` (sonda de 2026-12-09).
  - Dois pontos usam `String()` nesse caso: o catch de `api/lazy.ts:27` e o fallback do `safeJsonStringify` (`utils/errors/error-body.ts:385`). O fallback só roda quando o `JSON.stringify` também falha, como num objeto de protótipo nulo cíclico ou com BigInt.
  - O catch do Anthropic agora usa o `safeJsonStringify` (tarefa 9) e só chega a esse fallback nesses casos combinados.
  - Correção proposta: no fallback, usar `Object.prototype.toString.call(value)` quando o `String()` lança.
- **Log da falha do adaptador de telemetria (D4).** O `safely` descarta a falha sem log, porque o pacote não tem logger. A especificação da OTel diz que, ao suprimir um erro, a biblioteca "SHOULD log the error using language-specific conventions". Fechar isso pede um canal de diagnóstico no contrato do adaptador, que é API pública e depende de decisão do dono.

### Achados do plano (certeza de 90% ou menos, ou fora do escopo)

Cada item ficou fora por um de dois motivos: certeza de 90% ou menos (hipótese sem prova, contrato ambíguo ou possível intenção), ou estar fora do `packages/ai`. Quando o item tem motivo próprio, ele aparece no texto.

- **`AbortSignal.any([sinal, AbortSignal.timeout(ms)])`** em `json-request.ts:62-66`, `llama-cpp-classify.ts:233-240`, `auth/oauth/request-signal.ts:9-10` e `github-copilot.ts:166`.
  - É hipótese: a retenção foi provada para o stream do Mistral (`docs/MEMORY.md`, 2026-12-06), não para estas formas. E ela dura só até o timeout.
  - No Node, segundo o GitHub em 2026-12-09:
    - o #54614 ("AbortSignal.any() causes memory leak") segue aberto;
    - o #62363, uma regressão com sinal pai de vida longa, fechou em 2026-04-02, um segundo depois do merge do PR #62367 ("lib: defer AbortSignal.any() following");
    - o #64476 relatou depois que compostos observados ainda acumulam no `kDependantSignals` de um sinal de vida longa. Fechou em 2026-07-29.
  - O plano dizia que a correção chegou no Node 24.16.0. Essa versão não foi reconferida.
- **Corpo de sucesso do `postJsonRequest`:** continua sem teto (A4). O limite depende de medir a maior resposta legítima de imagem.
- **Corpos de erro OAuth sem teto** em hosts fixos dos fornecedores, sobre TLS. O risco é baixo.
  - Pontos: `auth/oauth/openai-codex.ts:99,175,240`, `authorization-code/openai-chatgpt.ts:149`, `authorization-code/anthropic.ts:89` e `device-code/kimi-coding.ts:82,156`.
  - O host do Kimi só muda por override https ou loopback.
- **Coding-agent sem a regra de https da tarefa 4:** `bug-report-upload.ts:17` e `session-share.ts:139` enviam ao gateway Radius. Ficam fora do `packages/ai`.
- **`packages/coding-agent/src/text/redact-secrets.ts:14`:** tem a lacuna de chave JSON que a tarefa 6 fechou no `ai`. Fica fora do pacote.
- **`GOOGLE_GEMINI_BASE_URL`:** ainda redireciona o SDK quando o `model.baseUrl` vem vazio. É ambiente do próprio usuário.
- **`openrouter-cost.ts:26`:** detecta o OpenRouter por substring (`includes("openrouter.ai")`). Trocar por `baseUrlHostIs` pode quebrar proxies que repassam ao OpenRouter.
- **`openrouter-chat-images.ts:97-117`:** devolve `stop` sem nenhuma imagem, enquanto o irmão `openrouter-images.ts:100-102` falha. O contrato é ambíguo, porque um modelo de chat pode responder só com texto.
- **`retry.ts:37`:** não lista 529 nem 408, e o backoff de `retry.ts:298-302` não tem jitter. O coding-agent trata o 529 à parte (`model-fallback.ts:39,73`), talvez de propósito.
- **`stream-replay-retry.ts:124-126`:** repete sem espera, mas só com `NYCODE_LEAK_HEAL=1` e limitado por `maxRetries`.
- **Bedrock:** o `NodeHttpHandler` não tem timeouts, e o `maxRetries` é ignorado.
- **Codex:**
  - o timeout de cabeçalho limita o corpo quando não há sinal;
  - o watchdog do WebSocket fica desligado sem `timeoutMs`;
  - há uma corrida no pool;
  - a fila de entrada não tem limite;
  - o `getRetryHeaders` não está ligado;
  - o POST de imagem é repetido sem chave de idempotência.
- **Outros provedores e utilitários:**
  - Mistral: o `timeoutMs` aceita 0 ou valor negativo;
  - Anthropic: a compactação descarta o bloco e o `usage.iterations`;
  - Chat Completions: o `delta.refusal` é ignorado;
  - o `prompt_cache_retention` aparece como obsoleto nos tipos do SDK, sem conferência na documentação;
  - Azure: o `api-version` `v1` não tem teste;
  - catálogo: o `baseUrl` vindo do models.dev e o `fetch-json` do build não são validados;
  - o `error-body.ts:218-222` engole a falha de leitura do corpo;
  - o `partial-json` aceita `__proto__`, só no caminho parcial;
  - o `Promise.race` do `stream-idle` retém referências.
- **Repositório:**
  - o CI roda os testes só no Node 22. A LTS ativa mais nova é a 26 (LTS desde 2026-10-28), e o 22 chega ao fim de vida em 2027-04-30 (endoflife.date, 2026-12-09);
  - não há gate de cobertura TS em `run-static.sh:338`;
  - não há testes de propriedade;
  - `stream-idle-wiring.test.ts:130-156` testa o texto do código;
  - há 8 `it.skip` sem dono;
  - a porta 1455 é fixa nos testes;
  - ficam as notas de OAuth da lane L5.
- **Dependências:** os pins diretos não têm advisory (deps.dev, 2026-12-09). O `@anthropic-ai/sdk` 1.x fica pendente pela política de majors do repositório (`.github/dependabot.yml:16-18`). A árvore transitiva não foi auditada.
- **Descartado depois de reler o código:** a documentação de `stream-idle.ts:4,24` está certa. O padrão de 900 s vale para `withStreamIdleTimeout`, e a variável desligada é documentada em :128.

## Pesquisa (2026-12-09)

Na auditoria e no plano, o Perplexity foi o primeiro provedor, e o Keenable o independente.

- Numa divergência, valeu a fonte primária: o Perplexity deu outro digest para o exemplo de dois blocos do SHA-256, e o PDF da CSRC decidiu (A6).
- Nesta etapa (tarefa 13), as páginas primárias foram relidas direto pelo `fetch_page_content` do Keenable, sem busca nova. O Perplexity não foi usado.
- O estado das issues do Node veio do `gh`.

Fontes, com a tarefa que cada uma sustenta:

- RFC 9110 §10.2.3, `Retry-After = HTTP-date / delay-seconds` e `delay-seconds = 1*DIGIT` (tarefa 8): <https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3>
- NIST CSRC, exemplos do SHA-256 (2007-10-04), digests `BA7816BF…F20015AD` (`abc`) e `248D6A61…19DB06C1` (448 bits) (tarefa 11): <https://csrc.nist.gov/CSRC/media/Projects/Cryptographic-Standards-and-Guidelines/documents/examples/SHA256.pdf>
- OpenTelemetry, tratamento de erros (tarefa 10, D4): <https://opentelemetry.io/docs/specs/otel/error-handling/>
  - "OpenTelemetry implementations MUST NOT throw unhandled exceptions at runtime";
  - "the library SHOULD log the error using language-specific conventions".
- README do js-genai, seção Initialization (tarefa 7): <https://github.com/googleapis/js-genai/blob/main/README.md>
  - "The older `vertexai: true` option and `GOOGLE_GENAI_USE_VERTEXAI` variable still select it";
  - `GOOGLE_GENAI_USE_ENTERPRISE=true` seleciona o mesmo backend.
- Precedência, no código instalado do `@google/genai` 3.6.1 (`dist/node/index.mjs`, `resolveCloudFlag`, ~31790-31812):
  - com `vertexai` ou `enterprise` definido, vale a opção, e valores conflitantes lançam erro;
  - sem os dois, `GOOGLE_GENAI_USE_ENTERPRISE` vence `GOOGLE_GENAI_USE_VERTEXAI`;
  - sem nada definido, o resultado é `false`.
- Node.js v26.13.1, flags do `fs`: "'wx': Like 'w' but fails if the path exists" (tarefa 5): <https://nodejs.org/api/fs.html#file-system-flags>
- RFC 6749 §3.2: "the authorization server MUST require the use of TLS as described in Section 1.6 when sending requests to the token endpoint" (tarefa 4): <https://www.rfc-editor.org/rfc/rfc6749.html#section-3.2>
- W3C Secure Contexts §3.1: `127.0.0.0/8`, `::1/128` e `localhost` são "Potentially Trustworthy" (D6, que usa de propósito um conjunto menor): <https://w3c.github.io/webappsec-secure-contexts/#is-origin-trustworthy>
- MDN, "BigInt value can't be serialized in JSON": o erro é `TypeError` (tarefa 9): <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/BigInt_not_serializable>
- OWASP API4:2023: "It's common to find APIs that do not limit client interactions or resource consumption" (tarefa 3): <https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/>
- CWE-532: "Do not write secrets into the log files" (tarefa 6): <https://cwe.mitre.org/data/definitions/532.html>
- OWASP, prevenção de poluição de protótipo (tarefa 2): <https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html>
- Tarefa 12:
  - Vitest `env`: "Environment variables available on `process.env` and `import.meta.env` during tests": <https://vitest.dev/config/env>
  - Node `os.homedir()`: "On POSIX, it uses the `$HOME` environment variable if defined": <https://nodejs.org/api/os.html#oshomedir>
- AWS SDKs, `AWS_EC2_METADATA_DISABLED`: o valor `true` significa "Do not use IMDS to obtain credentials" (isenção da tarefa 12): <https://docs.aws.amazon.com/sdkref/latest/guide/feature-imds-credentials.html>
- Node `process.getBuiltinModule(id)`, o caminho padrão do `hash.ts`. Sem ele, o código cai no SHA-256 puro (tarefa 11): <https://nodejs.org/api/process.html#processgetbuiltinmoduleid>
- Ciclos do Node: o 22 é LTS até 2027-04-30 e o 24 até 2028-04-30; o 26 é LTS desde 2026-10-28, até 2029-04-30: <https://endoflife.date/api/v1/products/nodejs>
- Issues e PR do Node sobre o `AbortSignal.any()`: <https://github.com/nodejs/node/issues/54614>, <https://github.com/nodejs/node/issues/62363>, <https://github.com/nodejs/node/pull/62367>, <https://github.com/nodejs/node/issues/64476>

Lacunas:

- o README do js-genai não diz a precedência entre as opções do construtor e as variáveis de ambiente, então valeu o código da versão instalada;
- da página do CWE-59 (Improper Link Resolution Before File Access) só saiu o título, e o CWE-377 (Insecure Temporary File) está marcado DEPRECATED. A base da tarefa 5 é a flag `wx` do Node;
- a versão do Node que traz a correção do `AbortSignal.any()` não foi reconferida.

## Verificação (worktree sobre `2e2649f4e`, sem commit)

- Vermelho e verde de cada tarefa: na tabela Feito.
  - Nas tarefas delegadas, a sessão principal conferiu o vermelho. Para isso, restaurou as fontes do HEAD ou, na tarefa 11, semeou um defeito.
  - Ela desfez a troca antes do verde.
- Rodada VT depois das tarefas 7 a 10: 71 arquivos e 734 testes passaram, com 4 arquivos e 41 testes pulados.
- `npx tsc --noEmit` na raiz: exit 0 depois das tarefas 7 a 10, 11 e 12, e de novo depois do ajuste da tarefa 9.
- `npx biome check --write` nos arquivos alterados: nenhum achado restante.
- `doces.py --base HEAD` (doces-ou-travessuras): exit 1, com uma TRAVESSURA mantida (Log de decisões) e nenhum achado nos testes.
- Gate único (tarefa 14): o `gate-runner` (sonnet-5-5) rodou no HEAD `2e2649f4e`, com a árvore sem commit (scratch `/tmp/soteiros-gate.BikzFo`). Todos os checks saíram com exit 0. Os `EXIT=0` executados estão no transcript do gate-runner, copiado para `gate-runner.transcript.jsonl` no scratch: linhas 7 (build), 9 (check), 11 (`test.sh`), 20 (estrutura), 22 (cobertura) e 24 (diff-cover).
  - `npm run build` (6 s) e `npm run check` (29 s). O Biome não aplicou correção, e nenhum arquivo rastreado mudou.
  - `TMPDIR=/tmp ./test.sh` (344 s), sem falha em nenhum pacote:
    - ai: 2695 testes (892 pulados);
    - coding-agent: 14444 (56 pulados);
    - agent: 170; chord: 5590;
    - verdes também: durable, env, evals, mcp, schema, telemetry e os `node:test` de scripts e do coding-agent.
    - O load foi de cerca de 10 para cerca de 30 durante o `test.sh`, e os testes de tempo do coding-agent não falharam.
  - `structure_changed.py`: 48 arquivos alterados, 0 problemas.
  - Cobertura v8 da suíte do `packages/ai` (2695 testes, 0 falhas) nos 19 arquivos-fonte alterados. O `diff-cover --compare-branch=origin/main --include-untracked --fail-under 80` deu 99% das linhas alteradas: 135 linhas, 1 sem cobertura.
- Lacunas de cobertura que ficam:
  - `src/cli.ts:71` (`saveAuthFile(AUTH_FILE, auth)`) é a única linha alterada sem cobertura. O `cli.ts` roda `main()` ao ser importado e já tinha 0% antes. A lógica movida está em `auth-file.ts`, com 100% de linhas e ramos.
  - Contando o arquivo inteiro, dois ficam abaixo de 80%: `cli.ts` (0%) e `providers/radius/radius.ts` (74,28%). Nos dois, o plano mudou pouco: uma chamada no `cli.ts`, e no `radius.ts` uma condição do filtro de modelos restaurados, que o teste da tarefa 4 cobre. O AGENTS.md mede a cobertura no diff e não exige cobertura retroativa.
  - O diff-cover não lista `radius.ts`, `text.ts` nem `retry-and-timeouts.ts`, porque as linhas alteradas deles não têm entrada própria no relatório v8. No `radius.ts` é a continuação de uma expressão (`:53`, dentro do predicado de `:52`, que rodou 11 vezes). No `text.ts`, um encadeamento de `.replace`. No `retry-and-timeouts.ts`, só um import e remoções. O comportamento novo de `radius.ts` e `text.ts` tem os testes vermelho/verde das tarefas 4 e 6.
- Revisão do plano (tarefa 15): o `plan-reviewer` (sonnet-5-5, high) deu `PLAN_REVIEW: complete`, sem achado de severidade média ou alta. Os dois achados baixos não pedem mudança nesta rodada:
  - `extractRetryAfterMs` com `retry-after: -5`, que já está em Não feito;
  - a condição de `radius.ts:53` sem linha própria no relatório v8. O teste da tarefa 4 cobre o comportamento.
  - O revisor relatou `DOCE` no `doces.py --base HEAD`. Rodado de novo pela sessão principal depois da revisão, o mesmo comando deu a TRAVESSURA de `telemetry.ts:239` (exit 1), que este registro mantém como falso positivo (Log de decisões).
- Não rodam antes de um commit: o `scripts/ci/run-static.sh`, que compara `BASE..HEAD`, e o `bench-pr`.
- Antes dos commits (tarefa 16), ainda na árvore sem commit:
  - `git fetch`: o `origin/main` continuava em `2e2649f4e`, então não houve integração.
  - `npm --prefix apps/p2 run check`, que o pre-commit roda quando o commit tem `packages/*`: exit 0, sem correção do Biome.
  - `bash scripts/check-leaks.sh --tree`: exit 1. Nos arquivos deste plano havia dois achados: o `URI` do gitleaks em `radius-gateway-url.test.ts:65` (URL com usuário e senha) e o scan de identificadores neste registro (um caminho de HOME na linha da tarefa 12). O gitleaks rodado só sobre uma cópia dos 48 arquivos achou também um `generic-api-key` em `jwt-and-oauth-validation.test.ts:251` (um `refresh_token=` com valor alfanumérico). Os outros achados ficam fora do plano: arquivos rastreados que já estavam no `main` e artefatos ignorados (`dist/`, `target/`).
  - Depois das trocas (Log de decisões): gitleaks e trufflehog limpos na árvore, nenhum achado de identificador nos 48 arquivos e `no leaks found` no gitleaks sobre a cópia. Os dois testes alterados passam (39 de 39 sob VT). O caso do JWT segue vermelho com a fonte do HEAD (3 de 3), e a asserção do Radius falha quando a mensagem repete o gateway (mutação desfeita).
- O gate do head commitado roda depois dos commits: `npm run build`, `scripts/ci/local.sh` (com o `run-static.sh`), `bench/run.py affects` e `TMPDIR=/tmp ./test.sh`. Este registro entra no commit da tarefa 13 e não pode citar o próprio head, então o resultado vai para o corpo do PR.

## Surpresas

- Tarefa 4: o teste novo do worker chamava `provider.getAllModels()`, que é opcional no contrato `Provider`, e o `tsc` falhou (TS2722). O teste passou a usar `models.getAllModels("radius")`, como `model-types.test.ts:131`. A asserção é a mesma, e o runtime delega ao `getAllModels` do provider.
- Tarefa 4: o p2 aceita `127.0.0.0/8` na própria validação (`apps/p2/src/runtime/radius/radius-config.ts`), mas o `@nycode/ai` só aceita os três nomes (D6). Um gateway `http://127.0.0.2` passa no p2 e é recusado no OAuth. Nenhum app ou teste usa outro endereço 127.x (`rg` em `apps/p2`, `apps/p3`, `apps/p4`).
- Tarefa 8: os testes do Copilot não couberam em `github-copilot-oauth.test.ts`, que tinha 791 linhas (o limite de 800 vale para todo arquivo alterado). Os helpers do login foram movidos sem mudança para `github-copilot-test-support.ts`. Os casos novos foram para `github-copilot-rate-limit-retry.test.ts`, e o arquivo antigo caiu para 709 linhas, sem nenhum teste alterado. O diretório ficou com 7 arquivos de código, o limite.
- Tarefa 8: o plano dizia que o `extractRetryAfterMs` (`retry.ts:325-348`) já recusava negativos. Ele recusa `retry-after-ms` negativo, mas `retry-after: "-5"` falha a regex de números e cai no `Date.parse`, que no V8 lê `"-5"` como uma data de 2001. O resultado é espera 0: `extractRetryAfterMs(undefined, { "retry-after": "-5" })` devolveu `0` (também com `"-5.5"`), então o `retryAssistantCall` tenta de novo na hora. Ficou fora do escopo aprovado e vai para "Não feito" com a correção proposta.
- Tarefa 12: o AC14 manda tirar todo `AWS_*`, mas o `./test.sh:63` define `AWS_EC2_METADATA_DISABLED=true`, para que o SDK da AWS nunca consulte o endpoint de metadados do EC2 (IMDS). Tirá-la enfraqueceria o isolamento no gate. O helper a mantém, como as duas `NYCODE_*` isentas, porque ela não é credencial.
- Tarefa 12: os dois `vitest.config.ts` e o `vitest.base.ts` ficam fora do `includes` do `biome.json` e do `include` do `tsconfig.json` raiz. O base só entra pelos testes que o importam. Para o type check dos configs, a sessão principal usou um `tsconfig` temporário que estende o raiz e inclui os três arquivos: `tsc` saiu com 0, e o arquivo foi apagado.
- Tarefa 13: ao escrever este registro, a sessão principal viu que o `String(error)` da tarefa 9 regredia um caso que o HEAD tratava.
  - Com um objeto de protótipo nulo, o `JSON.stringify` do HEAD devolvia o JSON.
  - O `String()` lança `TypeError: Cannot convert object to primitive value` dentro do catch, e o stream ficava aberto, como antes acontecia com o BigInt.
  - A tarefa 9 passou a usar o `safeJsonStringify`, com teste vermelho antes (Log de decisões).

## Log de decisões

- D1 a D8 seguiram o plano, com uma diferença no D7.
  - A tarefa 8 criou dois arquivos de teste fora da lista do D7: `github-copilot-test-support.ts` e `github-copilot-rate-limit-retry.test.ts`.
  - O motivo: o teste do Copilot não cabia no limite de 800 linhas (Surpresas).
  - O diretório `test/auth/oauth/device-code` ficou com 7 arquivos de código, o limite.
- A1 ⚠, oferecida para veto: workers, gate e revisão rodam em subagentes Claude (`anthropic/claude-sonnet-5-5`).
  - Isso contraria a memória `no-claude-subagents` (2026-12-03).
  - As políticas de roteamento de 2026-12-08 só listam modelos Claude.
- A3, A4 e A5 ⚠ foram tomadas por bypass, sem resposta do dono. Foram validadas nas tarefas 4, 3 e 12.
- Tarefa 9: `safeJsonStringify(error)` em vez do `String(error)` do plano.
  - O `String()` lança com um objeto de protótipo nulo, que o `JSON.stringify` do HEAD formatava (`'{"code":7}'`). A troca do plano criaria uma regressão.
  - O `safeJsonStringify` já é o caminho do Mistral e do `normalizeProviderError`. Ele cobre o BigInt e o objeto cíclico do AC10 e mantém o JSON de um objeto simples.
  - Com isso, caiu a perda de detalhe que o plano aceitava (o objeto simples virando `[object Object]`). Só o objeto cíclico fica assim.
- Tarefa 10: dois adaptadores além dos 5 do plano, "counter factory throws" e "reading metrics throws", para cobrir o fallback de instrumentos no-op. Um teste próprio dos contadores entrou no lugar de um `expect` condicional.
- Tarefa 12:
  - o `AWS_EC2_METADATA_DISABLED` fica, contra a letra do AC14 (Surpresas);
  - o helper compartilhado também passa a tirar `*_TOKEN`, `AWS_*` e `GOOGLE_APPLICATION_CREDENTIALS` no coding-agent. O plano aceitou esse risco porque o `./test.sh` já roda com ambiente vazio.
- Testes que a sessão principal mudou depois do worker, e o motivo:
  - tarefa 4: `models.getAllModels("radius")` no lugar de `provider.getAllModels()`, que é opcional no contrato `Provider` (TS2722). A asserção é a mesma;
  - tarefa 5: um cast `as unknown as` virou anotação de tipo, porque o cast duplo desliga a checagem de tipo;
  - tarefa 6: um laço virou `it.each`, para cada caso aparecer separado;
  - tarefa 7: o pathname passou a ser comparado por igualdade exata. Assim o teste separa o caminho da Gemini API (`/v1/models/…`) do caminho do Vertex (`/v1/publishers/google/models/…`), que termina igual;
  - tarefa 8: entrou a linha `"1e306"` na tabela do parser. Segundos vezes 1000 estouram para infinito e devem dar `undefined`;
  - tarefa 9: o caso do BigInt virou um `it.each` de 4 valores lançados (ver acima);
  - tarefa 10: um teste próprio dos contadores (`["nycode.ai.tokens" ×4, "nycode.ai.cost"]`) substituiu um `expect` dentro de um `if`, que podia nunca rodar;
  - tarefa 11: o helper `nodeSha256`, de um só uso, foi posto em linha (regra do AGENTS.md);
  - tarefa 12 (fonte, não teste): o comentário do `vitest.base.ts` foi movido para cima do `isCredential` e quebrado em linhas.
- TRAVESSURA mantida: `packages/ai/src/telemetry.ts:239`, "branch on test literal(s) ['pending'] returning test literal(s) ['input']". É falso positivo:
  - o mesmo `if` está em `HEAD:telemetry.ts:199`;
  - o esquema das métricas diz "pending and deferred polls are excluded" (`telemetry.ts:85,100`);
  - a tarefa 10 só o reindentou dentro do `try`/`finally`.
- Pesquisa da tarefa 13: as fontes primárias foram relidas direto, sem Perplexity (seção Pesquisa).
- Entrega (tarefa 16):
  - Autorização: à proposta "commita só os arquivos deste plano; roda o gate no head exato (run-static, affects); abre o PR sem merge", o dono respondeu "continuar", e depois "continue". A A1 não teve veto. O merge fica com o dono.
  - Um commit por tarefa, de 2 a 13. As leituras com teto do OAuth do Radius (tarefa 3) entram no commit da tarefa 4, porque as duas tarefas mexem em `auth/oauth/radius.ts` e `radius-oauth.test.ts`.
  - Sem rodada de `bench-pr` e sem dispensa: o dono não liberou rodadas do Nycode, e o PR muda o comportamento dos provedores. O veredito do `affects` vai para o corpo do PR, e o PR não fica pronto para merge sem o `bench-pr` em `success`.
  - README da raiz revisto: não fala de Radius, Retry-After, redação, Vertex nem `auth.json`, e nada ficou velho. A regra do Radius está no `packages/ai/README.md` (tarefa 4).
  - Testes mudados por causa do scan de vazamento, sem perder força:
    - `radius-gateway-url.test.ts`: a URL com credenciais passou a usar a senha `pw`, a mesma do caso de `isSecureRadiusUrl`. A asserção agora exige a mensagem exata da regra: `toThrow(new Error(RULE))`, que no vitest 4.1.12 compara por `equals`. Antes ela só conferia que a senha não aparecia; agora nem o host nem as credenciais podem aparecer, e saiu o `expect` dentro do `catch`;
    - `jwt-and-oauth-validation.test.ts`: o valor do `refresh_token=` virou `leak_f`, no padrão `leak_*` do arquivo;
    - este registro: o caminho de HOME na linha da tarefa 12 virou descrição.

## Resultados

- Todas as tarefas de código (2 a 12) terminaram com teste vermelho antes e verde depois, e o gate único passou (Verificação).
- Critérios de aceitação:
  - AC1 a AC13: atendidos.
  - AC14: atendido, com a isenção do `AWS_EC2_METADATA_DISABLED` (Surpresas, tarefa 12).
  - AC15: atendido por este registro e pelo `[Unreleased]` do `packages/ai/CHANGELOG.md`.
  - AC16: build, check, `./test.sh` e estrutura saíram com exit 0, e a cobertura das linhas alteradas é 99%. Pela letra do AC, que mede o arquivo inteiro, `cli.ts` (0%) e `radius.ts` (74,28%) ficam abaixo de 80%. A causa é código anterior ao plano (Verificação).
- Scorecard soteiros do `packages/ai` depois das mudanças:

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | lacuna | o CI testa só no Node 22 (a LTS ativa é a 26); o `@anthropic-ai/sdk` 1.x está pendente por política; a árvore transitiva não foi auditada |
| Arquitetura | lacuna menor | o parser de Retry-After tem um dono (`provider-retry.ts`), mas sobra a cópia do `extractRetryAfterMs` |
| Linguagem e idiomas | sem lacuna conhecida | `tsc` e Biome do `npm run check` com exit 0 |
| Erros e caminhos de falha | lacuna | `extractRetryAfterMs` com valor negativo; 529, 408 e jitter no `retry.ts`; timeouts do Bedrock; itens do Codex |
| Segurança | lacuna | três formas de chave ainda sem redação; corpos de erro OAuth sem teto em hosts fixos; os achados do coding-agent ficam fora do escopo |
| Dados e contratos | lacuna menor | eventos do `nycode-messages` validados; o `baseUrl` do models.dev no build segue sem validação |
| Desempenho | lacuna, sem medição | corpos de erro têm teto; o corpo de sucesso de imagem não tem (A4); a retenção do `AbortSignal.any()` é hipótese; nada foi medido nesta rodada |
| Observabilidade | lacuna menor | o adaptador está isolado (o MUST NOT throw da OTel), mas falta o SHOULD log (D4) |
| Testes e gates | lacuna | há testes de falha com vermelho/verde, KAT e vitest isolado; faltam testes de propriedade e um gate de cobertura TS no CI; há 8 `it.skip` sem dono |
| Entrega e cadeia de suprimentos | não avaliada | o escopo era o `packages/ai`; do CI só se viram a matriz de Node e o `run-static.sh` |
| Web UI | não se aplica | o pacote não tem interface |
| Documentação | sem lacuna conhecida | registro, CHANGELOG, README do Radius, AGENTS.md e MEMORY conferidos |

- Revisão final: `PLAN_REVIEW: complete` (Verificação).
- Tarefa 16: um commit por tarefa (2 a 13), gate no head commitado e PR aberto sem merge. Os SHAs, o resultado do gate e o link ficam no corpo do PR (Log de decisões, Entrega).
