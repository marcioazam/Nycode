# Leitura integral: raiz

OpenCode `fc31a485`. 93/93 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (31)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `.github/release/cloudflare-token.sh:44-107` | \[S\] Credenciais AWS e tokens passam pelo stdin do curl, nunca em argv; o token é validado, mascarado com ::add-mask:: e exposto só como output step-scoped. | C: CI e release do OC |
| `.github/release/deploy-data.sh:38-48` | \[S\] trava de alvo: recusa qualquer arquivo fora de uma lista fixa do artefato antes de usar o token, e compara cada config com targets/\<modo\>/\*.json. | C: CI e release do OC |
| `.github/release/deploy-data.sh:38-86` | \[S\] O artefato é tratado como não confiável: arquivos inesperados são rejeitados, configs precisam ser idênticas aos alvos pinados e cada Worker recebe apenas seus segredos declarados. | C: CI e release do OC |
| `.github/release/deploy-data.sh:74-78` | \[S\] segredos por Worker: cada Worker recebe só os segredos do seu config, em arquivos 0600 (umask 077) removidos por trap. | C: CI e release do OC |
| `.github/release/deploy-files.sh:30-43` | \[S\] Somente SHA256SUMS e index.js são aceitos no artefato; nome, rota, bucket e stage vêm de um wrangler.json pinado, não do conteúdo construído. | C: CI e release do OC |
| `.github/release/deploy-legacy.sh:29-59` | \[S\] Rejeita arquivos inesperados, exige igualdade exata das configs pinadas e passa segredos por arquivo em vez de argv antes de implantar. | C: CI e release do OC |
| `.github/release/deploy-site.sh:30-55` | \[S\] Código e assets são mutáveis, mas root/worker config precisam ser byte-equivalentes aos alvos pinados antes de usar o token de deploy. | C: CI e release do OC |
| `.github/release/deploy-update.sh:25-38` | \[S\] O bundle pode mudar livremente, enquanto nome, rotas, domínio, banco D1 e stream são fixos no wrangler.json pinado de produção. | C: CI e release do OC |
| `.github/release/import-certificate.sh:3-14` | \[S\] Certificado é escrito com umask 077, removido por trap, importado numa keychain temporária com senha aleatória e a variável original é apagada. | C: CI e release do OC |
| `.github/release/lib.sh:146-152` | \[S\] expect\_json exige igualdade exata entre configuração resolvida do artefato e alvo pinado antes de qualquer deploy, bloqueando redirecionamento por conteúdo construído. | C: CI e release do OC |
| `.github/release/lib.sh:74-128` | \[S\] Uploads confirmam tamanho no destino e repetem até 3 vezes com backoff; o registro no update server repete só 5xx porque a mesma requisição é idempotente. | C: CI e release do OC |
| `.github/release/publish-npm.sh:29-59` | \[S\] Pacotes são admitidos por lista fechada, versão exata, publishConfig restrita e ausência de install scripts; plataformas macOS/Windows precisam vir assinadas e o registry é fixado em npmjs.org. | C: CI e release do OC |
| `.github/release/publish-npm.sh:71-89` | \[L\] Wrappers npm só são publicados depois que todos os pacotes dependentes aparecem no registry (até 180 tentativas de 10s), evitando instalações quebradas por ordem de propagação. | C: CI e release do OC |
| `.github/release/verify-artifacts.sh:23-43` | \[S\] Cada artefato precisa ter checksums internos válidos, exatamente os arquivos listados e digest do manifesto igual ao informado pelo job de build, ligando bytes à origem. | C: CI e release do OC |
| `.github/release/with-secrets.sh:5-21` | \[S\] Busca somente segredos nomeados, mascara cada linha no GitHub Actions, remove credenciais AWS do ambiente e executa o comando com exposição mínima. | C: CI e release do OC |
| `.opencode/tool/github-pr-search.ts:24-63` | \[T,X\] Ferramenta customizada restringe a busca ao repositório/PRs abertos, usa schema com limit default 10 e offset paginado, e devolve só título+URL em texto compacto. | C: config de agente do próprio repositório OC (vetada em fontes.md) |
| `nix/opencode.nix:48-50` | \[M,C\] O build Nix fixa MODELS\_DEV\_API\_JSON local e define OPENCODE\_DISABLE\_MODELS\_FETCH=true, tornando o catálogo de modelos reproduzível e evitando fetch em runtime. | C: empacotamento |
| `script/github/close-issues.ts:165-185` | \[S\] antes de fechar issue, recarrega o estado vivo (comentarios e timeline) e pula se houve reabertura, PR aberto, time ou autor como ultimo humano. Linhas aproximadas. | C: scripts de build do OC |
| `script/github/close-prs.ts:118-130` | \[S\] dry-run e o padrao: so comenta e fecha PR com --execute, e recusa --execute com --dry-run; o limite --max-close corta a lista. Linhas aproximadas. | C: scripts de build do OC |
| `script/github/close-prs.ts:262-290` | \[L\] githubRequest reexecuta 403, 429 e 5xx ate 10 vezes, espera retry-after ou reset de rate limit, 300 s para limite secundario e backoff de 10 s dobrando. Linhas aproximadas. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-chained-type-assertions.ts:1-77` | \[T\] regra lint: proibe cadeias de asserções de tipo (as, \<T\>) que nao sejam so const. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-known-value-widening.ts:1-415` | \[T\] regra lint: proibe alargar valor de tipo conhecido para unknown, dicionario aberto ou tipo anonimo, e checa argumentos de predicado. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-object-parameters.ts:1-83` | \[T\] regra lint: proibe o tipo object em parametros de funcao, resolvendo aliases. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-runtime-typeof.ts:1-77` | \[T\] regra lint: typeof em runtime so e aceito como probe de undefined ou em type guard; exige decodificar entrada na borda de I/O. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-unknown-parameters.ts:1-69` | \[T\] regra lint: proibe parametros unknown salvo cause e predicados de tipo; manda decodificar entrada na borda. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-unknown-returns.ts:1-82` | \[T\] regra lint: proibe retorno unknown ou Promise\<unknown\>, resolvendo aliases de tipo. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-unknown-type-aliases.ts:1-54` | \[T\] regra lint: proibe alias de tipo que esconde unknown, resolvendo cadeias de aliases. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-unsafe-dictionary-type.ts:1-154` | \[T\] regra lint: proibe Record/indice cujo valor e unknown, any, object, {} ou uniao que os contenha, inclusive via alias. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/no-widen-then-assert.ts:1-366` | \[T\] regra lint: proibe const que alarga tipo conhecido e depois volta a estreitar com asserção. | C: scripts de build do OC |
| `script/oxlint/anti-slop/rules/require-safety-comment-for-type-assertion.ts:1-131` | \[S\] regra lint: toda asserção de tipo (exceto as const) exige comentario SAFETY: com o invariante antes da asserção. | C: scripts de build do OC |
| `script/release.ts:133-140` | \[S\] revisao de release roda num agente com permissoes deny-by-default e allowlist (read, glob, grep, git e gh), sem escrita. | C: scripts de build do OC |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `.github/nix-hashes/publish.sh` | 66 | `echo "Updated pull request #$pr" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"` | Publica hashes Nix em PR automatizado restrito | U | N |
| `.github/nix-hashes/validate.sh` | 27 | `echo "$file: valid"` | Valida formato canônico dos hashes Nix | U | N |
| `.github/release/backfill-blockmaps.sh` | 53 | `done` | Recria blockmaps ausentes de instaladores publicados | U | N |
| `.github/release/blockmap.mjs` | 179 | `for (const file of process.argv.slice(2)) await blockmap(file)` | Gera blockmaps electron-updater sem dependências externas | U | N |
| `.github/release/cloudflare-token.sh` | 114 | `echo "::notice::Cloudflare token ready; expires $expires"` | Emite token Cloudflare curto e verificado com sigilo | U,S | S |
| `.github/release/deploy-data.sh` | 86 | `"$cf" deploy --prebuilt --mode "$mode" -` | script de deploy com alvos fixos e segredos por Worker | S | S |
| `.github/release/deploy-files.sh` | 43 | `"$wrangler" deploy --config wrangler.json --no-bundle` | Faz deploy do Worker de arquivos com alvo fixo | U,S | S |
| `.github/release/deploy-legacy.sh` | 59 | `$cf" deploy --prebuilt --mode "$mode" "${args[@]}` | Faz deploy do Worker legado com configuração fixa | U,S | S |
| `.github/release/deploy-site.sh` | 55 | `$cf" deploy --prebuilt --mode "$mode` | Faz deploy do site com configuração de destino fixa | U,S | S |
| `.github/release/deploy-update.sh` | 38 | `"$wrangler" deploy --config wrangler.json --no-bundle` | Faz deploy do Worker de atualização em produção | U,S | S |
| `.github/release/import-certificate.sh` | 14 | `security list-keychains -d user -s build.keychain $(security list-keychains -d user \| tr -d '"')` | Importa certificado Apple em keychain temporária | U,S | S |
| `.github/release/lib.sh` | 152 | `die "$3 in the artifact is not the pinned target ($2)"` | Centraliza helpers seguros de upload e publicação | U,S | S |
| `.github/release/plan-release.sh` | 79 | `} \| tee -a "$GITHUB_OUTPUT"` | Decide canal e versão do release por evento | U | N |
| `.github/release/publish-aur.sh` | 15 | `publish_update cli aur '{"package": "opencode-beta"}'` | Publica pacote beta no Arch User Repository | U | N |
| `.github/release/publish-cli.sh` | 23 | `fi` | Envia arquivos CLI e registra artefatos de atualização | U | N |
| `.github/release/publish-desktop.sh` | 37 | `publish_update desktop opencode "$(jq -n --argjson files "$files" --argjson manifests "$manifests" '{files: $files, manifests: $manifests}')"` | Publica builds desktop e manifests de atualização | U | N |
| `.github/release/publish-discord.sh` | 19 | `curl -fsS --retry 3 -H "Content-Type: application/json" -d "$payload" "$DISCORD_WEBHOOK"` | Anuncia release no Discord com notas truncadas | U | N |
| `.github/release/publish-docker.sh` | 10 | `skopeo copy --all "oci-archive:$image" "docker://ghcr.io/anomalyco/opencode:$OPENCODE_VERSION"` | Copia imagem OCI pré-construída para GHCR | U | N |
| `.github/release/publish-github-release.sh` | 21 | `gh release edit "$tag" --draft=false --latest=false` | Anexa artefatos e publica release GitHub draft | U | N |
| `.github/release/publish-homebrew.sh` | 17 | `publish_update cli homebrew '{"package": "anomalyco/tap/opencode-v2"}'` | Atualiza fórmula Homebrew usando chave deployment | U | N |
| `.github/release/publish-npm.sh` | 89 | `publish "$wrappers"` | Publica pacotes npm validados na ordem segura | U,S | S |
| `.github/release/publish-process-daemon.sh` | 19 | `done` | Publica pacotes npm do daemon process validados | U | N |
| `.github/release/publish-version-pr.sh` | 11 | `echo "::warning::Could not open the release PR. Open it by hand: gh pr create --base dev --head $branch"` | Abre PR dev com commit da release | U | N |
| `.github/release/render-aur.sh` | 80 | `cat "$aur/PKGBUILD" "$aur/.SRCINFO"` | Gera PKGBUILD e SRCINFO do AUR | U | N |
| `.github/release/render-homebrew.sh` | 47 | `cat "$tap/opencode-v2.rb"` | Gera fórmula Homebrew com hashes assinados | U | N |
| `.github/release/render-winget.sh` | 45 | `tail -n +1 "$out"/*/*` | Gera manifests WinGet para CLI e desktop | U | N |
| `.github/release/repack-windows.sh` | 13 | `done` | Reempacota binários Windows depois de assinados | U | N |
| `.github/release/sign-cli-macos.sh` | 28 | `done` | Assina e reempacota CLIs macOS | U,S | N |
| `.github/release/sign-desktop-macos.sh` | 88 | `done` | Assina, notariza e empacota aplicativo macOS | U,S | N |
| `.github/release/tag-release.sh` | 51 | `echo "sha=$(git rev-parse HEAD)" >> "$GITHUB_OUTPUT"` | Cria commit restrito e tag da release | U,S | N |
| `.github/release/unpack-windows.sh` | 17 | `done` | Desempacota artefatos Windows para assinatura | U | N |
| `.github/release/verify-artifacts.sh` | 43 | `done` | Verifica checksums, arquivos e digests de artefatos | U,S | S |
| `.github/release/verify-signatures-windows.sh` | 18 | `"` | Confirma assinatura Authenticode de executáveis Windows | U,S | N |
| `.github/release/with-secrets.sh` | 21 | `exec "$@"` | Injeta somente segredos nomeados e mascara linhas | U,S | S |
| `.github/release/write-checksums.sh` | 11 | `sha256 SHA256SUMS \| cut -c1-64` | Escreve manifesto SHA256SUMS e imprime digest | U,S | N |
| `.opencode/tool/github-pr-search.ts` | 64 | `})` | Define ferramenta customizada de busca em PRs | T,X | S |
| `flake.nix` | 72 | `}` | Define flake Nix, shells, overlays e pacotes | U | N |
| `nix/desktop.nix` | 168 | `})` | Empacota aplicativo desktop Electron via Nix | U | N |
| `nix/electron.nix` | 10 | `pkgs."electron_${major}-bin" or (throw "nixpkgs ${lib.version} carries no prebuilt electron ${major}: run 'nix flake update nixpkgs', or pin a major nixpkgs still carries")` | Escolhe Electron prebuilt pelo major pinado | U | N |
| `nix/node_modules.nix` | 87 | `}` | Produz node\_modules reproduzível com hash fixo | U | N |
| `nix/opencode.nix` | 133 | `})` | Compila e instala CLI opencode via Nix | U,M | S |
| `nix/scripts/canonicalize-node-modules.ts` | 101 | `}` | Reescreve links determinísticos do node\_modules Bun | U | N |
| `nix/scripts/normalize-bun-binaries.ts` | 130 | `}` | Normaliza links .bin dos pacotes instalados | U | N |
| `patches/install-korean-ime-fix.sh` | 120 | `echo "  $0"` | instalador shell que atualiza fork e recompila opencode | U | N |
| `script/check-greys.ts` | 170 | `}` | checa cinzas CSS contra escala compartilhada | U | N |
| `script/drive/shell-output.ts` | 88 | `)` | demo de saida de shell via opencode-drive | U | N |
| `script/drive/subagent-eviction.ts` | 153 | `)` | prova de subagente em background sobrevive a evicao | L | N |
| `script/format.ts` | 5 | `await $'bun run prettier --ignore-unknow` | formata arquivos com prettier | U | N |
| `script/generate.ts` | 9 | `await $'./script/format.ts'` | regenera protocol e site e formata | U | N |
| `script/github/close-issues.ts` | 203 | `}` | fecha issues antigas sem atividade de time, com checagem ao vivo | U,S | S |
| `script/github/close-prs.ts` | 393 | `})` | fecha PRs antigas com poucas reacoes positivas, dry-run por padrao | L,S | S |
| `script/lint-changed.ts` | 71 | `}` | roda oxlint so nos arquivos alterados do pacote | U | N |
| `script/native-arch.ts` | 102 | `}` | verifica arquitetura de binarios nativos embutidos | U | N |
| `script/oxlint/anti-slop/effect/index.ts` | 21 | `export default antiSlopEffectPlugin;` | agrupa regras oxlint para Effect | U | N |
| `script/oxlint/anti-slop/effect/rules/no-manual-effect-error-tag.ts` | 52 | `});` | regra: usar catchTag em vez de checar \_tag | T | N |
| `script/oxlint/anti-slop/effect/rules/no-manual-tag-comparison.ts` | 45 | `});` | regra: usar Match em vez de comparar \_tag | T | N |
| `script/oxlint/anti-slop/effect/rules/no-manual-tagged-construction.ts` | 37 | `});` | regra: construir tagged values pelo construtor existente | T | N |
| `script/oxlint/anti-slop/effect/rules/no-service-constructor-imports.ts` | 52 | `});` | regra: proibe importar make\<Servico\> de modulos locais em codigo de runtime | U | N |
| `script/oxlint/anti-slop/effect/rules/prefer-effect-match.ts` | 54 | `});` | regra: usar Match do Effect em vez de ternario literal encadeado | U | N |
| `script/oxlint/anti-slop/effect/shared/tagged-values.ts` | 97 | `};` | helpers que detectam comparacoes e construcao de \_tag | T | N |
| `script/oxlint/anti-slop/index.ts` | 47 | `export default antiSlopPlugin;` | agrupa as regras anti-slop no plugin oxlint | U | N |
| `script/oxlint/anti-slop/rules/no-array-filter-map.ts` | 28 | `});` | regra: evita pares filter e map consecutivos | U | N |
| `script/oxlint/anti-slop/rules/no-chained-type-assertions.ts` | 77 | `});` | regra: proibe cadeia de asserções de tipo | T | S |
| `script/oxlint/anti-slop/rules/no-conditional-empty-object-spread.ts` | 49 | `});` | regra: proibe spread condicional de objeto vazio | U | N |
| `script/oxlint/anti-slop/rules/no-known-value-widening.ts` | 415 | `});` | regra: proibe alargar tipo conhecido e perder evidencia | T | S |
| `script/oxlint/anti-slop/rules/no-module-mocking.ts` | 80 | `});` | regra: proibe mock de modulo em vitest e jest | U | N |
| `script/oxlint/anti-slop/rules/no-object-parameters.ts` | 83 | `});` | regra: proibe o tipo object em parametros | T | S |
| `script/oxlint/anti-slop/rules/no-reduce-accumulator-copy.ts` | 109 | `});` | lint: proibe copiar acumulador de reduce a cada iteracao | U | N |
| `script/oxlint/anti-slop/rules/no-reflect-apply.ts` | 28 | `});` | lint: proibe Reflect.apply | U | N |
| `script/oxlint/anti-slop/rules/no-reflect-get.ts` | 28 | `});` | lint: proibe Reflect.get | U | N |
| `script/oxlint/anti-slop/rules/no-runtime-typeof.ts` | 77 | `});` | lint: proibe typeof em runtime fora da borda de decodificacao | T | S |
| `script/oxlint/anti-slop/rules/no-shape-in-symbol-names.ts` | 46 | `});` | lint: proibe a substring shape em nomes de simbolos | U | N |
| `script/oxlint/anti-slop/rules/no-unknown-parameters.ts` | 69 | `});` | lint: proibe parametros unknown fora de cause e predicados | T | S |
| `script/oxlint/anti-slop/rules/no-unknown-returns.ts` | 82 | `});` | lint: proibe retorno unknown ou Promise de unknown | T | S |
| `script/oxlint/anti-slop/rules/no-unknown-type-aliases.ts` | 54 | `});` | lint: proibe alias de tipo que esconde unknown | T | S |
| `script/oxlint/anti-slop/rules/no-unsafe-dictionary-type.ts` | 154 | `});` | lint: proibe dicionario com valor unknown, any ou object | T | S |
| `script/oxlint/anti-slop/rules/no-widen-then-assert.ts` | 366 | `});` | lint: proibe alargar tipo e reestreitar com asserção | T | S |
| `script/oxlint/anti-slop/rules/require-readable-spacing.ts` | 47 | `};` | lint: exige linhas em branco entre grupos de declaracoes | U | N |
| `script/oxlint/anti-slop/rules/require-safety-comment-for-type-assertion.ts` | 131 | `});` | lint: exige comentario SAFETY antes de asserção de tipo | S | S |
| `script/oxlint/anti-slop/shared/array-method.ts` | 94 | `}` | helpers de reconhecimento de metodos de array | U | N |
| `script/oxlint/anti-slop/shared/dictionary-types.ts` | 515 | `}` | helpers que classificam tipos de dicionario inseguros | T | N |
| `script/oxlint/anti-slop/shared/function-parameters.ts` | 49 | `}` | helpers de anotacao de parametros de funcao | U | N |
| `script/oxlint/anti-slop/shared/lexical-type-parameters.ts` | 61 | `}` | coleta binders de tipo visiveis em um no | U | N |
| `script/oxlint/anti-slop/shared/reflect-method.ts` | 24 | `}` | helper que detecta chamada a metodo de Reflect global | U | N |
| `script/oxlint/anti-slop/shared/scope.ts` | 15 | `}` | resolve identificador pela cadeia de escopos | U | N |
| `script/oxlint/anti-slop/shared/type-alias-resolution.ts` | 250 | `}` | resolve aliases de tipo visiveis com sombreamento lexical | T | N |
| `script/pack.ts` | 45 | `}` | empacota pacotes npm na versao de build | U | N |
| `script/profile-typecheck-packages.ts` | 66 | `console.log('Turbo summary: ${path.relat` | tabela de tempo do typecheck por pacote via turbo | U | N |
| `script/profile-typecheck.ts` | 172 | `}` | perfila CPU, RAM e processos do typecheck no macOS | U | N |
| `script/release.ts` | 228 | `}` | gera notas de release e revisao publica via agente restrito | U,S | S |
| `script/sdk-docs.ts` | 343 | `}` | checa docs JSDoc e blocos do guia do SDK GUI | U | N |
| `script/upgrade-mcp-sdk.ts` | 313 | `}` | atualiza SDK MCP, reaplica patch e restaura arquivos em falha | U | N |
| `script/upgrade-opentui.ts` | 157 | `}` | atualiza versoes opentui nos package.json e checa bun.lock | U | N |
