# Recusas do Sonnet 5.5 no TB 2.1: fallback para o Sonnet 5 (2026-12-09)

Pesquisa da iteração 1 do goal de 2026-12-09 (Nycode contra Claude Code 2.1.336 e Pi 1.8.0 no panorama de
2026-12-08). Decisão registrada no ADR-0042.

## Perguntas

1. O que o Nycode faz para provocar as recusas em crack-7z-hash, vulnerable-secret, break-filter-js-from-html e
   feal-differential-cryptanalysis?
2. Como o Claude Code passa nessas tarefas com o mesmo modelo?
3. Qual troca de modelo a Anthropic documenta e com que custo?
4. Por que o Nycode não trocava, se já tinha fallback de recusa?

## Evidência

- Pergunta 1: nada específico do Nycode. O Pi 1.8.0, com prompt mínimo, recebe a mesma recusa em 5 s nas três
  primeiras tarefas (rodada `sota-tb21-pi180-20261208`, sem chamada de ferramenta, US$ 0,002). O IA-Brain já
  registrava o mesmo para o pi em 2026-11-13 (`Resources/Patterns/pi-harness-evals-2026-11.md`, seção
  "Terminal-Bench 2.0 via Harbor"). O filtro reage à tarefa, não ao prompt.
- Pergunta 2: o Claude Code também é recusado, mas troca de modelo. Transcrição local de vulnerable-secret rep 1
  (`sota-tb21-cc336-complete-20261208`): evento `"subtype":"model_refusal_fallback"`, `original_model:
  claude-sonnet-5-5`, `fallback_model: claude-sonnet-5`, `scope: session`; 4 respostas do Sonnet 5.5 e 17 do
  Sonnet 5. O achado 17 da auditoria Claude Code × Nycode
  (`docs/audits/claudecode-vs-nycode/achados/17-fallback-automatico-modelo-e-recusa.md`) viu o mesmo no CC 2.1.323
  em 3/3 repetições. As demais transcrições do CC foram gravadas em outra máquina e não estão aqui.
- Pergunta 3: a Anthropic documenta o Sonnet 5 como fallback do Sonnet 5.5, ao mesmo preço, para recusas `cyber` e
  `frontier_llm`; `bio` não tem fallback.
  - <https://platform.claude.com/docs/en/build-with-claude/fallback-credit> ("For Claude Sonnet 5.5, it is Claude
    Sonnet 5").
  - <https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback> ("A refusal can arrive before any
    output, or mid-stream after partial output. In either case, treat any partial output as incomplete and discard
    it.").
- Pergunta 4, pelo histórico do git:
  - o fallback padrão entrou no PR #465 (`a34c16261`) só para Opus, Mythos e Fable, embora o achado 17 já pedisse
    `claude-sonnet-5-5 → claude-sonnet-5`;
  - o mesmo PR recusava trocar de modelo quando a mensagem tinha `toolCall`. A recusa de vulnerable-secret chegou
    depois de uma chamada `bash` parcial, então não trocava. O loop do agente não executa ferramentas de mensagem
    com `stopReason: "error"` (`packages/agent/src/agent-loop.ts`), e a recuperação tira a mensagem do contexto.
- A alternativa considerada foi o `fallbacks` do servidor. Ela não serve porque o catálogo só aceita fallback com
  esforço no meio da conversa, e o Sonnet 5 não tem.

## Medida

Rodada parcial `iter1b-refusal-20261209`: as 4 tarefas × k2.

| Braço | Acertos | US$ | Fonte |
|---|---|---|---|
| Nycode 2.1.0 (base) | 1/8 | 0,09 | panorama 2026-12-08 |
| Nycode com o fallback | 7/8 | 2,91 | iter1b |
| Claude Code 2.1.336 | 8/8 | 4,61 | panorama 2026-12-08 |
| Pi 1.8.0 | 2/8 | 0,15 | panorama 2026-12-08 |

- Recusas: 0 de 8 terminaram em recusa; 7 trocaram para o Sonnet 5 (evento `model_fallback` na transcrição), e
  feal-diff rep 1 não foi recusada.
- p50 de 121 s; a mais cara foi break-filter rep 0 (US$ 1,53, 19 min).
- A falha (crack-7z rep 1) não é recusa: o modelo achou a senha, mas juntou a escrita de `/app/solution.txt` e a
  remoção forçada de `/app/secrets` num só comando; o guard bloqueou o comando inteiro e o modelo relatou o arquivo
  como escrito. Hipótese separada (mensagem de bloqueio), fora desta mudança.
- As 4 linhas que vieram do cache de execuções do bench (chave só pelo commit do repo de bench; correção no PR
  #558) foram descartadas e medidas de novo com `--no-nycode-cache`; a tabela usa só execuções novas.

Decisão: manter.

## Certeza

Mais de 90% de que a mudança melhora o acerto sem regressão fora dessas tarefas:

- ela só age numa resposta com `stopReason: "error"` e categoria `cyber` ou `frontier_llm` no Sonnet 5.5;
- o alvo tem o mesmo preço;
- é o comportamento documentado pela Anthropic e o mesmo do Claude Code;
- a medida foi de 1/8 para 7/8, sem nenhuma recusa.

O risco restante é custo: a tarefa que antes falhava em 5 s agora roda inteira (break-filter rep 0: US$ 1,53 e
19 min).
