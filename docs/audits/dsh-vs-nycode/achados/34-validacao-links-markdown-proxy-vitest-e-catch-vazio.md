# Achado 34: Validação de links/âncoras Markdown em `check-refs.py`, limpeza de `*_PROXY` no Vitest e catraca AST de `catch` vazio

## O que o `dsh` faz

Na camada de scripts de verificação e higiene de testes (`scripts/`), o `dsh` implementa três guardas estáticos/offline leves que fecham lacunas concretas:

1. **Resolução de links relativos e âncoras `#heading` em Markdown (`scripts/verify-md-links.ts:110-148,215-238`)**: valida que todo link relativo `[texto](alvo.md#fragmento)` aponta para arquivo existente e que `#fragmento` (inclusive `#ancora` no mesmo arquivo) bate com o slug GitHub exato do título renderizado (com sufixos `-1`, `-2` em títulos repetidos) ou `<a id="...">`:

   ```ts
   // scripts/verify-md-links.ts:110-112,128-141
   export function githubSlug(heading: string): string {
     return heading.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replaceAll(' ', '-')
   }
   // ... sufixos -1, -2 para colisões em documentAnchors() ...
   ```

2. **Remoção de variáveis de proxy do ambiente em execuções diretas do Vitest (`scripts/test-proxy-environment.ts:28-63`)**: limpa `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `NO_PROXY` (maiúsculas e minúsculas) e `NODE_USE_ENV_PROXY` no boot de todo processo Vitest, evitando que um proxy corporativo ou local (`Clash`/`squid`) intercepte servidores de fixture em loopback ou contamine asserções sobre herança de ambiente.
3. **Catraca AST para blocos `catch` vazios (`scripts/verify-empty-catch.ts:72-140,186-195`)**: percorre o AST TypeScript (`ts.isCatchClause`) exigindo que qualquer `catch` vazio em código novo: (a) nomeie o erro descartado (`!names.some(name => name !== '_')`), (b) tenha comentário adjacente explicando por que a falha é ignorada (`hasReason`), e (c) envolva um `try` de instrução única (`nonEmptyStatements(node.parent.tryBlock).length === 1`), impedindo blocos `try { a(); b(); c(); } catch {}` largos que engolem bugs não relacionados, com baseline decrescente para código legado.

*(Nota complementar conectada ao Achado [02](02-sandbox-os-bwrap-landlock-seatbelt.md): `scripts/prepare-ci-bubblewrap.sh:36-40` e `.github/workflows/sandbox.yml:84-116` documentam dois cuidados práticos para quando o sandbox `bwrap` entrar no CI do `nycode` em Ubuntu 24.04 — destravar `kernel.apparmor_restrict_unprivileged_userns=0` e exigir contagem explícita de testes executados para que auto-skip nunca produza falso verde, mantendo todas as regras de SHA-pinning de 40 hex de `scripts/ci/run-security.sh:28-58`.)*

## Como o `nycode` faz hoje

1. **`scripts/check-refs.py:34-52,119-153`**: verifica referências a `skills/<name>/`, `agent: "<name>"` e `${NYCODE_RESOURCES}/...` em `packages/coding-agent/resources`, `extensions`, `scripts/harness` e `docs`, **mas não verifica links Markdown relativos `[texto](caminho.md#ancora)` nem âncoras `#heading`**. Se uma skill, regra ou doc apontar para um arquivo `.md` renomeado ou seção inexistente, `check-refs.py` retorna `0`.
2. **`packages/coding-agent/vitest.config.ts:24-28`**: quando alguém roda `npx vitest` diretamente fora de `./test.sh` (que usa `env -i`), o loop limpa `NYCODE_*` e `_(API_KEY|AUTH_TOKEN|OAUTH_TOKEN)$`, **mas mantém `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `NO_PROXY` e `NODE_USE_ENV_PROXY` intactos em `process.env`**.
3. **`biome.json:3-45` e `scripts/check-ts-relative-imports.mjs:52-99`**: o `nycode` já possui infraestrutura rápida `typescript/unstable/sync` (`new API`) em `npm run check`, porém não bloqueia blocos `try { ... múltiplas chamadas ... } catch {}` vazios sem justificativa.

## Diferença concreta

1. **Integridade de links no harness**: `dsh` valida arquivo + `#slug` em Markdown; `nycode` valida apenas menções a skills, agentes e diretórios de recursos embarcados.
2. **Hermetismo do Vitest direto contra proxies**: `./test.sh` limpa tudo via `env -i`, mas `vitest.config.ts` direto limpa chaves de API sem limpar `*_PROXY` — lacuna que cresce assim que o Achado [26](26-politica-proxy-http-loopback-all-proxy.md) ampliar o suporte a `ALL_PROXY`.
3. **Supressão acidental de exceções**: `dsh` restringe `catch` vazio a `try` de 1 statement com nome e comentário; `nycode` permite `catch {}` amplo silencioso.
4. **Escopo estrito**: todos os demais ~95 scripts de governança Cordis/Typert/Web/i18n EN-ZH/ProjectV2 do `dsh` permanecem **rejeitados** ([rejeitados.md#c11](../rejeitados.md#c11-auto-modificação-de-runtime-plugin_manager-e-cordis--runner) e [rejeitados.md#c15](../rejeitados.md#c15-superfícies-acp-sdk-json-rpc-python-sdk-desktop-electron-web-ui-e-typert)).

## Classificação

**Classe A** — Higiene estática de repositório e hermetismo de suíte de testes; `0` tokens e `0` impacto no runtime ou comportamento do modelo.

## Benefício esperado

- Impede instruções quebradas (`[regra](arquivo.md#secao)` inexistente) em `AGENTS.md`, `.nycode/`, `resources/` e `docs/`.
- Garante que `npx vitest` direto tenha o mesmo isolamento contra proxies ambientes que `./test.sh`.
- Elimina novos blocos `try { ... } catch {}` largos e mudos em código novo do `nycode`.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: `< 150 ms` adicionais em `npm run check` (`check-refs.py` em Python puro + passe AST sobre `typescript/unstable/sync`).
- **Manutenção**: baixa (extensão direta de `scripts/check-refs.py`, 4 linhas em `vitest.config.ts` e 1 script curto nos moldes de `scripts/check-ts-relative-imports.mjs`).

## Riscos e modos de falha

- Blocos fenced e código inline em Markdown contêm exemplos sintéticos como `[x](y.md)` e `[texto](caminho.md#ancora)` que não são links reais: o parser em `check-refs.py` deve ignorar blocos fenced e spans inline entre crases antes de resolver links relativos, respeitando `SKIP_PREFIX` e `scripts/refs-allow.txt`.
- Para `NODE_USE_ENV_PROXY` já lido pelo binário Node antes do `vitest.config.ts`, propagar a deleção garante que workers filhos spawned pelo Vitest nasçam sem a flag.

## Licença

Código de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Implementação nativa na infraestrutura Python/Node já existente no `nycode`.

## Proposta para o `nycode`

1. **Links e âncoras em `scripts/check-refs.py`**: adicionar extração de links relativos Markdown (ignorando blocos fenced e crases inline) e cálculo de `github_slug` + sufixos `-1`, `-2` + `<a id="...">` para arquivos escaneados (`packages/coding-agent/resources`, `.nycode`, `AGENTS.md`, `docs`), reportando `missing link` / `missing anchor`.
2. **Limpeza de proxy em `packages/coding-agent/vitest.config.ts:24-28` (e `vitest.base.ts`)**: incluir `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, `NO_PROXY` (maiúsculas/minúsculas) e `NODE_USE_ENV_PROXY` na remoção de variáveis ambientes herdadas quando `NYCODE_TEST_LIVE` não estiver ativo.
3. **Gate de `catch` vazio (`scripts/check-empty-catch.mjs`)**: reutilizar `typescript/unstable/sync` (`scripts/check-ts-relative-imports.mjs:52-99`) para sinalizar `catch` vazio sem variável nomeada, sem comentário ou com `try` > 1 statement em arquivos novos/alterados (com baseline somente-decrescente para ocorrências upstream pré-existentes).

## Testes necessários

- Estender `scripts/test_check_refs.py` cobrindo links relativos válidos, arquivo ausente, `#heading` válido, colisão `#heading-1`, link dentro de bloco de código ignorado e entradas opcionais.
- Teste unitário `node:test` para `scripts/check-empty-catch.mjs` cobrindo `unnamed`, `unexplained`, `wide-try` e baseline decrescente.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e `./test.sh`.

## Critérios de aceite e rollback

- **Aceite**: `python3 scripts/check-refs.py`, `npm run check` e `./test.sh` verdes com zero links/âncoras quebrados nos arquivos escaneados e cobertura >= 80% no diff.
- **Rollback**: reverter os commits correspondentes em `scripts/` e `vitest.config.ts` sem qualquer efeito sobre binários publicados ou sessões salvas.

## Prioridade

**Média (Classe A)** — Baixíssimo esforço (especialmente os itens 1 e 2) e ganho imediato de higiene determinística no harness.
