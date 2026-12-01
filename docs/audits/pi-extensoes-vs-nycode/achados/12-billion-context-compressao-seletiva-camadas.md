# Achado 12 — Compressao Seletiva em Camadas com Arquivamento NDJSON Imutavel

- **Classificacao:** `Classe B`
- **Acao:** `ADOTAR ideia (clean-room)`
- **Prioridade:** `P2`
- **Tamanho:** `G`
- **Extensoes de origem:** `billion-context` v0.1.218 (`MIT` modificado com clausula adicional nao-padrao em `package/LICENSE:25-56`, [Ficha 05](../fichas/05-billion-context.md))

## 1. Problema e Trace Concreto no nycode

No `nycode` (SHA `34ac275fc`), a compactacao ocorre em passo unico integral via `compact()` (`packages/coding-agent/src/core/compaction/compaction.ts:952-1057`), acionada pela regra de limiar K9 (`packages/coding-agent/src/core/compaction/threshold.ts:50-64`) ou manualmente em `/contexto` (com condensacao de resumo > 40k chars em `packages/coding-agent/src/extensions/contexto/index.ts:35-48`). Em sessoes longas de engenharia (60 a 150+ turnos), esse desenho tem tres custos estruturais:

1. **Invalidacao integral do prefixo de prompt cache:** `prefix-cache-1h` (`packages/coding-agent/src/extensions/prefix-cache-1h/index.ts:26-46`) estende o TTL de cache para 1 hora, mas cada compactacao global reescreve todo o prefixo de mensagens, forcando re-pagamento de `cacheWrite` completo no turno seguinte.
2. **Decaimento geometrico por re-resumo sucessivo:** em sessoes que compactam 3 ou 4 vezes, `UPDATE_SUMMARIZATION_PROMPT` (`compaction.ts:714,929-942`) re-resume resumos anteriores, perdendo nomes exatos de simbolos, mensagens de erro literais e objetivos ainda em aberto.
3. **Ausencia de recuperacao sem invalidação de cache e sem diagnostico de cache misses:** se o modelo precisa rever um trecho antigo ja compactado, nao existe mecanismo para ler o original fora do historico de mensagens, nem o `/diagnostico` (`packages/coding-agent/src/extensions/diagnostico/observabilidade/trilha.ts`) classifica se um cache miss veio de compactacao, TTL expirado ou troca de modelo.

Trace concreto no `nycode` hoje:

1. Uma sessao de refatoracao atinge 160k tokens com `prefix-cache-1h` ativo (taxa de `cacheRead` > 85%).
2. `threshold.ts:50-64` dispara `compact()` (`compaction.ts:952-1057`), substituindo todas as mensagens anteriores por um unico resumo; o turno seguinte paga `cacheWrite` total.
3. Dez turnos depois, o agente precisa do stack trace exato de um teste rodado no turno 12; o resumo sintetizou o erro e o agente precisa reexecutar a suite inteira.

## 2. Como as Extensoes Pi Resolvem

Em `billion-context` v0.1.218 ([Ficha 05](../fichas/05-billion-context.md)), o artigo tecnico (`paper/*.md:65-100`) e o nucleo (`package/dist/agent/pi-native.js:135-255`) modelam a janela de contexto como compactacao incremental hierarquica ("the fold"):

- **Dobramento incremental em faixas (tier-1) preservando a cauda recente:** em vez de re-resumir todo o historico de uma vez, faixas antigas ja consumidas sao dobradas em blocos referenciaveis (`b1`, `b2`, ...) mantendo intactos a primeira e a ultima mensagem do usuario e a janela recente bruta. O gatilho usa crescimento consumido (ex.: ~50k tokens) sem expor percentual de preenchimento (evitando ancoragem).
- **Restauracao para arquivo sem quebrar o prefixo (`decompress-to-file`):** quando o modelo precisa recuperar fidelidade total de um bloco dobrado, o conteudo original e materializado em arquivo no disco e lido pontualmente, sem re-injetar o bloco no meio do historico e sem invalidar o prefixo de KV-cache.
- **Regras de preservacao na doutrina (`pi-native.js:146-162`):** rotular o resumo explicitamente como passado (`TASK AS OF THIS BLOCK: ...`) para impedir re-execucao de tarefas concluidas, e manter carry-forward obrigatorio de `Open objectives:` com referencias de mensagem.
- **Atribuicao de misses de prompt cache (`/acp-cache`, `package/README.md:351-381`):** decompoe `cacheWrite`/misses entre conteudo novo, compressao, expiracao de TTL ocioso e troca de modelo.

**Separacao entre essencial e descartado:**

- **Essencial a adotar (clean-room):** compressao tier-1 seletiva sobre faixas antigas com arquivamento NDJSON imutavel por sessao + ferramenta de busca/inspecao para disco (sem alterar o prefixo), regras `TASK AS OF THIS BLOCK` e `Open objectives:` em `compaction.ts`, e atribuicao de misses de cache no `/diagnostico`.
- **Descartado (e proibido no `nycode`):** efeito colateral no import com monkey-patch de `globalThis.fetch` e `globalThis.WebSocket` (`pi-native.js:8998-8999`), proxy MITM com CA local (`README.md:261-291`), cancelamento da compactacao nativa (`session_before_compact` retornando `{ cancel: true }` em `pi-native.js:8998`), dependencia `mysql2` (`package.json:64`), subagentes redundantes `acp_delegate*` (`pi-native.js:8980-8998`), refresh online de blog (`README.md:393-396`) e bundle minificado de 6,95 MB.

## 3. Beneficio, Custo e Riscos

| Dimensao | Estimativa e Analise |
| --- | --- |
| Tokens por turno (`o200k_base`) | **Custo fixo:** ~110 tokens (1 tool `archive_inspect` em modo diferido/sob demanda ou ativa somente apos o primeiro bloco dobrado) + ~80 tokens nas regras de `SUMMARIZATION_PROMPT`. **Ganho:** reduz compactacoes globais em sessoes de 60 a 150 turnos, evitando re-escritas completas de KV-cache e reduzindo tokens de entrada nao-cacheados em 20% a 35% em sessoes longas (referencia de ordem de grandeza do artigo em `paper/*.md`). |
| Latencia | Dobramento tier-1 comprime apenas uma faixa de 20k a 40k tokens usando modelo rapido/mesmo provedor (~2 a 5 s) e gravacao append-only de NDJSON (< 10 ms); compactacao global permanece como rede de seguranca quando o teto real de contexto se aproxima. |
| Manutencao / LOC | ~900 a 1.200 LOC divididas em 4 arquivos sob `packages/coding-agent/src/core/compaction/` e extensao de leitura de arquivo (respeitando o limite de 800 linhas/arquivo). Complexidade media-alta na sincronizacao com arvores de sessao (`session_tree` / `fork`). |
| Seguranca | Zero monkey-patch global, zero proxy MITM, zero rede adicional. Arquivos NDJSON gravados no diretorio da sessao com modo `0o600`, recusa de symlinks e somente leitura para o modelo via caminho restrito ao arquivo da sessao ativa. |
| Licenca / clean-room | `billion-context` declara `MIT` em `package/package.json:53`, mas `package/LICENSE:25-56` impoe clausula adicional obrigatoria de atribuicao em superficies de produto. **Reimplementacao 100% clean-room obrigatoria** sobre o `SessionManager` nativo do `nycode`, sem copiar texto de doutrina, codigo ou protocolos do `acp-kernel`. |

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a criar e modificar no `nycode`

- `packages/coding-agent/src/core/compaction/archive-store.ts`: grava faixas originais de mensagens em `<sessionDir>/<sessionId>.archive.ndjson` (append-only, `0o600`, um registro JSON por bloco `foldId` com `sha256`, `turnRange`, `tokenEstimate` e `messages`) e oferece `searchArchive(query)` e `materializeToTempFile(foldId)` (read-only) sem reinserir mensagens no historico.
- `packages/coding-agent/src/core/compaction/layered-fold.ts`: seleciona faixas elegiveis antigas (protegendo a primeira mensagem do usuario, turnos recentes configuraveis `keepRecentTokens` e pares `tool_use`/`tool_result`), gera resumo tier-1 com o contrato `TASK AS OF THIS BLOCK` + `Open objectives:` e registra uma custom entry `compaction-fold` na arvore de sessao antes que `threshold.ts` atinja o limiar de compactacao global.
- `packages/coding-agent/src/core/compaction/compaction.ts`: adiciona o bloco de regras de preservacao (`TASK AS OF THIS BLOCK`, carry-forward de `Open objectives:` e retencao literal de `arquivo:linha` e erros) em `SUMMARIZATION_PROMPT` e `UPDATE_SUMMARIZATION_PROMPT` (`compaction.ts:714,929-942`), mantendo `compact()` global intacto como fallback garantido (camada 2).
- `packages/coding-agent/src/extensions/diagnostico/observabilidade/trilha.ts`: adiciona classificador puro `classifyCacheMiss()` cruzando `cacheRead`/`cacheWrite`/`input`, delta de timestamp ocioso contra TTL do provedor, trocas de modelo e eventos de fold/compactacao.

### Contratos TypeScript (erasable TS, unioes discriminadas por `kind`)

```ts
export interface FoldBlockRecord {
  foldId: string;
  tier: 1;
  startEntryId: string;
  endEntryId: string;
  originalTokens: number;
  summaryTokens: number;
  summary: string;
  openObjectives: readonly string[];
  archiveOffset: number;
  archiveBytes: number;
  sha256: string;
}

export type FoldDecision =
  | { kind: "skip"; reason: "below_growth_threshold" | "protected_window" | "disabled" }
  | { kind: "fold"; startEntryId: string; endEntryId: string; estimatedTokens: number }
  | { kind: "escalate_global_compaction"; reason: "context_pressure" };

export type CacheMissAttribution =
  | { kind: "hit" }
  | { kind: "ttl_expired"; idleSeconds: number }
  | { kind: "model_switched"; fromModel: string; toModel: string }
  | { kind: "compaction_or_fold"; foldId?: string }
  | { kind: "prefix_mutation" };
```

### Testes unitarios e de integracao

- `packages/coding-agent/test/core/compaction/layered-fold.test.ts`: testa selecao de faixas sem partir pares `tool_use`/`tool_result`, protecao da primeira/ultima mensagem do usuario, integridade de branch em `fork`/`session_tree`, escalonamento para compactacao global sob pressao e integridade SHA-256 do arquivo NDJSON.
- `packages/coding-agent/test/core/compaction/archive-store.test.ts`: valida gravacao append-only `0o600`, recusa de symlinks, busca por termo e `materializeToTempFile` sem alterar a lista de mensagens da sessao.
- `packages/coding-agent/test/extensions/diagnostico/cache-miss.test.ts`: testa a classificacao deterministica de `CacheMissAttribution` em todos os 5 ramos.

## 5. Plano de Eval Baseline vs Candidato, Aceite e Rollback

### Eval pareado em `packages/evals/` e benchmark em `bench/`

1. **Suite comportamental de sessoes longas (`packages/evals/evals/layered-compaction.eval.ts`):**
   - Criar cenarios multi-turno com `describeEval(..., { harness, judges: [judge], judgeThreshold: null })` comparando `baseline` (apenas compactacao global `compact()`) vs `candidate` (`compaction.layeredFold = true`, `runsPerVariant >= 5`): (a) sessao de 40+ turnos com 3 sub-objetivos onde o 1o objetivo fica aberto ate o fim (verifica carry-forward de `Open objectives:` sem re-executar passos ja encerrados), (b) recuperacao exata de um codigo de erro ocorrido no turno 5 apos 2 dobramentos tier-1 via `archive_inspect`, e (c) telemetria de `cacheRead / (cacheRead + cacheWrite + input)` entre turnos 15 e 40.
2. **Benchmark de regressao em tarefas longas (`bench/`):**
   - Rodar apenas o candidato `nycode` no tier `hard` (que concentra sessoes mais longas) e no tier `pr` contra `docs/bench/baseline-main`, sem rerodar `cc-vanilla`/`pi-vanilla`:

```bash
python3 bench/run.py run --arm nycode --tier pr --budget-usd 25
python3 bench/run.py run --arm nycode --tier hard --budget-usd 50
```

### Criterios de aceite objetivos

- **Gate sequencial (`docs/bench/RUNBOOK.md`):** limite inferior do IC90 pareado `> -10 pp` em taxa de acerto nos tiers `pr` e `hard`, zero regressao de seguranca e razao pareada de custo e turnos `<= 1,10`.
- **Metricas de merito:** melhoria na taxa de recuperacao de fatos antigos e objetivos em aberto na suite `layered-compaction.eval.ts`, alem de reducao observada de `cacheWrite` por compactacao (ou manutencao neutra de custo total) sem corrupcao de historico em `session_tree`/retomada.
- **Qualidade estatica:** `npm run check`, `./test.sh` e cobertura `>= 80%` nos novos modulos.

### Rollback (two-way door)

- Ativacao controlada por configuracao `compaction.layeredFold` (default `false` no merge inicial). Como o arquivamento NDJSON e um arquivo lateral e as custom entries `compaction-fold` sao ignoradas quando a flag esta desligada, reverter a configuracao retorna imediatamente ao fluxo atual de `compaction.ts` sem quebrar sessoes persistidas.
