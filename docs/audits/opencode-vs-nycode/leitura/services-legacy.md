# Leitura integral: services-legacy

OpenCode `fc31a485`. 5/5 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (2)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `services/legacy/src/api.ts:16-82` | \[S\] troca OIDC do GitHub Action por token de app: valida JWT (issuer e audience fixos, JWKS remoto) e emite token de instalacao restrito a repositoryIds ou repositoryNames; falha fechada com 403/404. | C (R22): site, update, dados, arquivos |
| `services/legacy/src/github.ts:3-16` | \[S\] valida a claim repository (owner/repo) e repository\_id numerico; rejeita claim ausente ou malformada. | C (R22): site, update, dados, arquivos |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `services/legacy/cloudflare.config.ts` | 31 | `})` | config de deploy do legado (hosts V1) | U | N |
| `services/legacy/src/api.ts` | 84 | `.all("*", (c) => c.text("Not Found", 404` | troca de token OIDC por token de app GitHub | X,S | S |
| `services/legacy/src/github.ts` | 16 | `}` | parse da claim repository do JWT | S | S |
| `services/legacy/src/index.ts` | 11 | `} satisfies ExportedHandler<Env>` | roteia hostnames legados para api ou share | U | N |
| `services/legacy/src/share.ts` | 171 | `.all("*", (c) => c.html(page, 410))` | tombstone opncd.ai: aceita share sem guardar, responde 410 | U | N |
