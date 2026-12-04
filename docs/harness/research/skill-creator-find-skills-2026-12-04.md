# skill-creator e find-skills: pesquisa SOTA e decisão núcleo × harness (2026-12-04)

Pedido do dono: procurar e construir uma skill que cria skills e uma que acha skills, deixá-las no estado da arte e
decidir se entram no núcleo ou no harness pessoal.

## Decisão

| Peça | Onde | Invocação | Por quê |
|---|---|---|---|
| `skill-creator` | Núcleo (`packages/coding-agent/resources/skills/skill-creator/`), classe `core` em `specs/0005-core-scope.md` | oculta (`/skill:skill-creator`) | Serve a qualquer projeto, usa só ferramentas embarcadas e o próprio `nycode --mode json`; o Codex embute uma `skill-creator` pelo mesmo motivo. Oculta porque o uso é raro e a descrição visível custaria contexto em todo turno; a página `docs/skills.md` aponta para ela. |
| `find-skills` | Harness pessoal (`~/.nycode/agent/skills/find-skills/`) | oculta, como já estava (auditoria de 2026-11-26) | Depende de um serviço de terceiros (skills.sh) e do CLI `skills` do npm, e a instalação passa pela política pessoal de triagem (`presente-de-grego`). A regra 1 de `specs/0005-core-scope.md` tira do núcleo peça que exige serviço externo. |

Custo por turno: zero nas duas (ocultas não entram no prompt nem na descrição da ferramenta `skill`:
`src/core/skills.ts`, `src/extensions/skills-compat/skill-tool.ts`). O gate `instruction-budget` conta mesmo assim o
frontmatter de skills ocultas (+74 tokens), então o PR leva o rótulo `budget-increase` e o baseline foi regravado.

## Fontes primárias lidas

| Fonte | Versão lida | O que entrou |
|---|---|---|
| Anthropic `anthropics/skills`, `skills/skill-creator` | commit `6e83444` (2026-12-01), Apache-2.0 | ciclo de evals com e sem a skill, linha de base = versão antiga ao atualizar, consultas negativas "quase acerto", divisão 60/40 treino/validação com 3 execuções por consulta, escolha da descrição pela validação |
| OpenAI `openai/codex`, `codex-rs/skills/src/assets/samples/skill-creator` e `skill-installer` | commit `0192da5` (2026-12-04), Apache-2.0 | preservar escopo e autorização do usuário, especificidade proporcional ao risco, descrição discriminante, teste independente em área temporária |
| Agent Skills, `docs/skill-creation/*` | commit `83021e2` (2026-11-04), CC-BY-4.0 | partir de conhecimento real (correções, runbooks, histórico de fixes), padrões em vez de menus, desenho de scripts para agentes, laço de otimização da descrição |
| SkillsBench, [arXiv 2602.12670](https://arxiv.org/abs/2602.12670) v4, seção 5.1.1 e apêndice D.6 | PDF lido em 2026-12-04 | skills geradas pelo próprio agente com a skill-creator da Anthropic ficaram abaixo da linha de base sem skill (−8,1 pp Claude Code + Opus 4.7, −11,3 pp Codex + GPT-5.5, −11,5 pp Gemini CLI + Gemini 3.1 Pro); curadas, +18,2 a +24,8 pp; causas: pacote não descoberto, autoria que toma o lugar da solução, conteúdo errado com confiança |
| Vercel `vercel-labs/skills` (CLI `skills` 1.10.1, `skills/find-skills`) | commit `71e158f` (2026-12-04), MIT | busca `skills find`, `add --list` sem instalar, `DISABLE_TELEMETRY=1`, pin por commit; o destino `-a pi -g` é `~/.agents/skills/`, que o Nycode não lê (`docs/skills.md`) |

Buscas: Perplexity (`perplexity_search`, `perplexity_ask`) e Keenable (`search_web_pages`, `fetch_page_content`), mais
clones rasos dos repositórios acima em `/tmp/skillsrc`. A afirmação do Perplexity sobre SkillsBench foi conferida no
PDF (linhas da seção 5.1.1); a de que `openai/skills` foi descontinuado em favor de `openai/plugins` veio só do
Perplexity e de um diretório secundário, e ficou como nota na `find-skills`, não como regra.

## O que a versão do Nycode faz diferente

- `skill-creator` começa por decidir se a skill vale a pena e exige fonte para cada regra, por causa do resultado do
  SkillsBench; sem fonte, faz a tarefa direto e só depois captura a skill da execução real.
- Os evals usam o próprio CLI: braços com `--no-skills` e `NYCODE_SUBAGENT_NO_SKILLS=1` (o `--no-skills` sozinho
  não cobre os diretórios que a extensão `skills-compat` entrega nem a ferramenta `skill`; a skill forçada com `/skill:<nome>` mede o conteúdo, não o
  roteamento) e sondas de gatilho em modo JSON com ferramentas só de leitura, `--max-turns 4` e
  `--max-budget-usd`, que param no primeiro `skill`/`read` da skill e distinguem erro de "não carregou".
- `find-skills` deixou de mandar instalar com `npx skills add -g -a pi` (ia para um diretório que o Nycode não lê e,
  sem `-a`, espalhava a skill por todos os agentes), fixa a versão do CLI, desliga a telemetria e instala só o commit
  revisado pelo `presente-de-grego`, oculta por padrão.

## Evidência de execução (2026-12-04, `anthropic/claude-sonnet-5`)

- E2E da `skill-creator`: `nycode --mode json --no-session --no-skills --skill <skill-creator> "/skill:skill-creator ..."`
  num repositório temporário com um `CONTRIBUTING.md` criou `.nycode/skills/changelog-entry/SKILL.md` fundamentada só
  nesse arquivo, validou o frontmatter e relatou o que não rodou; custo US$ 0,08.
- A primeira tentativa achou um defeito real: a descrição tinha `:` seguido de espaço sem aspas, o YAML quebrou e a skill não carregou
  (erro no stderr). Corrigido e virou o aviso "YAML gotcha" do passo 3.
- Uma skill sem `description` passada com `--skill` foi ignorada sem aviso no stderr do modo JSON; por isso o passo 5
  confere a expansão de `/skill:<nome>` na primeira mensagem do usuário no fluxo JSON.
- Sonda de gatilho: com `--max-turns 2` o modelo gastou os turnos explorando o diretório e não carregou skill nenhuma
  (falso negativo); com 4 turnos no repositório real, carregou `diagnose` num caso positivo e também num negativo
  ("renomear variável"). Uma execução por consulta é ruído, daí as 3 execuções e a divisão fixa.
- `npx -y skills@1.10.1 find "skill creator"` e `add anthropics/skills --list` rodaram sem instalar nada.

- Revisão (`code-reviewer`, gemini-4-carbon): a sonda contava erro de provedor como "não carregou" (um turno com
  erro também emite `turn_end`), não parava no primeiro acerto, não normalizava `/skill:<nome>` e casava vizinhos
  (`pr-foo`); o modo headless quase não mostra erros de carga. Corrigido e conferido com um `nycode` falso em
  `/tmp/sc-probe2` (acerto, `read`, vizinho, erro, falha sem eventos; parada em 0,2 s).

## Limites

- Sem eval pareado com e sem as duas skills: medir ganho exige orçamento do dono (regra de custo do harness).
- A versão 1.10.1 do CLI `skills` é a fixada; atualizar exige ler as notas de versão.
