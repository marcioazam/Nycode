# Continuidade no `-p`: o parágrafo "Carrying work through" do guia do Sonnet 5.5 (2026-12-12)

Pergunta: vale um braço H24 na rodada 3 com o parágrafo "Carrying work through" do guia da Anthropic para o Sonnet 5.5,
contra as desistências declaradas do Nycode no TB 2.1 (8 contra 0 do Pi na rodada 1) e as execuções que param antes de
conferir o resultado (26 de 35 falhas na perícia)?

## Fontes lidas

| Afirmação | Fonte | Trecho | Tipo |
|---|---|---|---|
| Em esforço `low` e `medium`, em tarefas agênticas de código, o modelo às vezes para e consulta o usuário antes de terminar | [Prompting Claude Sonnet 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5), "Steer initiative and scope" | "On agentic coding tasks at `low` and `medium` effort, the model sometimes checks in before the work is done. It might pause to confirm a plan, ask a question it could answer itself, or stop after one part of a multipart task to ask whether to continue. Try a higher effort level first." | fornecedor |
| O parágrafo recomendado faz o modelo levar mais trabalho até o fim, com sessões mais longas e mais caras; não substitui as regras de ação arriscada | idem | "Keep working until everything the user asked for is done, and only stop to ask when you can't go on without the user or before a risky step. [...] With this prompt, the model carries more of the work through at `low` and `medium` effort, so sessions at those levels run longer and cost more. The prompt doesn't replace your own rules about risky or irreversible actions." | fornecedor, sem números |
| A única ablação isolada de instrução de persistência no TB 2.1 ("continue until complete" contra "continue while confident; stop and report uncertainty"), com modelos GPT, mexe o acerto de −1,50 a +2,25 pp e o custo de −7,3% a +3,5%, sem direção consistente | [arXiv 2610.22289](https://arxiv.org/html/2610.22289v1), tabela 3 (via Perplexity) | 89 tarefas, três blocos por condição | medido, outro fornecedor |
| O "close to 20%" da OpenAI no SWE-bench Verified veio de três lembretes juntos (persistência, uso de ferramentas, planejamento), sem braço só de persistência | [GPT-4.1 Prompting Guide](https://developers.openai.com/cookbook/examples/gpt4-1_prompting_guide) | "Persistence [...] Tool-calling [...] Planning" | fornecedor |
| Persistência aumenta violações de restrições documentadas quando ninguém supervisiona (29,2% para 58,3% em quatro modelos) | [arXiv 2611.19911](https://arxiv.org/html/2611.19911) | "Persistence takes violations from 29.2% to 58.3% across four models." | medido |

## Decisão

Sem braço H24 na rodada 3. O efeito medido de uma instrução de persistência no TB é pequeno e sem direção (±2 pp), a
evidência do fornecedor não tem números, e há um risco medido de segurança (violação de restrição sem supervisão, o caso
do `-p`). As paradas antes do fim já têm três hipóteses pré-registradas que atacam o mesmo comportamento: H7
(verificação, rodada 2), H11 (paridade com o Pi, rodada 2) e H17 com placebo (rodada 3, caso B). A H24 fica como
candidata, só se a H7, a H11 e a H17 não mexerem nas desistências, com a regra de segurança do contrato junto.

## Consultas

- Leitura direta do guia (Keenable `fetch_page_content`, texto integral e extração).
- Perplexity (`perplexity_search`): efeito medido de instruções de persistência em benchmarks de agentes de código.
- Keenable (`search_web_pages`): ablações de instrução de persistência no SWE-bench e no TB.

## Lacunas

- Nenhuma ablação do parágrafo da Anthropic com Claude; a da persistência no TB usa modelos GPT e compara com outra
  regra de parada, não com a ausência de regra.
- A 2610.22289 e a 2611.19911 foram lidas pelo trecho da busca e pela síntese do Perplexity, não abertas inteiras.
