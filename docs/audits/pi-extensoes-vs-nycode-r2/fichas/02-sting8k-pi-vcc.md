# Ficha 02 — @sting8k/pi-vcc (0.12.1)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@sting8k/pi-vcc@0.12.1` (`sting8k/pi-vcc`, `head_oid: 7a428b18ce`)
- **Autor / Licença**: sting8k / `MIT` (`package.json:5`, `LICENSE`)
- **Tarball / Integridade**: `sha256: a928e5c29497c29ec887524838a54d1a3481e3604c61950e1ac7a94ebe071404` (`tar_regular_files: 44`, `extracted_files: 44`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/02-sting8k-pi-vcc/pkg/package/`
- **Categoria / Score R2**: `contexto-compactacao` / `62.53`
- **Manifesto Pi (`package.json:34-38`)**: `{"extensions": ["./index.ts"]}`; `dependencies` diretas: `0`; scripts de lifecycle npm: nenhum.
- **Reconciliação de arquivos (44 arquivos regulares; 40 arquivos de código, 5.579 LOC; 2 docs; 2 auxiliares)**:

| Grupo | Arquivos | LOC | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Entrada, hooks, ferramenta e comandos (`index.ts`, `src/hooks/{before-compact,before-tree}.ts`, `src/tools/recall.ts`, `src/commands/{pi-vcc,vcc-recall}.ts`) | 6 | 1.115 | **100% lido** |
| Motor de sumarização e ranking (`src/core/{summarize,rank,brief,format,token-estimate,settings,sanitize}.ts`) | 7 | 1.362 | **100% lido** |
| Motor de busca e drill-down (`src/core/{recall-run,search-entries,drill-down}.ts`) | 3 | 1.292 | **100% lido** |
| Extratores e utilitários internos (`src/extract/*.ts`, demais `src/core/*.ts`, `src/{details,sections,types}.ts`) | 24 | 1.810 | **100% inspecionado** (varredura de LOC e efeitos colaterais/I/O) |
| Metadados e documentação (`package.json`, `README.md`, `CHANGELOG.md`, `LICENSE`) | 4 | — | **100% lido** (`package.json`, `README.md`) e reconciliado |

## 2. Função, Arquitetura e Superfície Pi

Compactador algorítmico determinístico para Pi (inspirado no View-oriented Conversation Compiler — VCC) que substitui a sumarização via LLM por extração estrutural + transcrição breve ranqueada em ~1 ms (mediana), acompanhada de uma ferramenta de busca sobre o JSONL bruto da sessão (`vcc_recall`).

- **Ferramentas registradas (1)**: `vcc_recall` (`src/tools/recall.ts:19-90`), suportando busca BM25-lite + regex com guard anti-ReDoS (`hasNestedQuantifier` + orçamento de 3s), leitura por faixa `range:[from,to]`, expansão `expand:[N]`, arquivos tocados `mode:"touched"` e drill-down `#N:path[:offset:limit|:full]`.
- **Comandos registrados (2)**: `/pi-vcc` (`src/commands/pi-vcc.ts:6-42`), `/pi-vcc-recall` (`src/commands/vcc-recall.ts:15-28`).
- **Hooks Pi**: `session_before_compact`, `session_compact`, `context`, `before_agent_start` (`src/hooks/before-compact.ts:551-856`), `session_before_tree` (`src/hooks/before-tree.ts:16-80`).
- **Pipeline técnico**:
  1. **Calibração de tokens por sessão (`src/core/token-estimate.ts:18-38`)**: deriva `charsPerToken` real a partir de `sourceChars / preparation.tokensBefore`, limitado em `[2, 6]` (evitando erro sistemático do heurístico fixo `chars / 4` em código denso ou texto CJK).
  2. **Seleção de corte e resgate de cauda (`src/hooks/before-compact.ts:312-539`)**: suporta `smartKeepTail` (expande cauda entre 5k e 25k tokens se `keep:1` for curto) e `applyTailBudget` (recorta no limite seguro fora de `toolResult` quando não há âncora de usuário ou o turno final explode).
  3. **Extração estrutural + ranking sob orçamento (`src/core/summarize.ts:277-303`, `src/core/rank.ts:102-283`)**: gera seções `[Files And Changes]`, `[Commits]`, `[Tracked Commands]`, `[User Messages]` (mescláveis incrementalmente entre compactações) + transcrição breve ranqueada por sinal estrutural (edições `+34`, comandos de teste `+26`, exit code não-zero `+24`, git/gh workflow `+14`, resposta final de segmento `+14`, adjacência `+10/+7/+5`, penalidade para bash trivial `-16`), sob orçamento proporcional ao tamanho da transcrição (piso 1.100 tokens, teto 2.000 tokens).

## 3. Trechos Técnicos Relevantes

### 3.1 Calibração de `charsPerToken` sem dependência de tokenizer

```ts
// ~/source/pi-ext-ref-r2/02-sting8k-pi-vcc/pkg/package/src/core/token-estimate.ts:18-38
export const calibrateCharsPerToken = (
  sourceChars: number,
  sourceTokens: number | undefined,
): TokenEstimateCalibration => {
  if (!sourceTokens || sourceTokens <= 0 || sourceChars <= 0) {
    return { mode: "heuristic", charsPerToken: DEFAULT_CHARS_PER_TOKEN };
  }
  const rawCharsPerToken = sourceChars / sourceTokens;
  if (!Number.isFinite(rawCharsPerToken) || rawCharsPerToken <= 0) {
    return { mode: "heuristic", charsPerToken: DEFAULT_CHARS_PER_TOKEN };
  }
  return {
    mode: "calibrated",
    charsPerToken: clamp(rawCharsPerToken, MIN_CHARS_PER_TOKEN, MAX_CHARS_PER_TOKEN),
    sourceChars,
    sourceTokens,
    rawCharsPerToken,
  };
};
```

### 3.2 Pontuação estrutural determinística e penalidade para scaffolding

```ts
// ~/source/pi-ext-ref-r2/02-sting8k-pi-vcc/pkg/package/src/core/rank.ts:117-137
  if (block.kind === "tool_call") {
    const command = bashCommandFromBlock(block);
    if (EDIT_TOOL_RE.test(block.name)) add(ranked, 34, "edit-tool");
    else if (command && TEST_COMMAND_RE.test(command)) add(ranked, 26, "test-command");
    else if (READ_TOOL_RE.test(block.name)) add(ranked, 6, "read-tool");
    else add(ranked, 12, "tool-call");
    if (command && WORKFLOW_COMMAND_RE.test(command)) add(ranked, 14, "workflow-command");
    if (command && isTrivialOnlyBash(command)) add(ranked, -TRIVIAL_BASH_PENALTY, "trivial-bash");
  }
```

### 3.3 Proteção anti-ReDoS + orçamento de parede na busca

```ts
// ~/source/pi-ext-ref-r2/02-sting8k-pi-vcc/pkg/package/src/core/search-entries.ts:89-96
const safeRegex = (pattern: string): RegExp => {
  if (hasNestedQuantifier(pattern)) return new RegExp(escapeRegex(pattern), "i");
  try {
    return new RegExp(pattern, "i");
  } catch {
    return new RegExp(escapeRegex(pattern), "i");
  }
};
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `0` high, `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/index.ts`), `0` low.
- **Lifecycle npm**: nenhum script de instalação/empacotamento.
- **Rede / processos / `eval`**: `0` chamadas de rede, `0` `child_process`, `0` `eval`/`Function`, `0` acesso a credenciais ou keychain.
- **Observação menor**: quando `settings.debug === true` (desligado por padrão), grava snapshot em caminho fixo `/tmp/pi-vcc-debug.json` (`src/hooks/before-compact.ts:204`), o que em ambiente multiusuário é inseguro contra symlink em `/tmp` (nunca replicar esse padrão no Nycode).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead fixo por turno da extensão como distribuída: ~**280–340 tokens/turno** pela declaração e `description`/`parameters` da ferramenta `vcc_recall` (`src/tools/recall.ts:19-74`; inventário estima `178` tokens só nas strings escaneadas).
  - Economia na compactação: **0 tokens de LLM gastos** para gerar resumos (vs 1–2 chamadas completas de LLM no `compact()` padrão do Nycode).
  - Na adoção clean-room proposta (sem registrar ferramenta sempre-ativa `vcc_recall`): **0 tokens/turno** de overhead de schema; altera apenas o conteúdo da mensagem de resumo quando o modo determinístico ou fallback é acionado.
- **Latência**: ~1 ms mediana, ~11 ms p90 (totalmente síncrono/CPU local, sem round-trip de rede).
- **Manutenção**: baixíssima — TypeScript puro, `0` dependências externas, arquitetura modular limpa.

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` (`package.json:5`, `LICENSE`).
- **Viabilidade**: totalmente permissiva para adoção clean-room das ideias (calibração de `charsPerToken` e fallback/modo algorítmico determinístico).

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `@sting8k/pi-vcc@0.12.1` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Compactação padrão | Algorítmica determinística (0 LLM, ~1 ms), mas perde síntese semântica/prosa de raciocínio vs LLM. | **Melhor qualidade semântica no caso nominal**: sumarização via LLM (`packages/coding-agent/src/core/compaction/compaction.ts:971-1076`) + fold seletivo em camadas com arquivo NDJSON SHA-256 em `PR #464 (packages/coding-agent/src/core/compaction/{layered-fold.ts,archive-store.ts})`. |
| Resiliência quando a chamada LLM de compactação falha | **Sempre funciona offline / sob rate-limit / overflow** (0 chamadas LLM). | **Gap real (main e PR #464)**: `compact()` (`compaction.ts:971-1076`) e `layered-fold.ts` dependem obrigatoriamente de chamada LLM; em overflow de contexto, timeout, 429 ou modo offline, a compactação falha em vez de degradar para resumo determinístico estruturado. |
| Estimativa de tokens no corte | **Calibrada por sessão**: `calibrateCharsPerToken(sourceChars, tokensBefore)` limitado em `[2, 6]` (`src/core/token-estimate.ts:18-38`). | **Heurística fixa**: `estimateTokens()` (`compaction.ts:298-340`) usa divisão estática por `4` chars/token, subestimando código/JSON/CJK e gerando cortes imprecisos. |
| Recuperação de histórico compactado | `vcc_recall` sempre registrado (custo contínuo de ~300 tok/turno no schema). | `PR #464 (packages/coding-agent/src/core/compaction/archive-store.ts:194-295)` já fornece busca e materialização íntegra em arquivo NDJSON `0o600` (sem poluir o schema com ferramenta obrigatória). |

## 8. Veredito, Ação e Classe

- **Ação**: **MELHORAR existente** (não instalar a extensão nem adotar `vcc_recall` sempre-ativo; adotar em clean-room no `packages/coding-agent/src/core/compaction/`).
- **Classe**: **B** (altera o formato do resumo no caminho de fallback/opt-in e a calibração do loop de compactação; exige eval pareado).
- **Justificativa objetiva**: O Nycode (`main` + PR #464) já tem sumarização LLM e layered-fold com arquivo NDJSON imutável, mas carece de dois ganhos objetivos de alta alavancagem demonstrados com rigor por `pi-vcc`:
  1. **Calibração dinâmica de `charsPerToken`** em `packages/coding-agent/src/core/compaction/compaction.ts` usando a razão observada `sourceChars / tokensBefore` da própria sessão (clamped `[2, 6]`), com 0 dependências extras.
  2. **Compactador algorítmico determinístico (0-LLM)** em clean-room (`core/compaction/algorithmic-summary.ts`) usado (a) como **fallback automático fail-safe** quando a chamada LLM de `compact()` falha (overflow/rate-limit/offline) em vez de abortar a sessão, e (b) como modo **opt-in** (`compaction.mode: "algorithmic"`) validado por suite pareada em `packages/evals/evals/`.
