# Leitura integral: packages-data

OpenCode `fc31a485`. 109/109 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (5)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/data/app/src/component/agent-meta.tsx:11-20` | \[P\] FormatLinks publica \<link rel="alternate" type="text/markdown"\> e application/json — versões machine-readable do conteúdo para clientes/agentes. | C (R22): app de dados |
| `packages/data/app/src/lib/agent-formats.ts:465-503` | \[P\] Gera llms.txt e variantes .md/.json de cada página (home, lab, model, compare) com tabelas markdown e links, expondo os dados do site diretamente a agentes. | C (R22): app de dados |
| `packages/data/app/src/lib/language.ts:20-31` | \[P\] prefersMarkdown faz content negotiation por Accept (q-values de text/markdown vs text/html) para servir markdown a clientes/agentes que o pedem. | C (R22): app de dados |
| `packages/data/app/src/middleware.ts:34-141` | \[P\] Negociação de conteúdo por Accept: requests de agentes (Accept markdown) recebem versões .md/.json/llms.txt das páginas de dados, com redirect canônico e cache-control privado quando depende de headers — mecanismo de servir conteúdo otimizado para leitura por modelo. | C (R22): app de dados |
| `packages/data/core/src/database.ts:41-52` | \[L\] Cada request do cliente Drizzle tem AbortSignal.timeout de 60000 ms (DATABASE\_REQUEST\_TIMEOUT\_MS), para um upsert travado não segurar o passo por 30 min. | C (R22): app de dados |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/data/app/app.config.ts` | 5 | `}` | Config Nitro/SolidStart: preset cloudflare-module | U | N |
| `packages/data/app/script/build-og-worker.ts` | 49 | `}` | Build do OG Worker: bundle, Wasm e fontes TTF descomprimidas | U | N |
| `packages/data/app/src/app.tsx` | 37 | `}` | Raiz SolidStart: Router com providers i18n/meta e rotas | U | N |
| `packages/data/app/src/asset/fonts/OpenMono-OFL.txt` | 99 | `OTHER DEALINGS IN THE FONT SOFTWARE.` | Licença OFL da fonte OpenMono | U | N |
| `packages/data/app/src/component/agent-meta.tsx` | 40 | `export const openCodeOrganization = { "` | Meta tags: JSON-LD, links alternates markdown/json, Last-Modified | U,P | S |
| `packages/data/app/src/component/chart-data-table.tsx` | 28 | `}` | Tabela visualmente oculta equivalente a gráficos (a11y) | U | N |
| `packages/data/app/src/component/locale-links.tsx` | 17 | `}` | Links hreflang/canonical para alternância de idioma | U | N |
| `packages/data/app/src/component/model-compare-detail.tsx` | 1194 | `}` | Página de comparação de modelos com matriz, radar e seletor | U | N |
| `packages/data/app/src/component/not-found-meta.tsx` | 12 | `}` | Meta 404/503 e noindex para crawlers | U | N |
| `packages/data/app/src/component/pattern-ripple.tsx` | 97 | `}` | Efeito visual de ripple do cursor sobre padrões | U | N |
| `packages/data/app/src/component/period-toggle.tsx` | 27 | `}` | Toggle diário/semanal dos gráficos | U | N |
| `packages/data/app/src/component/product-lockup.tsx` | 38 | `}` | Lockup OpenCode Data com menu de logos | U | N |
| `packages/data/app/src/context/i18n.tsx` | 16 | `})` | Contexto i18n que traduz chaves por locale | U | N |
| `packages/data/app/src/context/language.tsx` | 66 | `})` | Provider de idioma: detecta locale e grava cookie | U | N |
| `packages/data/app/src/entry-client.tsx` | 7 | `mount(() => <StartClient />, root)` | Hidratação client-side do SolidStart | U | N |
| `packages/data/app/src/entry-server.tsx` | 52 | `)` | Handler SSR: html, preload de fonte e script de tema | U | N |
| `packages/data/app/src/i18n.ts` | 461 | `}` | Dicionários de tradução e função translate com plurais | U | N |
| `packages/data/app/src/lib/agent-formats.ts` | 671 | `}` | Gera markdown/JSON/llms.txt das páginas para agentes | P | S |
| `packages/data/app/src/lib/breakout.ts` | 24 | `}` | Seleciona modelo breakout para destaque na home | U | N |
| `packages/data/app/src/lib/chart-tooltip.ts` | 30 | `}` | Fecha tooltip de gráfico ao sair da tela ou tocar fora | U | N |
| `packages/data/app/src/lib/comparison-pages.ts` | 286 | `}` | Resolve famílias canônicas e ordena modelos comparáveis | U | N |
| `packages/data/app/src/lib/data-path.ts` | 57 | `}` | Parseia caminhos /data e formatos alternativos (.md/.json) | U | N |
| `packages/data/app/src/lib/flag.ts` | 6 | `}` | Lê feature flag do build via import.meta.env | U | N |
| `packages/data/app/src/lib/flags.ts` | 18 | `}` | Registry de flags do site data e resolução por stage | U | N |
| `packages/data/app/src/lib/format.ts` | 46 | `}` | Formatadores de tokens, preço, data e percentuais | U | N |
| `packages/data/app/src/lib/language.ts` | 76 | `}` | Rotas/URLs por locale e negociação de markdown | P | S |
| `packages/data/app/src/lib/locale.ts` | 253 | `}` | Lista de locales, tags, cookies e detecção por request | U | N |
| `packages/data/app/src/lib/methodology.ts` | 10 | `] as const satisfies readonly (readonly` | Lista de itens de metodologia traduzidos | U | N |
| `packages/data/app/src/lib/model-name.ts` | 20 | `}` | Nomes públicos e nomes anteriores de modelos stealth | U | N |
| `packages/data/app/src/lib/noindex.ts` | 27 | `}` | Headers noindex fora de produção e middleware | U | N |
| `packages/data/app/src/lib/page-data.public.ts` | 134 | `}` | Fallback dev: mapeia JSON público do site para HomePageData | U | N |
| `packages/data/app/src/lib/page-data.ts` | 202 | `}` | Loaders de dados das páginas home, lab, model e compare | U | N |
| `packages/data/app/src/lib/provider-icon.ts` | 18 | `}` | Mapeia lab para id de ícone de provider | U | N |
| `packages/data/app/src/lib/resource.cloudflare.ts` | 30 | `}` | Bindings Cloudflare: OG worker, assets e edge cache | U | N |
| `packages/data/app/src/lib/resource.node.ts` | 52 | `}` | Stand-in node para OG render e assets em dev/testes | U | N |
| `packages/data/app/src/lib/summaries.ts` | 51 | `}` | Gera resumos textuais localizados de cada página | U | N |
| `packages/data/app/src/middleware.ts` | 146 | `}` | Middleware Solid que serve formatos de agente (md/json/og/llms.txt) | U,P | S |
| `packages/data/app/src/og/card-data.ts` | 116 | `}` | Monta dados e URL/versionamento das imagens OG | U | N |
| `packages/data/app/src/og/card.ts` | 230 | `}` | Monta árvore Satori do card OG (layout e texto) | U | N |
| `packages/data/app/src/og/render-png.ts` | 36 | `}` | Renderiza card OG em PNG via Satori+resvg Wasm | U | N |
| `packages/data/app/src/og/response.ts` | 68 | `}` | Serve /og.png com cache edge e fallback de banner | U | N |
| `packages/data/app/src/og/worker.ts` | 40 | `}` | Worker privado que renderiza OG PNG via Service Binding | U | N |
| `packages/data/app/src/routes/[...404].tsx` | 18 | `}` | Página 404 do site de dados | U | N |
| `packages/data/app/src/routes/[lab]/[model].tsx` | 1499 | `}` | Página de modelo: hero, gráficos, peers, meta/OG/JSON-LD | U | N |
| `packages/data/app/src/routes/[lab]/index.tsx` | 1020 | `}` | Página de lab: hero, gráficos de uso, tabela de modelos | U | N |
| `packages/data/app/src/routes/api/health.ts` | 3 | `}` | Endpoint GET de health check | U | N |
| `packages/data/app/src/routes/breadcrumb-select.tsx` | 70 | `}` | Select de breadcrumb (lab/modelo) com navegação | U | N |
| `packages/data/app/src/routes/compare-cards.tsx` | 182 | `}` | Cartões de comparação de modelos e hrefs canônicos | U | N |
| `packages/data/app/src/routes/compare-radar.tsx` | 395 | `}` | Radar SVG de capacidades de modelos normalizadas | U | N |
| `packages/data/app/src/routes/compare-selector.tsx` | 83 | `}` | Seletor de dois modelos que navega para a página de comparação. | U | N |
| `packages/data/app/src/routes/compare/[firstFamily]/[secondFamily].tsx` | 48 | `}` | Resolve famílias do catálogo e renderiza a página de comparação. | U | N |
| `packages/data/app/src/routes/compare/[firstLab]/[firstModel]/[secondLab]/[secondModel].tsx` | 1 | `export { default } from "../../../../../` | Re-exporta o componente de detalhe de comparação de modelos. | U | N |
| `packages/data/app/src/routes/compare/index.tsx` | 604 | `}` | Página índice de comparação com seletor modal, categorias e cards. | U | N |
| `packages/data/app/src/routes/embed/[section].tsx` | 136 | `}` | Rota de embed iframe que desenha cards de compartilhamento em canvas. | U | N |
| `packages/data/app/src/routes/index.tsx` | 1880 | `}` | Página inicial do site de dados com gráficos, leaderboard e seções. | U | N |
| `packages/data/app/src/routes/model-catalog.ts` | 511 | `}` | Carrega e normaliza o catálogo de modelos com cache de 5 minutos. | U | N |
| `packages/data/app/src/routes/new-models.tsx` | 138 | `}` | Seção "New Models" com card de breakout e gráfico de uso diário. | U | N |
| `packages/data/app/src/routes/oembed.ts` | 49 | `}` | Endpoint oEmbed JSON que gera HTML de embed para links colados. | U | N |
| `packages/data/app/src/routes/section-heading.tsx` | 47 | `}` | Componente de título de seção com link âncora, ação e share. | U | N |
| `packages/data/app/src/routes/sitemap.xml.ts` | 141 | `}` | Gera sitemap.xml com URLs de modelos, labs e comparações localizadas. | U | N |
| `packages/data/app/src/routes/stats-cache.ts` | 31 | `}` | Define Cache-Control e Vary para páginas de estatísticas. | U | N |
| `packages/data/app/src/routes/stats-shell.tsx` | 427 | `return "theme.system"` | Header/footer do site de estatísticas: tema, idioma, GitHub stars | U | N |
| `packages/data/app/src/routes/stats/api/health.ts` | 1 | `export { GET } from "../../api/health"` | Reexporta handler GET de health para rota stats | U | N |
| `packages/data/app/src/share/calendar.tsx` | 163 | `return new Date(date).getUTCMonth()` | Seletor de data do editor de cards de compartilhamento | U | N |
| `packages/data/app/src/share/card.ts` | 2048 | `return [0, 2, 4].map((index) => parseInt` | Renderização em canvas do card de compartilhamento (gráficos, animação, vídeo) | U | N |
| `packages/data/app/src/share/design.ts` | 123 | `) as Partial<ShareOptions>` | Modo Design dev-only: cicla opções do card via Ctrl+D | U | N |
| `packages/data/app/src/share/embed.ts` | 110 | `}` | URLs de embed e compressão deflate+base64url do card em fragmento | U | N |
| `packages/data/app/src/share/logos.ts` | 58 | `}` | Logos de provedores rasterizados em canvas para marcas d'água | U | N |
| `packages/data/app/src/share/music.ts` | 51 | `}))` | Metadados das trilhas sonoras dos vídeos de compartilhamento | U | N |
| `packages/data/app/src/share/sections.ts` | 716 | `}` | Monta cards de compartilhamento das seções da home | U | N |
| `packages/data/app/src/share/share.tsx` | 1768 | `}` | Editor de compartilhamento: undo, vídeo, embed, áudio | U | N |
| `packages/data/app/src/share/spectrum.ts` | 101 | `}` | Espectro FFT de trilha sonora para equalizador do card | U | N |
| `packages/data/app/src/stats-runtime.ts` | 5 | `}` | Executa Effect como Promise | U | N |
| `packages/data/app/vite.config.ts` | 58 | `})` | Configuração Vite/Nitro do site de estatísticas | U | N |
| `packages/data/core/drizzle.config.ts` | 20 | `})` | Configuração do drizzle-kit para migrações MySQL | U | N |
| `packages/data/core/migrations/20260522121617_common_dust/migration.sql` | 42 | `CREATE INDEX 'idx_model' ON 'stat' ('model',` | Cria tabela stat de métricas por modelo | U | N |
| `packages/data/core/migrations/20260523110335_cool_vin_gonzales/migration.sql` | 94 | `CREATE INDEX 'idx_provider' ON 'provider_stat` | Cria geo\_stat e provider\_stat, renomeia stat | U | N |
| `packages/data/core/migrations/20260528012726_worthless_ultimo/migration.sql` | 5 | `CREATE INDEX 'idx_country_model' ON 'geo_stat'` | Adiciona provider/model a geo\_stat e recria índice | U | N |
| `packages/data/core/migrations/20260528114447_misty_black_knight/migration.sql` | 3 | `ALTER TABLE 'provider_stat' ADD 'period_key'` | Adiciona coluna period\_key às três tabelas | U | N |
| `packages/data/core/migrations/20260528121120_easy_multiple_man/migration.sql` | 6 | `ALTER TABLE 'provider_stat' DROP COLUMN 'perio` | Remove period\_start/period\_end das tabelas | U | N |
| `packages/data/core/migrations/20260620000000_unique_users/migration.sql` | 3 | `ALTER TABLE 'provider_stat' ADD 'unique_users'` | Adiciona unique\_users às três tabelas | U | N |
| `packages/data/core/migrations/20260826000000_model_retention/migration.sql` | 18 | `CREATE INDEX 'idx_model_retention_model' ON 'mod` | Cria tabela model\_retention com índices | U | N |
| `packages/data/core/migrations/20260903161929_parched_patriot/migration.sql` | 1 | `CREATE INDEX 'idx_country_model_range' ON 'geo_s` | Cria índice composto em geo\_stat | U | N |
| `packages/data/core/src/config.ts` | 24 | `}` | Config de stage e URL pública via Effect Config | U | N |
| `packages/data/core/src/database.ts` | 82 | `export const layer = Layer.mergeAll(Data` | Config e cliente Drizzle do banco, timeout por request, erro com causa raiz | L | S |
| `packages/data/core/src/database/schema.ts` | 197 | `}` | Schema Drizzle das tabelas de estatísticas | U | N |
| `packages/data/core/src/domain/catalog-identity.ts` | 85 | `}` | Mapeia IDs do catálogo de modelos para labs | U | N |
| `packages/data/core/src/domain/geo.ts` | 331 | `}` | Repositório GeoStatRepo: consultas e upserts | U | N |
| `packages/data/core/src/domain/home.ts` | 1415 | `return Number(value.toFixed(digits))` | Monta payloads do site de estatísticas (uso, ranking, retenção, custo) a partir de métricas | U | N |
| `packages/data/core/src/domain/inference.ts` | 573 | `}` | Gera queries R2 SQL de agregação e conversão para estatísticas de uso/retenção | U | N |
| `packages/data/core/src/domain/model-normalization.ts` | 80 | `}` | Regras de normalização de nomes de modelo, autores e tiers para estatísticas | U | N |
| `packages/data/core/src/domain/model.ts` | 320 | `}` | Repositório Drizzle de métricas por modelo (listDaily, upsert, ranks) | U | N |
| `packages/data/core/src/domain/provider.ts` | 207 | `}` | Repositório Drizzle de métricas por provider (listDaily, upsert, market share) | U | N |
| `packages/data/core/src/domain/retention.ts` | 105 | `}` | Repositório Drizzle de retenção semanal por coorte (replace transacional) | U | N |
| `packages/data/core/src/domain/stat.ts` | 304 | `}` | Utilitários compartilhados: períodos, tiers, ranks, market share, upsert | U | N |
| `packages/data/core/src/ensure-unique-users.ts` | 58 | `}` | Script CLI que adiciona coluna unique\_users às tabelas de stats | U | N |
| `packages/data/core/src/honeycomb-backfill.ts` | 1007 | `}` | CLI de backfill: gera queries Honeycomb e importa CSV/JSON para stats | U | N |
| `packages/data/core/src/index.ts` | 11 | `export * as StatSync from "./stat-sync"` | Barrel de exports do pacote data core | U | N |
| `packages/data/core/src/migrate.ts` | 35 | `await Effect.runPromise(applyMigrations(` | script de migrações Drizzle do banco de stats | U | N |
| `packages/data/core/src/r2-sql.ts` | 186 | `})` | cliente R2 SQL paginado com retry seletivo e timeout | U | N |
| `packages/data/core/src/resource.ts` | 64 | `}` | recursos de ambiente: banco, R2 SQL, segredos | S | N |
| `packages/data/core/src/runtime.ts` | 18 | `export type RuntimeServices = ManagedRunt` | composição da camada Effect de serviços do core | U | N |
| `packages/data/core/src/stat-sync.ts` | 298 | `}` | orquestração do sync de estatísticas de inferência | U | N |
| `packages/data/core/src/sync-range.ts` | 53 | `}` | cálculo de janelas incremental/histórico do sync | U | N |
| `packages/data/server/src/cron.ts` | 53 | `}` | handler de cron que dispara workflow de sync | U | N |
| `packages/data/server/src/schedule.ts` | 43 | `}` | IDs de instância e dedup de runs do sync | U | N |
| `packages/data/server/src/sync.ts` | 10 | `)` | entry local que roda um passo de sync via Effect | U | N |
| `packages/data/server/src/worker.ts` | 3 | `export { default } from "./cron"` | reexports do workflow e do cron do worker | U | N |
| `packages/data/server/src/workflow.ts` | 74 | `}` | Cloudflare Workflow que executa passos do sync | U | N |
