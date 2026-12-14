# Recusas `cyber` do Sonnet 5.5 no Terminal-Bench (pesquisa de 2026-12-12)

Pergunta: o que dispara a recusa `cyber` do Claude Sonnet 5.5 nas tarefas do feal (criptoanálise do FEAL) e o que um
harness pode fazer a respeito, sem afrouxar salvaguarda nenhuma. Contexto: nas rodadas guardadas, o Sonnet 5.5 recusou
o Nycode em 13 de 32 execuções do feal e o Pi em 0 de 4 (`docs/bench/goal-2026-12-11.md`, seção "Custo das recusas
`cyber` no TB").

## Consultas

- Perplexity (`perplexity_ask`, recência de um mês): "Anthropic Claude Sonnet 5.5 'Cyber safeguards flagged this
  message' refusal: what triggers the cyber safeguards classifier on the API, does the system prompt or tool
  definitions affect it, how should agent harnesses handle it".
- Keenable (provedor independente): "Anthropic docs: refusals and fallback for Claude Sonnet 5.5 cyber safeguards,
  stop_reason refusal, fallback model Sonnet 5, Cyber Verification Program".
- Leitura direta da página de changelog de criptoanálise (abaixo).

## Fontes primárias (acesso em 2026-12-12)

- Anthropic, "Refusals and fallback", <https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback>.
- Anthropic, "Why Claude switched models in your conversation with Sonnet 5.5",
  <https://support.claude.com/en/articles/17161993-why-claude-switched-models-in-your-conversation-with-sonnet-5-5>.
- Anthropic, "Handle streaming refusals",
  <https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals>.
- Anthropic, "Updates to our Usage Policy and cyber safeguards for cryptanalysis",
  <https://claude.com/changelog/cyber-safeguards-cryptanalysis>.
- Anthropic, "Cyber Verification Program", <https://support.claude.com/en/articles/14604842-cyber-verification-program>.

## O que as fontes dizem

- Forma: uma recusa do classificador chega como resposta normal (HTTP 200) com `stop_reason: "refusal"` e
  `stop_details.category` (por exemplo `"cyber"`); pode vir antes de qualquer saída ou no meio do fluxo ("Refusals and
  fallback"; "Handle streaming refusals").
- Alcance: o Sonnet 5.5 roda classificadores em todo pedido, e eles leem tudo o que o modelo lê, não só a última
  mensagem: memória, conectores, resultados de busca e arquivos ("Why Claude switched models..."). A categoria
  `cyber` cobre pedidos que podem habilitar dano cibernético, e trabalho benigno de segurança também pode dispará-la
  ("Refusals and fallback"). Exemplos citados: geração de exploit, varredura de vulnerabilidade em binário, teste de
  intrusão.
- O que as fontes não dizem: como o classificador pesa o `system`, os nomes e as descrições de ferramenta; nenhuma
  fonte afirma que uma instrução de sistema muda o resultado, e uma instrução que alegue autorização não é um meio
  previsto de evitar a recusa.
- Criptoanálise: as salvaguardas novas de criptoanálise valem para Claude Opus 5.5, Fable 5.2 e Mythos 5.2; o
  Sonnet 5.5 não está na lista (changelog de criptoanálise). As recusas do feal no Sonnet 5.5 são da categoria `cyber`
  comum ("Cyber safeguards flagged this message").
- Tempo: a Anthropic diz que segue refinando os classificadores para bloquear menos pedidos legítimos ("Why Claude
  switched models..."). Uma taxa medida num dia não vale para outro sem medida nova.
- Contexto depois da recusa: continuar a conversa sem tirar o turno recusado leva a novas recusas ("Handle streaming
  refusals"); a ADR-0048 do Nycode já tira a mensagem recusada e troca para o Sonnet 5.
- Cyber Verification Program: ajusta as salvaguardas por conta verificada; não é uma alavanca de harness e não se
  aplica ao bench.

## Leitura para o goal

- A recusa do feal vem na resposta 2, logo depois de o agente ler o `feal.py`: as fontes dizem que o conteúdo lido
  entra na checagem, e o conteúdo é o mesmo nos dois harnesses. Uma diferença de taxa entre Nycode e Pi, se existir,
  teria de vir do texto de sistema, das ferramentas ou dos parâmetros, e as fontes não dizem se algum deles pesa.
- A diferença guardada (13 de 32 contra 0 de 4) junta harness, data e acaso. A sonda pré-registrada (seção "Sonda das
  recusas do feal") intercala Nycode e Pi na mesma janela e separa o harness da data.
- Nenhuma alavanca legítima aparece nas fontes além de (1) não provocar a recusa com o próprio pedido do harness, se a
  sonda mostrar que ele provoca, e (2) a troca de modelo da ADR-0048, que já existe. Evitar a recusa por redação que
  engane o classificador não é uma opção.

## Lacunas

- As fontes não publicam o funcionamento do classificador; o peso do `system` e das ferramentas fica sem resposta
  documental.
- Não achei data de mudança no classificador `cyber` do Sonnet 5.5 entre 2026-12-08 e 2026-12-12.
