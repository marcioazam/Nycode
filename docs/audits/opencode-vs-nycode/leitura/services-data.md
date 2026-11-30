# Leitura integral: services-data

OpenCode `fc31a485`. 6/6 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (1)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `services/data/script/deploy.ts:37-47` | \[S\] cada Worker recebe so os segredos que declara, em arquivo temporario 0600 removido no finally; falta de segredo falha antes do deploy. | C (R22): site, update, dados, arquivos |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `services/data/cloudflare.config.ts` | 43 | `})` | config de deploy do Worker de dados nas rotas | U | N |
| `services/data/og.config.ts` | 19 | `}))` | config do Worker privado de imagens Open Graph | U | N |
| `services/data/script/build.ts` | 101 | `console.log('data: built ${site.worker.n` | monta a arvore Build Output dos tres Workers de dados | U | N |
| `services/data/script/deploy.ts` | 49 | `}` | build e deploy dos Workers de dados com segredos por Worker | S | S |
| `services/data/stage.ts` | 22 | `}` | aceita so dev ou production como stage, sem fallback | S | N |
| `services/data/sync.config.ts` | 41 | `})` | config do Worker de sincronizacao e seus crons | U | N |
