# Ficha 27 — @ff-labs/pi-fff (0.11.0)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `@ff-labs/pi-fff` (`0.11.0`)
- **Slug de auditoria**: `27-ff-labs-pi-fff`
- **Ranking / Score**: `#27` / `56.25` (`dl_1m: 21,996`, `stars: 11,287`)
- **Repositorio / Tag / Git HEAD**: <https://github.com/dmtrKovalenko/fff> / `0.11.1-nightly.eb58401` / `95fd777c2529fc7b4d7572dabff64cc07268f2c5`
- **Integridade do tarball**: `tarball_sha256: d25cacb52974a8c99be1ecf88a0ba554459402a8850798cc722e08b088d21de3`, `shasum: d7d79d75b338bf79b762a3c554ed55d839df51a6`
- **Licenca**: MIT declarada em `package.json:7` (observacao: o tarball publicado **nao inclui** arquivo `LICENSE`)
- **Dependencias npm**: 2 (`@ff-labs/fff-bun@0.11.0`, `@ff-labs/fff-node@0.11.0` — bindings nativos Rust + LMDB)
- **Lifecycle scripts**: nenhum no pacote principal (`package.json`)
- **Base auditada**: `~/source/pi-ext-ref/27-ff-labs-pi-fff/pkg/package/` contra worktree `nycode` SHA `34ac275fc`

## 2. Inventario e Cobertura de Leitura

- **Total de arquivos**: 10 no tarball / 10 extraidos (100% reconciliados), 2.453 LOC totais.
- **Cobertura de leitura**: **100% (10/10 arquivos lidos integralmente)** via `read_file`:
  - Raiz (3 arquivos): `package.json`, `README.md`, `pi-fff.schema.json`.
  - `src/` (7 arquivos): `config.ts`, `paths.ts`, `query.ts`, `sdk.ts`, `file-picker.ts`, `aux-finders.ts`, `index.ts`.
- **Equivalentes `nycode` lidos integralmente**: `packages/coding-agent/src/core/tools/find.ts` (370 LOC), `packages/coding-agent/src/core/tools/grep.ts` (340 LOC), e `packages/coding-agent/src/core/extensions/types.ts:264` (`addAutocompleteProvider`).

## 3. Funcao e Arquitetura

O `@ff-labs/pi-fff` substitui ou complementa as ferramentas nativas de busca de arquivos (`find`) e conteudo (`grep`) do Pi usando o motor nativo **FFF** (Rust + banco LMDB de *frecency*, i.e., frequencia combinada com recencia de acesso), alem de fornecer um seletor fuzzy interativo e autocompletar de mencoes `@arquivo` ranqueado por *frecency*.

A arquitetura em 7 modulos e enxuta e bem separada:

1. **Resolucao do SDK nativo (`src/sdk.ts`)**: seleciona `@ff-labs/fff-bun` em runtime Bun ou `@ff-labs/fff-node` em Node, encapsulando inicializacao do indice e ciclo de vida do handle `FileFinder`.
2. **Gerenciamento de instancias auxiliares (`src/aux-finders.ts`)**: mantem um pool LRU de finders para buscas em diretorios fora do `cwd` principal, reutilizando indices ja aquecidos.
3. **Normalizacao de consultas (`src/query.ts`, `src/paths.ts`)**: traduz parametros estruturados (`exclude`, `glob`, `path`) para filtros de consulta do FFF, normalizando caminhos relativos e protegendo contra saidas fora do escopo esperado.
4. **Configuracao tipada (`src/config.ts`, `pi-fff.schema.json`)**: carrega preferencias de substituicao de built-ins, modo do provider de `@`-mencao e limites de pagina.
5. **Seletor TUI e extensao principal (`src/file-picker.ts`, `src/index.ts`)**:
   - Substitui `find` e `grep` (ou expoe variantes configuraveis) com paginacao por cursor opaco (`src/index.ts:92-135`), agrupamento de resultados por arquivo com anotacoes compactas de contexto (`[modified in git]`, `[VERY often touched file]` em `src/index.ts:161-208`) e teto de ruido para correspondencias fracas (`FIND_WEAK_SAMPLE_SIZE = 5` em `src/index.ts:215-258`).
   - Protege `grep` contra consultas puramente curinga (`.*`, `.+`, `*`) que desperdicam contexto (`src/index.ts:1039-1056`) e aplica degradacao controlada: busca exata com *smart-case* -> fallback automatico para modo fuzzy quando ha `0` resultados exatos (`src/index.ts:1025-1111`).
   - Registra provedor de autocompletar para `@`-mencoes via `ctx.ui.addAutocompleteProvider` (`src/index.ts:605-647`), ranqueando arquivos pelo indice LMDB de *frecency*.
   - **Achado empirico relevante do autor (`src/index.ts:1298`)**: a tool `multi_grep` e mantida **desabilitada por padrao** (ativavel somente com `PI_FFF_MULTIGREP === "1"`) porque nos testes do autor ela piorou o comportamento do modelo em comparacao com chamadas `grep` focadas.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Entrypoint Pi** (`package.json`): `./src/index.ts`.
- **Tools registradas**:
  - `find` (sobrescreve ou complementa o built-in com busca fuzzy + *frecency*, `exclude`, paginacao por cursor e corte de ruido).
  - `grep` (sobrescreve ou complementa o built-in com guarda anti-wildcard, smart-case, auto-literal/regex, fallback fuzzy, saida agrupada por arquivo e cursor).
  - `multi_grep` (condicional, apenas quando `PI_FFF_MULTIGREP === "1"` em `src/index.ts:1298`).
- **Comandos / Atalhos**: comando/seletor de arquivos interativo (`src/file-picker.ts`) e status do indice.
- **Hooks registrados**:
  - `session_start`: inicializa o indice FFF do projeto e registra `ctx.ui.addAutocompleteProvider` (`src/index.ts:605-647`).
  - `tool_result`: alimenta o banco de *frecency* quando arquivos sao lidos/editados pelo agente.
  - `session_shutdown`: libera handles nativos do FFF e finders auxiliares.
- **Custo de tokens (`o200k_base`)**:
  - Habilidades: `0` tokens.
  - Prompts: `0` tokens.
  - Descricao de tools: `833` tokens estimados (custo baixo, especialmente quando substitui as descricoes das proprias `find`/`grep` nativas).

## 5. Trechos-Chave Comentados

Guarda anti-wildcard e fallback fuzzy controlado no `grep` (`src/index.ts:1039-1056`):

```ts
// src/index.ts:1039-1056 (resumo fiel da guarda)
if (isWildcardOnlyPattern(pattern)) {
  return {
    content: [{ type: "text", text: "Wildcard-only grep pattern rejected. Use find to list files or provide a concrete search term." }],
    details: { rejected: true },
  };
}
```

Agrupamento por arquivo com anotacao unica de sinal git/frecency (`src/index.ts:161-208`) e teto de ruido em buscas `find` fracas (`src/index.ts:215-258`):

```ts
// src/index.ts:215-258
const FIND_WEAK_SAMPLE_SIZE = 5;
// Quando todas as correspondencias estao abaixo do limiar de confianca,
// retorna apenas 5 amostras + contagem omitida para nao poluir o contexto.
```

Registro de autocompletar `@` ranqueado por *frecency* (`src/index.ts:605-647`):

```ts
// src/index.ts:605-647
ctx.ui.addAutocompleteProvider({
  // consulta o indice FFF em memoria para completar mencoes @arquivo
});
```

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado automatizado (`vetting-grego.json`)**: `exit 1`, `0` HIGH, `2` MEDIUM (`pi-extension-code`, `pi-package-manifest`).
- **Analise manual de codigo**:
  - **Spawns / Shell**: `0` chamadas a `child_process` em todo o pacote.
  - **Rede / Telemetria**: `0` chamadas de rede. Os `telem_hits` listados por regex no levantamento auxiliar (`src/aux-finders.ts:124`, `src/query.ts:44-52`) sao falsos positivos sobre a palavra `segment` (segmento de caminho/consulta), nao sobre o servico de telemetria Segment.
  - **Credenciais / eval**: `0` ocorrencias.
  - **Risco de cadeia de suprimentos (supply chain)**: as dependencias `@ff-labs/fff-node@0.11.0` e `@ff-labs/fff-bun@0.11.0` distribuem binarios nativos Rust+LMDB pre-compilados (`.node`/`.so`) fora do tarball JS auditado, e o tarball publicado de `@ff-labs/pi-fff` omite o arquivo `LICENSE` fisico (apesar de declarar `"license": "MIT"` em `package.json:7`). Qualquer adocao direta do backend nativo exigiria auditoria de release/assinatura dos binarios e revisao de lockfile.

## 7. Comparacao Direta vs Nycode

As ferramentas nativas do `nycode` em `packages/coding-agent/src/core/tools/find.ts` e `packages/coding-agent/src/core/tools/grep.ts` usam `fd` (`find.ts:177,254`) e `rg` (`grep.ts:131,175`) por invocacao, com interfaces plugaveis `FindOperations` (`find.ts:53`) e `GrepOperations` (`grep.ts:57`) que suportam execucao remota/SSH sem depender de indice local nem binarios nativos LMDB.

Comparacao ponto a ponto:

| Capacidade | `@ff-labs/pi-fff` v0.11.0 | `nycode` (`find.ts` / `grep.ts`) | Avaliacao |
| :--- | :--- | :--- | :--- |
| Execucao remota / SSH | Nao (indice LMDB local) | Sim (`FindOperations` em `find.ts:53`, `GrepOperations` em `grep.ts:57`) | `nycode` superior |
| Dependencia nativa | Rust + LMDB em `@ff-labs/fff-{node,bun}` | Apenas `fd` e `rg` padrao | `nycode` mais simples e seguro |
| Guarda anti-wildcard em `grep` | Sim (`src/index.ts:1039-1056`) | **Nao possui** (`grep.ts:82-175` passa `.*` direto ao `rg`) | Lacuna util de adotar |
| Smart-case + fallback fuzzy em 0 matches | Sim (`src/index.ts:1025-1111`) | `ignoreCase` booleano explicito (`grep.ts:29,164`), sem fallback | Lacuna util de adotar |
| Parametro `exclude` em busca | Sim (`src/query.ts:55-74`) | Apenas `glob` positivo (`grep.ts:26`), sem `exclude` dedicado | Lacuna util de adotar |
| Saida agrupada por arquivo + sinal git | Sim (`[modified in git]` uma vez por arquivo em `src/index.ts:161-208`) | Linhas planas `arquivo:linha:conteudo` | Economiza tokens e melhora leitura |
| Paginacao por cursor opaco | Sim (`src/index.ts:92-135`) | Truncamento por `DEFAULT_LIMIT` (`find.ts:42` = 1000, `grep.ts:45` = 100) sem cursor | Util para buscas amplas |
| Teto de ruido em resultados fracos | `FIND_WEAK_SAMPLE_SIZE = 5` (`src/index.ts:215-258`) | Retorna ate 1000 linhas sem corte de relevancia | Boa protecao de contexto |
| Autocompletar `@` por *frecency* | `ctx.ui.addAutocompleteProvider` (`src/index.ts:605-647`) | API `addAutocompleteProvider` existe (`types.ts:264`), mas sem ranking de *frecency* leve | Melhoria direta de UX |

## 8. Veredito

- **Acao**: `ADOTAR ideia (clean-room)`
- **Classe**: `B`
- **Justificativa objetiva**: Nao vale trazer dependencias nativas Rust+LMDB por padrao (que quebrariam o modelo remoto `FindOperations`/`GrepOperations` e ampliariam superficie binaria de supply chain), mas cinco ideias ergonomicas puramente em TypeScript tem excelente relacao custo-beneficio nas tools `packages/coding-agent/src/core/tools/{find,grep}.ts` do `nycode`: (1) rejeicao de padrao wildcard puro no `grep`, (2) agrupamento de matches por arquivo (reduz repeticao de caminho em tokens) com tag opcional de arquivo modificado no git, (3) parametro `exclude` explicito, (4) smart-case por padrao quando `ignoreCase` nao for especificado, e (5) cursor de paginacao opaco + teto de amostras para resultados fracos. Adicionalmente, o achado empirico do autor contra `multi_grep` (`src/index.ts:1298`) reforca manter `grep` simples no `nycode`.
