# Ficha 23 — pi-fabric (0.140.2)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `pi-fabric` (`0.140.2`)
- **Slug de auditoria**: `23-pi-fabric`
- **Ranking / Score**: `#23` / `57.48` (`dl_1m: 39,635`, `stars: 345`)
- **Repositorio / Tag / Git HEAD**: <https://github.com/fabric-runtime/pi-fabric> / `v0.137.0` / `cca98cf7a14cf9ece83fa6e60c01304f54414b31`
- **Integridade do tarball**: `tarball_sha256: 32c4788e28b4615140b787672d10423e8b2a31bba933a14d0ee4da5ee8ae4402`, `shasum: e5e889b208b7e29b68e3145b7ca10ba748e84d8c`
- **Licenca**: MIT (`package/LICENSE`)
- **Dependencias npm**: 17 (`@earendil-works/chord`, `@earendil-works/pi-codemode`, `@earendil-works/pi-durable`, `@pydantic/monty`, `quickjs-emscripten-core`, `@jitl/quickjs-singlefile-mjs-release-sync`, `typescript`, `shiki`, `mcporter`, `pi-fabric-worker-sdk`, `@lezer/common`, `@lezer/python`, `cross-spawn`, `diff`, `yaml`, entre outras)
- **Lifecycle scripts**: apenas `prepack` (nao executa em `npm install`)
- **Base auditada**: `~/source/pi-ext-ref/23-pi-fabric/pkg/package/` contra worktree `nycode` SHA `34ac275fc`

## 2. Inventario e Cobertura de Leitura

- **Total de arquivos**: 1.758 no tarball / 1.758 extraidos (100% reconciliados): 952 arquivos de codigo/prompt (179.815 LOC; sendo 117 arquivos primarios / 40.559 LOC em JS/TS/docs) e 806 arquivos gerados/binarios (`.map`, `.d.ts.map`, artefatos de build).
- **Cobertura de leitura**:
  - Lidos integralmente: `package.json`, `LICENSE`, `README.md`, `dist/extension-bootstrap.js`, `dist/agents/provider-bridge.js`, `dist/durable-extension.js` (linhas 1-800), `dist/speculation/scanner.js` (linhas 1-120), `proofs/policy.ts`, `docs/speculation.md`, `docs/kernels.md`, `docs/architecture.md`, e os blocos centrais de `dist/chunks/chunk-AQIEMDAC.js` (linhas 1-350, 1240-1350, 6460-7259 — onde vive o runtime principal de codemode, preflight TS, reparo de argumentos e integracao com especulacao).
  - Mapeamento exaustivo via busca em `dist/` de todos os `registerTool`, `registerCommand` e `pi.on`.
  - Demais arquivos nao lidos linha a linha: mapas de fonte (`.map`/`.d.ts.map`), declaracoes `.d.ts` espelhadas, 40 arquivos de arvores `skillsets/` (duplicados entre arvore TypeScript e arvore Python) e 15 arquivos adicionais de provas em `proofs/`.
- **Equivalentes `nycode` lidos**: `packages/coding-agent/src/extensions/codemode/{index.ts,tool.ts}` (linhas 1-300), `packages/durable/src/codemode/{index.ts,codemode.ts}` (linhas 1-140) e inventario de `packages/{codemode,durable,chord}/src/`.

## 3. Funcao e Arquitetura

O `pi-fabric` e um ambiente de execucao *Programmatic Tool Calling* (PTC) construido sobre `@earendil-works/{chord,pi-codemode,pi-durable}` que transforma o loop do agente de chamadas de ferramentas isoladas para execucao programatica em sandbox (TypeScript via QuickJS WASM ou Python via `@pydantic/monty`), mantendo durabilidade e verificacao formal de politicas.

Os componentes arquiteturais mais relevantes sao:

1. **Bootstrap e carregamento dinamico de habilidades (`dist/extension-bootstrap.js`, `package.json`)**: declara `pi.skills: []` no manifesto e usa `resources_discover` em runtime para carregar **apenas** a arvore de habilidades do dialeto ativo (TypeScript ou Python), evitando duplicar o custo de catalogo no prompt.
2. **Speculative PTC — sPTC (`dist/speculation/scanner.js`, `dist/chunks/chunk-AQIEMDAC.js:6842-6848`, `docs/speculation.md`)**: durante o evento `message_update` (enquanto o modelo ainda esta transmitindo o bloco de codigo), um scanner lexico extrai chamadas *read-only* com argumentos literais (como leituras de arquivos e buscas) e dispara execucao especulativa em paralelo. Ao receber a chamada final da tool, o cache especulativo so e aproveitado se passar em quatro invariantes: (a) mesma epoca de mutacao (nenhuma escrita ocorreu entre o disparo e o consumo), (b) frescor de `{mtimeMs, size}` para arquivos lidos, (c) politica *take-once* (cada entrada consumida no maximo uma vez) e (d) revalidacao integral das politicas de permissao.
3. **Mapa `payloads` fora de banda (`π.<key>`) (`dist/durable-extension.js:770`, `docs/kernels.md:119-129`)**: resolve o erro recorrente de duplo escape JSON-dentro-de-JS ao escrever arquivos multilinhas via codemode. O modelo passa strings brutas num campo `payloads: Record<string, string>` separado do codigo e as referencia via `π.<chave>` dentro do script.
4. **Preflight estatico TypeScript + reparo limitado de argumentos (`dist/chunks/chunk-AQIEMDAC.js:6601-6722,6917-6934`)**: antes de executar o script na VM, roda verificacao sintatica/estrutural e aplica reparos determinísticos limitados (ex.: correcao de argumentos mal estruturados / compilador de entropia) para evitar turnos perdidos por erros triviais de forma.
5. **Transporte estruturado de saida e imagens (`docs/architecture.md:96-119`)**:
   - `settle: true` no helper de shell retorna `{ exitCode, stdout, stderr }` estruturado em vez de lancar excecao em exit code diferente de zero, simplificando scripts de teste/verificacao.
   - *Image payload hoisting*: imagens retornadas por tools chamadas dentro do codemode sao elevadas fora de banda para o resultado multimodal da tool principal sem passar por serializacao JSON/base64 dentro da VM.
6. **Nucleos de politica verificados (`proofs/policy.ts`)**: conjunto de 27 nucleos de politica + 75 variantes propositalmente quebradas usadas para testar invariantes de admissao e seguranca.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Entrypoint Pi** (`package.json`): `./dist/extension-bootstrap.js`.
- **Tools registradas** (`dist/durable-extension.js`, `dist/chunks/chunk-AQIEMDAC.js`):
  - Tool principal de execucao codemode duravel (com parametros de codigo, `payloads` fora de banda e controles de execucao/retomada).
  - Ponte de agentes/subagentes e discovery de ferramentas via `mcporter` / `chord`.
- **Hooks registrados**:
  - `resources_discover`: seleciona dinamicamente a arvore de habilidades (TS ou Python).
  - `message_update`: alimenta o scanner especulativo (sPTC) durante streaming do assistente (`dist/chunks/chunk-AQIEMDAC.js:6842-6848`).
  - `before_agent_start`, `session_start`, `session_shutdown`, `tool_call` / `tool_result`: gerenciam epoca de mutacao, estado duravel e limpeza de workers.
- **Comandos registrados**: comandos de inspecao, troca de runtime/dialeto e diagnostico de durabilidade/especulacao.
- **Custo de tokens (`o200k_base`)**:
  - Habilidades (`skillsets/`): `75.125` tokens no total em disco — porem divididos entre arvores TS e Python; apenas uma arvore e carregada por sessao via `resources_discover`.
  - Prompts/documentacao embutida: `34.637` tokens.
  - Descricao de tools: `8.255` tokens estimados.
  - *Observacao*: mesmo carregando apenas metade das habilidades, o footprint de prompt + tool descriptions (~8,3k so nas tools) e alto e exige controle rigoroso de orcamento de contexto.

## 5. Trechos-Chave Comentados

Regras de seguranca da execucao especulativa sPTC (`docs/speculation.md` e `dist/chunks/chunk-AQIEMDAC.js:6842-6848`):

```js
// dist/chunks/chunk-AQIEMDAC.js:6842-6848 (fluxo conceitual verificado)
// Durante message_update, o scanner extrai apenas chamadas read-only com literais.
// O consumo valida:
// 1. mutationEpoch inalterado desde o disparo
// 2. stat(path) -> { mtimeMs, size } inalterados
// 3. entrada removida no primeiro consumo (take-once)
// 4. re-checagem completa da policy de tool_call
```

Mapa `payloads` fora de banda (`dist/durable-extension.js:770`, `docs/kernels.md:119-129`):

```ts
// Contrato da tool de codemode com payloads separados
// Evita duplo-escape JSON -> JS string ao gravar codigo/arquivos extensos:
type CodemodeInput = {
  code: string;
  payloads?: Record<string, string>; // exposto na VM como objeto somente-leitura `π`
};
```

Ponte de modelo/provedor (`dist/agents/provider-bridge.js:72,122`): usa a API oficial `ModelRuntime.create({ authPath })` do SDK Pi para criar sub-sessoes sem manipular credenciais manualmente.

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado automatizado (`vetting-grego.json`)**: `exit 1`, `1` HIGH (`prepack` — script de empacotamento, nao executa em `npm install`), `2` MEDIUM (`pi-extension-code`, `pi-package-manifest`).
- **Analise manual de codigo**:
  - **Credenciais**: os `cred_hits` apontados no levantamento auxiliar (`dist/agents/provider-bridge.js:72,122`) correspondem exclusivamente ao parametro `authPath` passado a `ModelRuntime.create(...)` do SDK oficial do Pi. Nao ha exfiltracao nem leitura indevida de segredos.
  - **Execucao de codigo**: codigo gerado pelo modelo roda em sandbox isolada (QuickJS WASM ou `@pydantic/monty`), e a especulacao sPTC restringe-se a chamadas *read-only* com revalidacao de politicas e invalida em qualquer mutacao.
  - **Superficie de dependencias**: 17 dependencias (incluindo `typescript`, `shiki`, `mcporter`, `@pydantic/monty`, `cross-spawn`) constituem uma arvore pesada se adotada como pacote inteiro; adocao *clean-room* das ideias individuais elimina completamente esse risco.

## 7. Comparacao Direta vs nycode

O `nycode` **ja compartilha a mesma linhagem arquitetural** com o `pi-fabric`: possui codemode em QuickJS WASM (`packages/codemode/src/`, `packages/coding-agent/src/extensions/codemode/{index.ts,tool.ts}`), codemode duravel com journal de replay (`packages/durable/src/codemode/codemode.ts:20,130,157` — `CodemodeRunDoc` + `nycode.codemode.journal`) e `packages/chord/src/`.

Contudo, o `pi-fabric` evoluiu 5 mecanismos concretos no topo desse stack que ainda nao existem no `nycode`:

| Mecanismo | `pi-fabric` v0.140.2 | `nycode` (`packages/codemode`, `packages/durable`) | Gap real |
| :--- | :--- | :--- | :--- |
| VM QuickJS WASM + Durable journal | Sim (`@earendil-works/pi-{codemode,durable}`) | Sim (`packages/codemode/`, `packages/durable/src/codemode/codemode.ts:130,157`) | Ja coberto |
| Speculative PTC (sPTC) durante `message_update` | Sim (`dist/speculation/scanner.js`, epoch + `{mtimeMs,size}` + take-once) | **Ausente** | **Alto impacto em latencia** |
| Mapa `payloads` fora de banda (`π.<key>`) | Sim (`dist/durable-extension.js:770`, `docs/kernels.md:119-129`) | **Ausente** (`extensions/codemode/tool.ts` recebe apenas `code`) | **Alto impacto em confiabilidade de escritas** |
| Preflight estatico TS + reparo limitado | Sim (`dist/chunks/chunk-AQIEMDAC.js:6601-6722,6917-6934`) | **Ausente** (erros de sintaxe/forma so falham na execucao) | **Reduz turnos desperdicados** |
| Hoisting de imagens fora de banda + shell `settle: true` | Sim (`docs/architecture.md:96-119`) | **Ausente** | **Ergonomia limpa de codemode** |
| Nucleos de politica com suite de variantes quebradas | 27 nucleos + 75 mutantes quebrados (`proofs/policy.ts`) | Testes unitarios convencionais em `core/permissions/guard/` | Boa tecnica de verificacao |
| Dialeto Python (`@pydantic/monty`) + 75k tokens de `skillsets/` | Sim | Apenas JS/TS (mais enxuto) | Nao adotar (custo de manutencao e tokens) |

## 8. Veredito

- **Acao**: `ADOTAR ideia (clean-room)`
- **Classe**: `A`
- **Justificativa objetiva**: Como o `nycode` ja possui `packages/codemode/`, `packages/durable/` e `packages/chord/`, nao faz sentido importar o pacote `pi-fabric` (17 dependencias, 8,2k tokens so em descricoes de tools e peso de dois dialetos). Porem, quatro ideias do `pi-fabric` encaixam diretamente como evolucoes *clean-room* de altissimo valor no codemode existente do `nycode`: (1) **mapa `payloads` fora de banda** para eliminar falhas de escape JSON-em-JS ao escrever arquivos, (2) **Speculative PTC (sPTC)** sobre `message_update` com invariantes de `mutationEpoch` + `{mtimeMs, size}` + *take-once* + rechecagem de permissao para cortar latencia de leitura em cascata, (3) **preflight estatico leve** antes de rodar na VM, e (4) **hoisting de imagens fora de banda + `settle: true`** para chamadas shell estruturadas dentro de codemode.
