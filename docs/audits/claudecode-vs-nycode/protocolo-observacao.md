# Protocolo de Observação (PROPOSTA — NÃO EXECUTADA)

> **STATUS: PROPOSTA DOCUMENTAL NÃO EXECUTADA.**
> Nenhuma sessão do Claude Code (`claude`, `-p`, SDK ou proxy) e nenhuma rodada de benchmark foram executadas nesta auditoria. Este documento especifica o que permaneceu inobservável sob a regra de fonte pública e propõe um protocolo mínimo, barato e auditável que **exige aprovação explícita do dono** antes de qualquer execução.

---

## 1. O Que Ficou Inobservável Sem Este Protocolo

Os repositórios públicos (`anthropics/claude-code`, SDKs TS/Python), as 236 páginas oficiais (`code.claude.com/docs`, `platform.claude.com`), o `CHANGELOG.md` (448 versões), o `--help` do CLI (`2.1.332`), o `settings-schema.json` e os transcritos guardados do benchmark (`cc-vanilla 2.1.323`) respondem quase toda a superfície externa e de custo/acerto, mas deixam **6 lacunas técnicas mensuráveis apenas no fio (wire)**:

| # | O que não é observável nas fontes atuais | O que já sabemos indiretamente | Por que importa para o `nycode` |
|---|---|---|---|
| 1 | Decomposição exata em tokens do prefixo fixo de `17.515–17.882` tokens do `cc-vanilla` (`11.696` estáticos + `5.817` frios no turno 1 em S4/S5/S8) | Os transcritos `stream-json` gravam apenas os totais de `usage` (`cache_read=11.696`, `cache_write=5.817`), não os tamanhos individuais de `tools[]` vs `system[]` vs `messages[0]` | Determinar quanto dos `11,7k` está em schemas das 27 ferramentas vs instruções de sistema, e o que exatamente força `5,8k` frios no turno 1 em sessões limpas |
| 2 | Posicionamento exato dos `cache_control` breakpoints (`tools`, `system` estático/dinâmico, `messages`) e uso real de `ephemeral_1h` vs `ephemeral_5m` em API key vs OAuth na `v2.1.332` | Docs (`prompt-caching.md`) afirmam 1h em assinatura e 5m em API; no bench OAuth `2.1.323`, 100% dos writes foram `ephemeral_1h` | Confirmar se a diferença 1h vs 5m é puramente de plano OAuth vs API key e quantos breakpoints o CC `2.1.332` posiciona em `system[]` |
| 3 | Payloads reais de `context_management` (`clear_tool_uses_20250919`, `clear_thinking_20251015`, `compact_*`) e limiares numéricos exatos de limpeza incremental ("microcompactação") em sessões longas | `llm-gateway-protocol.md:221` e `costs.md:51` confirmam envio de `context_management` e clearing de tool results antigos, mas sem publicar os parâmetros `trigger`/`keep`/`clear_at_least` efetivos da `v2.1.332` | Calibrar o [Achado 18](achados/18-microcompactacao-e-context-editing-api.md) com parâmetros realistas sem quebrar cache em sessões curtas |
| 4 | Cabeçalhos HTTP exatos (`anthropic-beta`, `x-*`), versão de `inline-tools` / `message-threads` / `output_config`, e gatilhos no fio de `model_refusal_fallback` e `idleCompaction` | `monitoring-usage.md` documenta os eventos, mas não a lista exata de beta headers ativos por modelo na `v2.1.332` | Verificar se o CC usa algum header beta de cache/compaction que `packages/ai/src/api/anthropic-messages.ts` ainda não envia |
| 5 | Comparação **pareada no tempo** de `nycode 2.0.3` vs `cc-vanilla` em tarefas não saturadas — especialmente **TB2 Amostra 1 (24)**, **TB2 Amostra 2 (49×3)** e **Opus 5.5 (22)** | Nessas suítes existem apenas rodadas de Nycode pré-migração (`origem 1.5.2`, 2026-11-14..18); Base 42 e Hard 12 estão saturadas (>95%, ver `docs/bench/169-poder-cc-2026-11-24.md`) | Medir ganho real de `nycode 2.0.x` contra as referências `cc-vanilla` **já guardadas** em TB2/Opus (sem rerodar CC!) |
| 6 | Sobrecarga local de startup / latência TTFT por turno do `cc-vanilla 2.1.332` vs `nycode` na mesma máquina | `docs/bench/BASELINE-VANILLA-2026-11.md:202` registra "não medido" para startup/RSS do CC | Avaliar se `WarmQuery`/`SpareProcess` e lazy loading de startup valem o esforço em `-p` |

---

## 2. Métodos Propostos (Ordem de Preferência)

### Método A (Preferencial) — Telemetria Oficial First-Party `OTEL_LOG_RAW_API_BODIES=file:<dir>`

A documentação oficial do Claude Code (`https://code.claude.com/docs/en/monitoring-usage.md` L129 e L1885–1892; `settings-schema.json:1736-1739`) documenta um mecanismo nativo para gravar os corpos JSON das requisições/respostas da Anthropic Messages API em disco, **sem proxy MITM e sem modificar certificados TLS**:

- **Configuração (isolada em diretório descartável e conta API key dedicada, nunca OAuth do plano):**
  - `CLAUDE_CODE_ENABLE_TELEMETRY=1`
  - `OTEL_LOGS_EXPORTER=console` (ou coletor OTLP loopback descartável)
  - `OTEL_LOG_RAW_API_BODIES=file:/tmp/obs-cc-bodies`
  - Flags: `-p --no-session-persistence --max-budget-usd 0.50 --model claude-sonnet-5-5` (comparando perfil padrão vs `--bare` vs `--tools default`).
- **O que grava oficialmente:** `.request.json`, `.response.json` e `index.jsonl` (com `body_ref` sem truncamento; extended thinking já vem redigido pelo próprio CC).
- **Vantagens sobre proxy:** recurso documentado e suportado pelo fornecedor; zero risco de quebra de TLS pinning ou certificados customizados; captura o JSON estruturado exato (`system`, `tools`, `messages`, `context_management`, `output_config`, `thinking`).
- **Limitação:** não captura cabeçalhos HTTP de transporte (`anthropic-beta`, `x-*`) nem latência TCP/TLS bruta.

### Método B (Complementar) — Proxy HTTP/HTTPS Loopback via `ANTHROPIC_BASE_URL`

Apenas se o dono aprovar a medição dos cabeçalhos HTTP (`anthropic-beta`, `x-*`) e tempos de rede/TTFT que o Método A não registra:

- **Arquitetura:** proxy local Python/Node em `http://127.0.0.1:<porta>` apontado via `ANTHROPIC_BASE_URL=http://127.0.0.1:<porta>` que encaminha para `https://api.anthropic.com` (sem MITM de TLS no cliente — apenas HTTP local para HTTPS upstream).
- **Filtro estrito de privacidade e legalidade (obrigatório no proxy):**
  1. **Descartar em memória** qualquer `x-api-key`, `authorization` ou cookie (nunca gravar em disco).
  2. **Não persistir texto verbatim do system prompt nem de descrições proprietárias das tools do CC**: o proxy (ou script pós-processador imediato sobre o Método A) deve calcular **apenas estatísticas estruturais numéricas** (número de blocos em `system[]`, contagem de bytes e tokens `o200k_base` / `cl100k_base` por bloco, posições de `cache_control` e seus `ttl`, nomes das tools e tokens por schema, nomes de `anthropic-beta`, presença/parâmetros de `context_management`, TTFT em ms e `usage` retornado) e **apagar os corpos brutos imediatamente** após gerar o resumo JSON numérico.

### Método C (Zero Execução do CC) — Medir `nycode 2.0.x` nas Tarefas TB2 Já Guardadas

Antes de qualquer nova captura do CC, o maior ganho científico com zero risco de ToS é rodar **apenas o braço `nycode`** (em `main`) sobre as tarefas já congeladas em `~/.local/state/bench/tb2-sample-2026-11/` (`tasks.txt` da Amostra 1 — 24 tarefas k1 — e Amostra 2 — 49 tarefas k3), comparando contra as referências `cc-vanilla` já salvas (respeitando integralmente a regra de 2026-11-25 de **nunca rerodar `cc-vanilla`**).

---

## 3. Plano de Sondas Mínimas e Custo Estimado em US$

Preços base `claude-sonnet-5-5` (verificados em [comportamento.md](comportamento.md)): input `$2/MTok`, output `$10/MTok`, cache read `$0,10/MTok`, cache write 5m `$2,50/MTok`, cache write 1h `$4,00/MTok`.

| Sonda | Escopo | Turnos | Tokens estimados | Custo est. (US$) | Pergunta respondida |
|---|---|---:|---|---:|---|
| **P1 — Baseline `-p` limpo** | Prompt mínimo (`"Responda OK"`) em `/tmp/empty` via API key (Método A + opcional B) | 1 | ~18k cw + 20 out | ~$0,05–$0,08 | Decomposição exata de `system[]` vs `tools[]`, breakpoints `cache_control`, `anthropic-beta` e TTL em API key |
| **P2 — `--bare` vs padrão** | Mesmo prompt com `--bare` | 1 | ~4k cw + 20 out | ~$0,01–$0,02 | Diferença exata de prefixo e ferramentas em modo mínimo |
| **P3 — Multi-turno + ferramenta** | 3 turnos (`Read` + `Bash` + resposta) em repo sintético de 3 arquivos | 3 | ~22k cw + 40k cr + 400 out | ~$0,07–$0,10 | Estabilidade de prefixo entre turnos, `--system-prompt-snapshot`, e contagem de tool results |
| **P4 — Sessão longa (Context Editing)** | 12–15 turnos gerando ~60–100k tokens de `tool_result` sintético com `--autocompact 100000` | 15 | ~120k cw + 700k cr + 3k out | ~$0,55–$0,90 | Observação direta de `context_management` (`clear_tool_uses_20250919`, `compact_*`) e limiar real |
| **P5 — Startup/RSS offline (sem API)** | 5× `claude --version` e `claude --help` sob `/usr/bin/time -v` | 0 | 0 | **$0,00** | Tempo de partida frio/quente e pico de RSS vs `nycode` |
| **Subtotal Sondas Wire (P1–P5)** | — | **20** | — | **~$0,68–$1,10** (teto rígido `--max-budget-usd` total: **$2,00**) | Fecha lacunas #1, #2, #3, #4 e #6 |
| **Opcional M1 — `nycode` em TB2 Amostra 1** | Somente braço `nycode` (24 tarefas, k1), comparado ao `cc-vanilla` já guardado | ~125 | ~1,4× custo Nycode pré-migração (estimado menor pelo prefixo 5,5k) | **~$1,20–$1,60** | Fecha lacuna #5 em TB2 Amostra 1 sem tocar CC |
| **Opcional M2 — `nycode` em TB2 Amostra 2** | Somente braço `nycode` (49 tarefas, k3 = 147 runs), comparado ao `cc-vanilla` já guardado | ~1.100 | Prefixo ~5,5k | **~$3,50–$4,50** | Fecha lacuna #5 em TB2 Amostra 2 (alta potência estatística!) |

---

## 4. Riscos de Termos de Serviço (ToS) e Salvaguardas Obrigatórias

O `LICENSE.md` do Claude Code vincula o uso aos **Anthropic Commercial Terms of Service** (`https://www.anthropic.com/legal/commercial-terms`). Antes de aprovar P1–P4, o dono deve avaliar três riscos jurídicos concretos:

1. **Cláusula de engenharia reversa / extração de prompts:** interceptar o tráfego de um produto proprietário da Anthropic para extrair, copiar ou reutilizar o texto do system prompt ou das descrições proprietárias de ferramentas viola os Commercial Terms e a regra legal desta auditoria.
   - **Mitigação obrigatória:** nunca extrair, armazenar, citar ou reutilizar texto proprietário de `system[]` ou `tools[].description`. Extrair **exclusivamente métricas agregadas e mecânicas** (contagens de bytes/tokens por categoria, posições de `cache_control`, nomes de parâmetros de API pública documentada em `platform.claude.com` como `context_management` e `anthropic-beta`, e latências), descartando os arquivos `.request.json`/`.response.json` imediatamente após a agregação.
2. **Cláusula de construção de produto concorrente:** o uso da conta/API do Claude Code para fins de benchmark competitivo pode ter restrições específicas nos Commercial Terms ou Consumer Terms vigentes na data de execução.
   - **Mitigação obrigatória:** revisar a cláusula vigente dos Commercial Terms antes de executar P1–P4; preferir o Método A (`OTEL_LOG_RAW_API_BODIES`, recurso documentado de observabilidade para usuários da própria API) e usar exclusivamente uma chave de API (`ANTHROPIC_API_KEY`) sob a mesma organização/workspace autorizada pelo dono — **nunca** token OAuth de plano consumidor e **nunca** misturar OAuth e API key na mesma comparação (`docs/bench/RUNBOOK.md:48`).
3. **Vazamento acidental de credenciais ou payloads:** `OTEL_LOG_RAW_API_BODIES=file:<dir>` grava históricos completos em texto claro em disco.
   - **Mitigação obrigatória:** executar em `/tmp` com permissão `0700`, diretório de projeto sintético vazio (sem segredos nem `.env`), sem nenhum arquivo real do repositório, e remover o diretório temporário ao encerrar o script de agregação.

---

## 5. O Que Exige Aprovação Explícita do Dono

Nenhuma das ações abaixo pode ser executada autonomamente sem confirmação explícita do dono:

1. [ ] **Aprovação jurídica/ToS** para executar as sondas P1–P4 em conta API key dedicada, escolhendo entre:
   - Apenas **Método A** (`OTEL_LOG_RAW_API_BODIES=file:<dir>`, sem proxy); ou
   - **Método A + Método B** (adiciona proxy loopback `ANTHROPIC_BASE_URL` só para headers `anthropic-beta` e TTFT).
2. [ ] **Aprovação de orçamento explícito** (`--budget-usd 2.00` para P1–P4; e, separadamente, `--budget-usd 2.00` para M1 TB2-24 ou `--budget-usd 6.00` para M2 TB2-49×3 rodando apenas `nycode`).
3. [ ] **Aprovação da política de retenção zero de texto bruto** (confirmar que apenas o JSON agregado de contagens de tokens/breakpoints/headers pode ser salvo em `docs/audits/claudecode-vs-nycode/`).
4. [ ] **Aprovação separada** para qualquer rodada de benchmark em suíte não saturada nova (conforme `docs/bench/169-poder-cc-2026-11-24.md:75-79`), lembrando que a regra de 2026-11-25 proíbe rerodar `cc-vanilla` em tarefas já guardadas salvo pedido explícito.
