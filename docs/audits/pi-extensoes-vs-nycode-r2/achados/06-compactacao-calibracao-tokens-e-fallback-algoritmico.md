# Achado 06 (`Classe B`): Calibração Adaptativa de `charsPerToken` e Fallback/Modo Opt-In de Compactação Algorítmica (0-LLM)

## 1. Origem e Motivação

- **Pacote de origem:** `#02 @sting8k/pi-vcc@0.12.1` ([ficha 02](../fichas/02-sting8k-pi-vcc.md)), licença `MIT`.
- **Ação:** `MELHORAR existente` (clean-room sobre `packages/coding-agent/src/core/compaction/`).
- **Classe:** `Classe B` (altera caminho de compactação de contexto; **exige eval pareado** antes de qualquer habilitação por padrão).
- **Por que o pacote em si foi descartado:** `pi-vcc` substitui a sumarização LLM por padrão sem provar preservação de nuances em prosa, adiciona uma ferramenta sempre ativa (`vcc_recall`, `178` tok/turno) redundante com `PR #464 (packages/coding-agent/src/core/compaction/archive-store.ts)` e `PR #464 (packages/coding-agent/src/extensions/context-index/)`. Ainda assim, duas técnicas puramente algorítmicas (`package/src/core/token-estimate.ts:18-38` e `package/src/core/rank.ts:102-283`) fecham uma lacuna real de resiliência.

## 2. Benefício e Problema Concreto

1. **Estimativa fixa `chars / 4` distorce cortes em código e CJK:** em `packages/coding-agent/src/core/compaction/compaction.ts:298-340`, a estimativa fixa de `4 chars/token` subestima ou superestima o ponto de corte em sessões densas de código/JSON/CJK. Quando a sessão já dispõe do `usage.input` real do último turno (`tokensBefore`), calibrar `charsPerToken = clamp(sourceChars / tokensBefore, 2, 6)` reduz o erro de estimativa sem custo adicional.
2. **Falha total quando o LLM de compactação está indisponível:** em `packages/coding-agent/src/core/compaction/compaction.ts:971-1076`, se a chamada LLM de `compact()` falha por context overflow, `429`, timeout ou modo offline, a compactação aborta e pode travar a sessão. Um compactador algorítmico determinístico (0-LLM, `~1 ms`, preservando objetivo inicial, última intenção do usuário, arquivos tocados, erros ativos e decisões ancoradas por pontuação estrutural) serve como **fallback fail-safe automático** em erro de provedor e como modo opt-in (`compaction.mode: "algorithmic"`).

## 3. Custo (Tokens, Latência e Manutenção)

- **Tokens/turno de schema:** `0` (`o200k_base`) — nenhuma nova ferramenta exposta no schema (reaproveita `archive-store.ts` do PR #464 se o usuário precisar inspecionar histórico arquivado).
- **Latência:** `~1 ms` no modo/fallback algorítmico (vs vários segundos na chamada LLM).
- **Manutenção:** `~300–350` LOC em novo módulo `packages/coding-agent/src/core/compaction/algorithmic-summary.ts`, `0` dependências novas.

## 4. Riscos e Mitigações

- **Risco:** resumo puramente extrativo/algorítmico pode perder nuances implícitas em discussões longas de design (regressão de assertividade se virasse padrão sem eval).
- **Mitigação:** manter a compactação LLM (e `layered-fold.ts` do PR #464) como **padrão absoluto**; usar `algorithmic-summary.ts` apenas (a) como fallback automático quando a chamada LLM falhar/timeout/overflow e (b) quando explicitamente escolhido via configuração `compaction.mode: "algorithmic"`.

## 5. Especificação Técnica (Arquivos e Mudanças)

- `packages/coding-agent/src/core/compaction/compaction.ts`:
  - Calibrar `charsPerToken` via `clamp(sourceChars / tokensBefore, 2, 6)` quando `tokensBefore > 0` estiver disponível no último uso reportado pelo provedor.
  - Em `compact()`, capturar erro recuperável do LLM sumarizador (overflow/429/rede/timeout) e acionar `buildAlgorithmicSummary(...)` como fallback fail-safe sinalizado nos metadados da entrada de compactação (`mode: "algorithmic-fallback"`).
- `packages/coding-agent/src/core/compaction/algorithmic-summary.ts` (novo):
  - Pontuação determinística pura (0-LLM, 0 deps) selecionando: prompt/objetivo raiz, últimas mensagens do usuário, caminhos de arquivos modificados/lidos, comandos/erros não resolvidos e blocos de decisão dentro do orçamento de caracteres calibrado.
- `packages/coding-agent/src/core/compaction/index.ts`: exportar `buildAlgorithmicSummary` e o calibrador `estimateCalibratedCharsPerToken`.

## 6. Plano de Testes e Eval

- **Testes unitários determinísticos (`packages/coding-agent/test/core/compaction/`):**
  - Calibração `charsPerToken` respeitando clamp `[2, 6]` e fallback seguro para `4` sem `tokensBefore`.
  - Fallback fail-safe acionado quando o provedor lança `429` ou context overflow durante `compact()`, produzindo resumo não-vazio com arquivos e erros preservados.
  - Modo opt-in `algorithmic` completando em `< 20 ms` com `0` chamadas ao provedor.
- **Eval pareado obrigatório (Classe B — `packages/evals/evals/compaction-algorithmic-fallback.eval.ts` + `bench/run.py --tier pr`):**
  - Comparar baseline (`compaction` LLM padrão) vs candidato (`calibrado + fallback/opt-in algorítmico`) em sessões longas de código: medir retenção factual pós-compactação (arquivos, símbolo-alvo, erro pendente), taxa de recuperação sob falha simulada de compactação (target `100%` vs `0%` no baseline), delta de tokens e latência.

## 7. Critérios de Aceite, Rollback, Prioridade e Tamanho

- **Aceite:** 0 regressão de assertividade no eval pareado em modo padrão; `100%` de recuperação no cenário de falha LLM de `compact()`; latência `< 20 ms` no modo algorítmico; `npm run check` e `./test.sh` verdes.
- **Rollback:** `git revert` atômico ou configuração `compaction.mode: "llm"` desabilitando o modo opt-in.
- **Prioridade:** `P2` (resiliência operacional + precisão de corte de compactação).
- **Tamanho:** `M` (`~350` LOC + testes + eval pareado).
