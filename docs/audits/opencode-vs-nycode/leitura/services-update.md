# Leitura integral: services-update

OpenCode `fc31a485`. 6/6 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (9)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `services/update/src/index.ts:111-124` | \[S\] rollout gradual por IP: hash SHA-256 de canal:IP em uint32, corte = agora − duração × (hash+1)/2^32; IP ausente espera rollout completo. | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:195-210` | \[C\] consulta active=1 e minimum=1 em duas leituras com INDEXED BY nos índices parciais, evitando varredura do prefixo da PK. | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:223-245` | \[S\] piso de compatibilidade (minimum, semver) para canal latest: cliente abaixo do piso ou sem versão comparável recebe o build mínimo, mesmo em rollout. | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:47-48` | \[S,C\] cache de leituras D1 por isolate com TTL readTtl = 60\_000 ms; só resultados já resolvidos são guardados, falha não é cacheada (próxima request tenta D1 de novo). | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:98-101` | \[S\] falha de D1 vira 503 JSON com Retry-After: 60 em vez de exceção 1101. | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:~458-483` | \[S\] cachedRead limita o cache a 1.000 entradas: expira as vencidas e, se ainda cheio, remove a mais antiga (chaves vêm do caller). | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:~530-560` | \[S\] verifyGitHub + validGitHubClaims: JWT OIDC do GitHub com issuer, audience, repo/owner ids fixos, workflow release.yml@ref e environment release. | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:~560-580` | \[S\] allowedChannels: push em dev publica só dev; dev com workflow\_dispatch libera latest; beta só beta. | C (R22): site, update, dados, arquivos |
| `services/update/src/index.ts:~60-70` | \[S\] verifyAccess: rotas /admin exigem JWT do Cloudflare Access (issuer/audience), e mutações não-GET são logadas. | C (R22): site, update, dados, arquivos |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `services/update/migrations/0001_artifact.sql` | 14 | `WHERE active = 1;` | cria tabela artifact e índice único de ativo por canal | S | N |
| `services/update/migrations/0002_artifact_time_created.sql` | 3 | `UPDATE artifact SET time_created = time_` | adiciona time\_created para ordenar histórico de rollout | U | N |
| `services/update/migrations/0003_artifact_minimum.sql` | 5 | `WHERE minimum = 1;` | adiciona flag minimum com índice único por canal | U | N |
| `services/update/migrations/0004_channel_rollout.sql` | 4 | `);` | tabela de duração de rollout por canal | U | N |
| `services/update/migrations/0005_artifact_rollout.sql` | 2 | `ON artifact (channel, name, distribution` | índice de histórico para consulta de rollout | U | N |
| `services/update/src/index.ts` | 710 | `}` | Worker de atualização: rollout, pisos, publicação OIDC, admin | S | S |
