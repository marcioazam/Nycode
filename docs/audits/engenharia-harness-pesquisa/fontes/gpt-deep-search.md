# Harnesses de agentes como infraestrutura: arquitetura para máxima assertividade, economia, segurança, resiliência, performance e leveza

## Tese executiva, pressupostos e critérios de projeto

Este relatório revisa e amplia o documento-base anexado, preservando sua premissa central: um *agent harness* de produção não deve ser entendido como “um chat com ferramentas”, mas como uma **infraestrutura de execução delegada** que transforma intenção em ações sobre código, arquivos, processos, rede, credenciais, serviços externos e outros agentes. A principal atualização proposta é elevar **assertividade** e **economia** ao mesmo nível de segurança, resiliência, performance e leveza. O documento original já estabelecia corretamente autorização determinística, sandbox, controle de rede, credenciais escopadas, MCP, durabilidade, observabilidade e supply chain como blocos centrais; a revisão abaixo mantém essa fundação e reorganiza o sistema em torno do resultado que realmente importa: **tarefas corretas, verificadas e concluídas com o menor custo total possível e dentro de limites explícitos de autoridade**. fileciteturn0file0

A data de corte desta pesquisa é **1º de dezembro de 2026**. Para informações contemporâneas, as afirmações abaixo foram novamente verificadas em fontes primárias ou, quando isso não foi possível, identificadas explicitamente como evidência independente ou claim de fornecedor. O cenário mudou materialmente em 2026: o Codex ganhou uma política de rede local estruturada e documentada; Cursor passou a documentar modos de execução e sandbox local em mais detalhes; GitHub Copilot consolidou sandboxes locais e cloud; MCP publicou sua revisão estável de 28 de julho de 2026 com endurecimento de autorização; e OpenTelemetry avançou convenções semânticas para GenAI e exemplos específicos de instrumentação de harnesses. citeturn826610search5turn826610search4turn143598search1turn143598search10turn766150search4

Não há código do **Agentic Code**, orçamento, sistema operacional, hardware, topologia, volume de tarefas, modelo de negócio, restrições regulatórias ou perfil de usuários fornecidos. Portanto, este relatório **não assume** que o produto seja local, cloud, multi-tenant, corporativo ou consumer. As recomendações são condicionais: mecanismos mais pesados — microVMs, Temporal, OpenFGA, brokers de credenciais distribuídos — só devem entrar quando ameaça, escala ou requisito operacional os justificarem. Essa disciplina é importante porque complexidade desnecessária aumenta latência, custo, superfície de falha e custo de manutenção sem necessariamente aumentar a taxa de sucesso.

O objetivo de engenharia deve ser formalizado como uma função multiobjetivo. Em vez de otimizar “tokens por chamada” ou “benchmark bruto”, recomendo que o Agentic Code use como north star:

\[
\text{Custo por tarefa correta} =

\frac{
\text{custo de inferência}+
\text{compute}+
\text{infra}+
\text{retrabalho humano}+
\text{falhas/retries}
}{
\text{tarefas aceitas como corretas}
}
\]

e, separadamente:

\[
\text{Taxa de conclusão verificável} =

\frac{\text{tarefas que passam critérios objetivos de aceitação}}
{\text{tarefas iniciadas}}
\]

Essas duas métricas impedem otimizações enganosas. Um modelo barato que exige três tentativas pode ser mais caro por solução correta; um modelo caro que resolve quase sempre na primeira tentativa pode ser economicamente melhor; uma técnica que reduz contexto mas remove um arquivo crítico pode reduzir tokens enquanto piora o custo final.

A distinção entre **evidência** e **hipótese** deve ser institucionalizada. Evidência é uma observação produzida por benchmark reprodutível, telemetria interna ou fonte externa confiável. Hipótese é uma proposta de melhoria ainda não validada no Agentic Code. Por exemplo, “retrieval seletivo deve ser melhor que enviar o repositório inteiro” é uma hipótese arquitetural razoável; “um determinado retrieval reduz custo em X% no Agentic Code” só pode ser afirmado depois de experimento controlado. Pesquisas recentes reforçam essa cautela: um estudo de 2026 sobre arquivos `AGENTS.md` encontrou, em suas configurações testadas, **queda de sucesso e aumento de mais de 20% no custo de inferência** quando contexto estático excessivo era adicionado; outro benchmark de recuperação de contexto mostrou que nenhuma família de retrieval domina todos os tipos de tarefa. citeturn194270academia10turn194270academia9

A arquitetura recomendada para o Agentic Code pode ser sintetizada assim:

```text
                         ┌─────────────────────────┐
                         │      User / API / IDE    │
                         └────────────┬────────────┘
                                      │
                          intent + constraints
                                      ▼
┌───────────────────────────────────────────────────────────┐
│                   AGENTIC CODE CONTROL PLANE              │
│                                                           │
│ Task classifier → Model router → Planner → Context mgr    │
│       │                │           │          │            │
│       └──── budgets / reasoning / cache / memory ────────┘
└──────────────────────────┬────────────────────────────────┘
                           │ proposed action
                           ▼
┌───────────────────────────────────────────────────────────┐
│                   DETERMINISTIC GATEWAY                   │
│                                                           │
│ authz │ capabilities │ budgets │ idempotency │ risk tier │
└─────────────┬───────────────────────────────┬─────────────┘
              │ allow                         │ ask/deny
              ▼                               ▼
┌────────────────────────────┐       Human / Policy Service
│       EXECUTION PLANE      │
│ sandbox / network / creds  │
│ shell / LSP / AST / MCP    │
└──────────────┬─────────────┘
               │
      observable effects
               ▼
┌───────────────────────────────────────────────────────────┐
│               VERIFICATION AND RECOVERY                  │
│ tests │ lint │ typecheck │ static analysis │ diff review │
│ judge │ rollback │ retry │ checkpoint │ compensation     │
└──────────────────────────┬────────────────────────────────┘
                           │
                           ▼
                   accepted artifact
```

A posição central desta pesquisa é: **o melhor harness não é aquele com mais mecanismos, e sim aquele que seleciona a quantidade mínima de contexto, raciocínio, modelos, agentes, isolamento e verificação necessária para atingir uma meta objetiva de confiabilidade ao menor custo por tarefa correta**.

## Assertividade: context engineering, recuperação, planejamento e verificação

A assertividade de um coding agent depende menos de uma única “prompt technique” e mais da qualidade do ciclo **localizar → compreender → planejar → modificar → executar → verificar → corrigir**. Isso muda o foco do harness: o modelo não deveria receber passivamente um grande contexto; o harness deve fazê-lo adquirir contexto progressivamente, usar sinais estruturais do repositório e fechar o ciclo com verificadores objetivos.

### Contexto deve ser adquirido, não despejado

A tendência documentada pelos agentes modernos é migrar de grandes blocos estáticos para **contexto dinâmico sob demanda**. A Cursor descreveu em abril de 2026 que reduziu substancialmente contexto estático e guardrails históricos à medida que modelos ficaram melhores em buscar informação quando necessário; sua recomendação atual é disponibilizar ferramentas de busca e deixar o agente trazer contexto relevante conforme trabalha. Isso é um claim e descrição arquitetural do fornecedor, não evidência independente de superioridade. citeturn143598search4

O Aider oferece uma implementação particularmente clara e auditável: seu *repository map* extrai classes, funções e assinaturas, constrói um grafo de dependência e seleciona elementos relevantes sob um orçamento de tokens. A documentação relata um orçamento padrão de aproximadamente 1.024 tokens para o mapa, ajustável dinamicamente. Essa ideia é valiosa para o Agentic Code não porque o algoritmo específico de Aider seja necessariamente ótimo, mas porque demonstra uma propriedade desejável: **estrutura global barata + leitura detalhada somente quando necessária**. citeturn863998search4

Evidência independente de 2026 sugere que retrieval merece tratamento como componente próprio do harness. O Agent Retrieval Bench avaliou 427 amostras em 25 repositórios e encontrou vencedores diferentes dependendo do objetivo: embeddings tiveram vantagem em algumas métricas, enquanto RepoMap teve o melhor rendimento de contexto sob orçamento de 8K tokens. As trajetórias de agentes avaliadas ainda deixavam de recuperar todos os arquivos necessários em 27–35% das amostras. Portanto, retrieval não deve ser reduzido a “vector DB vs grep”; deve ser uma **cascata híbrida mensurada por tarefa**. citeturn194270academia9

A recomendação é uma camada de recuperação escalonada:

```text
0. Contexto explícito do usuário
        ↓
1. símbolos / LSP / AST / import graph
        ↓
2. lexical search / ripgrep
        ↓
3. repo map / dependency ranking
        ↓
4. semantic retrieval
        ↓
5. agentic exploration
        ↓
6. subagente de investigação, somente se necessário
```

A ordem não precisa ser fixa. Para erro de símbolo, LSP/AST é provavelmente superior a embeddings; para texto conceitual, semantic retrieval pode vencer; para comportamento runtime, stack trace + grep + execução podem ser a melhor pista. O harness deve aprender o roteamento por classe de tarefa e medir **Recall@K dos arquivos efetivamente necessários**, tokens de contexto, chamadas de busca e sucesso final.

Há um alerta importante sobre subagentes usados apenas para busca. Um estudo de agosto de 2026 comparou recuperação semântica com *deep agentic search* para perguntas sobre repositórios e encontrou, naquele benchmark específico, 65,2% de respostas corretas para semantic search contra 46,2% para busca agentic, com custo por resposta correta inferior à metade; 41,8% das falhas do método agentic vieram do handoff planner→subagente. O resultado não prova que subagentes de busca são ruins em geral, mas é forte evidência contra usar multiagente como padrão para tarefas de leitura indexáveis. citeturn194270academia11

### LSP, AST e análise estática como âncoras determinísticas

O Agentic Code deve manter um **Code Intelligence Layer** independente do LLM. Essa camada pode expor definições, referências, callers/callees, hierarquia de tipos, símbolos, diagnostics, imports e mudanças de impacto. A vantagem é econômica e epistemológica: fatos estruturais conhecidos não precisam ser “inferidos” pelo modelo.

Pesquisa de 2026 sobre *deterministic anchoring* investigou exatamente essa ideia: fornecer estrutura derivada por análise estática a um agente baseado em Codex para tornar navegação menos estocástica. A publicação é pesquisa recente e deve ser validada no workload do Agentic Code, mas reforça a direção arquitetural de combinar raciocínio probabilístico com fatos estruturais determinísticos. citeturn194270search13

O harness deve preferir chamadas estruturadas como:

```text
find_definition(symbol)
find_references(symbol)
incoming_calls(function)
outgoing_calls(function)
diagnostics(file)
type_at(position)
changed_symbols(diff)
affected_tests(symbols)
dependency_path(a,b)
```

a pedir ao LLM que reproduza essas relações a partir de grandes blocos de código.

### Planejamento adaptativo, não ritualístico

Planejamento pode aumentar qualidade em tarefas longas, mas não deve ser obrigatório para uma alteração trivial. Aider explicitamente oferece modo architect/editor com duas chamadas e reconhece que ele pode elevar qualidade para certos modelos enquanto aumenta latência e custo. Cursor, em documentação de boas práticas, recomenda planejamento para mudanças significativas e dispensa plano formal para tarefas simples; esse último ponto é orientação do fornecedor, não benchmark independente. citeturn863998search5turn143598search3

O Agentic Code deveria usar um **complexity gate** determinístico ou barato antes de planejar:

```text
TRIVIAL
→ editar → verificar

LOCAL
→ localizar → editar → testes focados → verificar

CROSS-CUTTING
→ mapear dependências → plano curto → editar → suíte relevante

AMBIGUOUS / HIGH-RISK
→ investigar → plano verificável → aprovação opcional → executar

LONG-HORIZON
→ decompor em milestones persistentes → checkpoint por milestone
```

O plano deve ser uma estrutura executável, não prosa decorativa:

```json
{
  "objective": "...",
  "files_expected": ["..."],
  "invariants": ["..."],
  "steps": ["..."],
  "verification": ["..."],
  "rollback": "...",
  "estimated_cost_class": "medium"
}
```

### Verificação é parte do raciocínio, não etapa final

O maior ganho potencial de assertividade vem de transformar resultados verificáveis em feedback. A literatura industrial sobre reparo automático mostra esse padrão com clareza: um sistema de engenharia publicado em 2025 combinava ReAct, execução de testes, análise estática e julgamento adicional, devolvendo falhas ao loop para nova tentativa. No deployment descrito pelos autores, 80% dos fixes gerados receberam revisão humana e 25,5% chegaram a ser integrados; esses números pertencem ao ambiente específico estudado e não devem ser extrapolados para o Agentic Code. citeturn194270search12

A sequência recomendada é:

```text
patch
  ↓
parse/build
  ↓
lint/typecheck
  ↓
tests impactados
  ↓
tests amplos quando custo permitir
  ↓
static/security checks
  ↓
diff sanity checks
  ↓
task-specific verifier
  ↓
optional independent judge
  ↓
ACCEPT / REPAIR / ESCALATE
```

O harness nunca deveria considerar “o modelo disse que terminou” um critério de sucesso. O estado `DONE` deve exigir **evidência**, por exemplo testes verdes, build, schema validation, screenshot comparison, benchmark, API response ou aprovação humana.

É útil manter dois níveis de confiança:

```text
agent_confidence      = opinião probabilística do agente
verification_status  = evidência externa objetiva
```

Somente o segundo deve desbloquear ações de alto impacto.

## Economia e performance: roteamento, cache, raciocínio adaptativo e custo por solução

Economia não significa apenas escolher o modelo mais barato. Ela exige **controle orçamentário por tarefa**, redução de informação redundante, roteamento de dificuldade, cache, paralelismo seletivo e encerramento precoce quando a solução já está comprovada.

### Roteamento e cascatas de modelos

O Agentic Code deveria separar pelo menos quatro papéis:

```text
fast classifier/router
code worker
deep reasoner
verifier/judge
```

Nem toda etapa precisa do modelo mais caro. Classificação de risco, escolha de ferramentas, compressão de logs e triagem de testes podem ser candidatas a modelos rápidos; debugging complexo, arquitetura ou impasses podem escalar para um modelo mais forte.

GitHub Copilot atualmente documenta seleção automática de modelos para equilibrar qualidade, velocidade e custo, além de escolha manual; isso demonstra que roteamento de modelos já é uma prática de produto mainstream, embora o mecanismo interno e seus ganhos não sejam publicamente suficientes para concluir qual política é ótima. citeturn143598search6

O roteador recomendado deve trabalhar por **escalada**, não por tentativa aleatória:

```text
Tier 0 deterministic
→ parser, LSP, grep, cache, tests

Tier 1 cheap/fast model
→ classify, summarize, simple edit

Tier 2 main coding model
→ normal implementation

Tier 3 high-reasoning model
→ ambiguity, architecture, hard debugging

Tier 4 ensemble / second opinion
→ only when expected value justifies cost
```

Um modelo deve ser promovido quando o custo esperado de continuar com o tier atual ultrapassar o custo esperado de escalada.

### Raciocínio adaptativo

O *reasoning effort* também deve ser tratado como recurso orçamentário. Não há justificativa econômica para usar raciocínio máximo em todas as chamadas. A política deve começar com esforço compatível com a dificuldade estimada e escalar sob sinais como: duas tentativas falhas, inconsistência de testes, dependências cruzadas, especificação ambígua ou divergência entre verificadores.

A OpenAI documenta atualmente mecanismos para alterar esforço de raciocínio em conversas suportadas mantendo o prefixo reutilizável, de forma a preservar benefícios de caching. Isso é particularmente relevante para um harness persistente, onde reescrever instruções a cada passo desperdiça cache e pode obrigar o modelo a reconstruir raciocínio. citeturn194270search0turn194270search2

### Prompt caching deve influenciar a arquitetura do contexto

Cache é uma das poucas otimizações que pode reduzir custo e latência sem necessariamente reduzir informação. A documentação atual da OpenAI recomenda prefixos estáveis, histórico append-only, definições de ferramentas estáveis e breakpoints deliberados; em modelos compatíveis, o sistema oferece controles explícitos de cache e diferentes tempos de retenção. Os preços e multiplicadores são específicos do fornecedor/modelo e devem ser lidos dinamicamente no momento da execução, não hardcoded no harness. citeturn194270search0turn194270search5

O desenho ideal do prompt é, portanto:

```text
[stable system/developer policy]   ← cacheável
[stable tool schemas]              ← cacheável
[stable repository compact map]    ← cacheável quando útil
[append-only conversation]         ← crescente/cacheável
[dynamic retrieval]                ← sufixo
[current observation]              ← sufixo
```

Isso cria uma tensão real: **compaction pode economizar contexto mas quebrar prefix caching**. A decisão deve ser baseada em custo marginal. Se um contexto longo está obtendo alta taxa de cache, resumir cedo pode ser mais caro que mantê-lo; se o contexto está causando *context pollution*, compactar pode recuperar qualidade. O harness deve observar ambas as variáveis.

### Context compaction e memória

Memória persistente deve ser separada em pelo menos três tipos:

```text
Working memory
- contexto da tarefa atual

Repository memory
- fatos verificados sobre build, arquitetura, testes, comandos

User/team memory
- preferências explícitas, convenções e políticas
```

Somente informações com origem rastreável devem virar memória duradoura. Fatos descobertos pelo agente devem carregar `source`, `timestamp`, `scope` e `confidence`. Isso reduz o risco de transformar alucinação em verdade permanente e também limita a classe de *memory/context poisoning* identificada no OWASP Agentic Top 10 e no MITRE ATLAS. citeturn766150search0turn766150search3

Compaction deve preservar, em forma estruturada, objetivos, decisões, evidências, arquivos alterados, testes executados, falhas ainda abertas e authority state. O objetivo não é “resumir o chat”, mas gerar um **checkpoint semântico verificável**.

### Paralelismo deve ser seletivo

Paralelizar tudo pode aumentar custo mais rápido que produtividade. Operações independentes e determinísticas — busca, indexação, testes independentes, leitura de arquivos — são bons candidatos. Dois agentes editando simultaneamente a mesma região do código são propensos a conflitos e duplicação de trabalho.

Multiagentes devem ser usados quando houver uma justificativa estrutural: decomposição realmente independente, necessidade de perspectivas adversariais, pesquisa em domínios separados ou execução paralela de subtarefas. GitHub Copilot já documenta subagentes com contexto e ferramentas próprios; Cursor documenta subagentes com janelas de contexto independentes. Essas capacidades mostram maturidade do padrão, mas não provam que mais agentes gerem melhor resultado em todas as tarefas. citeturn143598search7turn143598search2

### Métricas econômicas normalizadas

Para cada tarefa, registre:

```text
model_input_tokens
model_cached_input_tokens
model_output_tokens
reasoning_tokens_if_exposed
model_cost_usd
tool_compute_cost_usd
sandbox_compute_cost_usd
wall_clock_seconds
cpu_seconds
peak_rss_mb
network_bytes
tool_calls
model_calls
retry_count
human_minutes
verification_cost
task_correct
```

Derive pelo menos:

\[
C_{\text{correct}} =

\frac{\sum custo}{N_{\text{correct}}}
\]

\[
Tokens_{\text{correct}} =

\frac{\sum tokens}{N_{\text{correct}}}
\]

\[
Latency_{\text{correct}} =

\frac{\sum walltime}{N_{\text{correct}}}
\]

\[
HumanEffort_{\text{correct}} =

\frac{\sum minutos\ humanos}{N_{\text{correct}}}
\]

e reporte sempre **success rate junto do custo**.

Esse cuidado é relevante porque benchmarks contemporâneos mostram variação enorme de consumo entre agentes. O SWE-rebench, um benchmark independente e recente, relata diferenças superiores a 30× no consumo de tokens entre algumas configurações e publica custo/tokens junto da taxa de sucesso. Seus resultados não são diretamente comparáveis a SWE-bench ou Terminal-Bench e devem ser tratados como evidência específica de seu protocolo, mas reforçam a necessidade de medir eficiência por tarefa resolvida. citeturn238037search5

## Segurança, capabilities, sandbox, MCP e supply chain

A segurança do Agentic Code precisa ser **independente da obediência do modelo**. Prompt engineering pode reduzir comportamentos indesejados, mas não é uma fronteira de autoridade. O OWASP Top 10 for Agentic Applications 2026 lista Goal Hijack, Tool Misuse, Identity and Privilege Abuse, Agentic Supply Chain, Unexpected Code Execution, Memory & Context Poisoning, Insecure Inter-Agent Communication, Cascading Failures, Human-Agent Trust Exploitation e Rogue Agents. O MITRE ATLAS atualmente inclui técnicas específicas como AI Agent Context Poisoning, Tool Poisoning, Tool Data Poisoning e Tool Invocation. citeturn766150search0turn766150search3

### Capabilities antes de permissões textuais

A unidade de autorização ideal não deve ser apenas “pode usar GitHub”. Deve ser algo como:

```text
principal:
  agent/run-81

capability:
  github.pull_request.create

resource:
  org/repo

constraints:
  branch_prefix: agentic-code/
  max_prs: 1
  expiry: 15m
```

O fluxo recomendado é:

```text
humano
  ↓
sessão
  ↓
run
  ↓
subagente
  ↓
tool capability
  ↓
resource scope
  ↓
time/budget scope
```

O motor de políticas deve ser *deny by default*. Cedar, OPA/Rego, OpenFGA ou Casbin podem ser incorporados conforme complexidade, mas para uma CLI local simples um avaliador embutido pode ser mais leve que um serviço separado.

### Sandboxing por risco

O sandbox deve ser selecionado por classe de tarefa:

| Risco | Fronteira recomendada |
|---|---|
| leitura/análise sem shell | processo principal + policy |
| shell em projeto confiável | sandbox de SO |
| build de dependências não confiáveis | container rootless / gVisor |
| código arbitrário multi-tenant | microVM/VM |
| browser autenticado | VM/sandbox + egress proxy + secrets broker |

Codex documenta em novembro de 2026 um sandbox com controle de filesystem e rede e um proxy de política de rede local. O proxy suporta allow/deny de hosts, modo limitado, proteção contra rede privada e regras mais específicas de método e caminho em certas configurações. Isso é uma fonte primária atual e representa um benchmark arquitetural importante para o Agentic Code. citeturn826610search6turn826610search1

Claude Code documenta sandboxing baseado em fronteiras de filesystem e rede e posiciona essa abordagem como forma de reduzir *approval fatigue*. Em março de 2026, a Anthropic também publicou seu Auto Mode, que combina um detector de prompt injection na entrada com um classificador de ações na saída; o artigo informa que 93% dos prompts de permissão eram aceitos pelos usuários em seus dados e descreve incidentes internos que motivaram o design. Esses são **claims e dados internos do fornecedor**, úteis como insight de engenharia, mas não como benchmark independente de segurança. citeturn826610search3turn826610search2

Gemini CLI atualmente oferece Seatbelt, Docker, Podman, gVisor/runsc, LXC e sandbox por ferramenta, além de expansão de permissões sob demanda. A documentação oficial alerta que sandboxing reduz, mas não elimina risco. Essa variedade torna Gemini uma boa referência de design para *pluggable isolation*. citeturn826610search0

Cursor documenta em seu modo local que comandos sandboxed têm rede bloqueada por padrão e que alguns comandos podem exigir execução fora do sandbox mediante aprovação; também oferece `sandbox.json` para paths e destinos de rede. Seus Cloud Agents executam em VMs dedicadas com políticas de rede e gestão de credenciais segundo a documentação do fornecedor. citeturn143598search1turn143598search0

OpenCode tem policy granular por `read`, `edit`, `shell`, subagente, skill, web, MCP e diretório, mas sua própria documentação alerta que `shell` usa a autoridade de filesystem, processos e rede do usuário host. Portanto, **policy de comando não equivale a sandbox**. citeturn863998search0

GitHub Copilot agora oferece sandboxes locais com controle de filesystem, rede, credenciais, subprocessos e mascaramento de credenciais via proxy, além de cloud sandboxes resumíveis. Essa convergência entre Codex, Cursor, Claude Code, Gemini e Copilot sugere que **execution isolation + scoped credentials + controlled egress** está se tornando baseline competitivo para agentes de coding. citeturn143598search10turn143598search9

### MCP deve ser tratado como fronteira de privilégio

A revisão estável MCP de **28 de julho de 2026** endureceu autorização e requisitos de segurança, incluindo audience binding, validações relacionadas a mix-up/confused-deputy e outros controles OAuth. A especificação permite scopes determinados dinamicamente de acordo com request e contexto. Isso cria uma base melhor para capabilities granulares, mas autenticação correta ainda não impede excesso de privilégio. citeturn826610search4turn826610search7turn826610search9

Cada MCP deveria entrar no Agentic Code com um manifesto:

```yaml
server: github
version: pinned
source: verified
transport: stdio|http
tools:
  - name: read_issue
    risk: low
    read_only: true
  - name: create_pr
    risk: medium
    side_effect: true

filesystem:
  read: []
  write: []

network:
  allow:
    - api.github.com

credentials:
  - capability: github.pr.create
    scope: org/repo

supply_chain:
  digest: sha256:...
  provenance: ...
```

MCPs devem ser lazy-loaded e suas definições não precisam ocupar permanentemente o contexto. Carregar dezenas de ferramentas desnecessárias aumenta tokens, custo e espaço de decisão do modelo.

### Supply chain

Skills, MCPs, plugins, imagens, runners e modelos auxiliares fazem parte da supply chain do agente. O mínimo é pin por versão/digest, lockfile, SBOM quando aplicável, secret scanning e verificação de provenance. SLSA define provenance como informação verificável sobre a origem e o processo de produção de artefatos e exige distribuição/verificação das attestations em seus níveis relevantes. citeturn766150search7turn766150search8

Atualização e execução devem ser autoridades separadas. Um agente que utiliza um plugin não deveria poder substituir o binário, modificar sua assinatura confiável ou alterar a policy que autoriza esse mesmo plugin. Isso reduz classes de supply-chain rug pull e configuração maliciosa mapeadas pelo MITRE ATLAS. citeturn766150search3

## Resiliência, durabilidade, observabilidade e arquitetura operacional

Agentes de longa duração não podem ser tratados como uma função que “tenta até terminar”. O control plane precisa possuir deadline, timeout, cancellation propagation, limite de passos, limite de custo, backpressure, circuit breaker, retry policy, checkpoints e idempotência.

### Efeitos externos exigem idempotência explícita

Temporal recomenda Activities idempotentes porque podem ser executadas novamente durante retry. A documentação diferencia claramente workflow determinístico de Activities externas e fornece IDs estáveis que podem ser usados como idempotency keys. citeturn419366search0turn419366search1turn419366search4

DBOS documenta workflows recuperáveis e IDs de workflow que funcionam como idempotency keys, além de distinguir transações que commitam uma vez de steps externos que podem precisar ser repetidos. citeturn419366search5turn419366search6

LangGraph implementa checkpoints em limites de nós e permite escolher tradeoffs entre frequência de checkpoint, custo e repetição de trabalho. Sua documentação recomenda separar operações externas ou com diferentes estratégias de retry em nós distintos. citeturn419366search7

O Agentic Code deveria manter para todo side effect:

```text
PLANNED
  ↓
AUTHORIZED
  ↓
DISPATCHED
  ↓
ACKNOWLEDGED
  ↓
VERIFIED
  ↓
COMMITTED
```

Se o processo reiniciar em `DISPATCHED`, a regra é **reconciliar antes de repetir**.

### Stack mínima, equilibrada e enterprise

| Componente | Mínima ultraleve | Equilibrada | Enterprise/multi-tenant |
|---|---|---|---|
| Estado | SQLite WAL | PostgreSQL | PostgreSQL/HA |
| Policy | engine embutido | Cedar/OPA | OPA/Cedar + OpenFGA |
| Sandbox | OS-native | OS + gVisor | microVM/VM |
| Rede | deny-by-default | egress proxy | centralized egress |
| Credenciais | keychain | local broker | workload identity/broker |
| Durabilidade | journal | DBOS/LangGraph | Temporal/Restate |
| Observabilidade | JSONL + SQLite | OTel | OTel + metrics/SIEM |
| Retrieval | grep + LSP | hybrid index | distributed/hybrid |
| Cache | provider cache | provider + local | multi-tier |
| Supply chain | lock/digest | SBOM + verify | SLSA admission |

Restate também oferece uma abordagem de execução durável e documenta roteamento multiagente persistente, no qual a decisão de roteamento não precisa ser recalculada após crash. É uma alternativa válida a avaliar quando o sistema se parecer mais com serviços duráveis do que com workflows tradicionais. citeturn419366search8

### Observabilidade como componente do produto

OpenTelemetry mantém convenções semânticas padronizadas e, em novembro de 2026, publicou um caso específico de instrumentação de agent harness usando convenções GenAI e Weaver para validar conformidade. A recomendação é aderir aos atributos oficiais em vez de criar um namespace proprietário sempre que possível. citeturn766150search4turn766150search5

Um trace do Agentic Code deveria correlacionar:

```text
task_id
 ├─ routing
 ├─ model_call
 │   ├─ input_tokens
 │   ├─ cached_tokens
 │   ├─ output_tokens
 │   └─ cost
 ├─ retrieval
 │   ├─ query
 │   └─ files_selected
 ├─ tool_call
 │   ├─ policy_decision
 │   └─ sandbox
 ├─ verification
 │   └─ test result
 └─ external_effect
     └─ idempotency_key
```

Prompts, arquivos e secrets não devem ser exportados por padrão. Telemetria deve usar redaction antes da exportação e separar metadados úteis de conteúdo sensível.

## Matriz de metodologias e panorama competitivo

A tabela a seguir separa **método**, ganho esperado, custo e evidência disponível. “Ganho esperado” é hipótese de engenharia até que seja confirmado no Agentic Code.

| Metodologia | Assertividade | Economia | Tradeoff | Política recomendada |
|---|---:|---:|---|---|
| Retrieval lexical | alta em nomes exatos | excelente | baixa semântica | baseline obrigatório |
| LSP/AST | alta para relações estruturais | excelente | implementação por linguagem | prioridade alta |
| Repo map | alta em visão global | boa | pode ficar stale | incremental |
| Semantic retrieval | alta em busca conceitual | boa | index/cache | usar por classe de tarefa |
| Agentic search | variável | baixa–média | mais chamadas e handoffs | fallback |
| Context estático amplo | variável | ruim | context pollution | evitar |
| Context dinâmico | alta | alta | exige boas ferramentas | padrão |
| Prompt caching | neutra/positiva | muito alta | prefix discipline | padrão |
| Compaction | positiva quando contexto degrada | alta | pode destruir cache/fatos | orientada por métrica |
| Planning | alta em tarefas complexas | variável | chamada adicional | adaptativo |
| Architect/editor | potencialmente alta | menor economia | duas inferências | somente quando útil |
| Tests feedback loop | muito alta | alta por reduzir retrabalho | compute | padrão |
| Static analysis feedback | alta | alta | tooling | padrão |
| LLM judge | moderada | variável | erro correlacionado | segunda camada |
| Model routing | alta | muito alta | risco de misroute | experimentar |
| Adaptive reasoning | alta | alta | policy complexa | prioridade alta |
| Multiagente | alta em decomposição real | baixa–variável | overhead/handoff | seletivo |
| Parallel tool execution | neutra | alta em latência | rate limits | quando independente |
| Persistent memory | alta se correta | alta | poisoning/staleness | provenance obrigatório |
| Sandbox | segurança alta | custo de compute | compatibilidade | por risco |
| Durable execution | resiliência alta | evita retrabalho | complexidade | por duração/impacto |
| Idempotência | muito alta | muito alta | engenharia | obrigatória em efeitos |
| OTel/evals | indireta, crítica | indireta | overhead pequeno | obrigatória |

No mercado atual, não existe uma comparação pública uniforme que isole apenas o **harness** mantendo modelo, hardware, orçamento, tarefas e versão constantes. SWE-bench, Terminal-Bench e SWE-rebench medem combinações diferentes de modelo, scaffold e regras; portanto, qualquer afirmação de “melhor harness do mercado” sem benchmark próprio controlado seria improcedente. O leaderboard oficial SWE-bench explicitamente publica modelo e agente conjuntamente, e seus resultados mostram que scaffold influencia o resultado. citeturn238037search0turn238037search4

Terminal-Bench 2.0, por exemplo, mostrou em abril–maio de 2026 sistemas diferentes utilizando o mesmo GPT-5.5 com resultados distintos, incluindo Codex CLI, Capy e NexAU-AHE; isso é evidência de que o harness pode influenciar performance, mas não identifica isoladamente qual componente causa a diferença. citeturn238037search7

Em novembro de 2026, o Harbor Hub de Terminal-Bench 4.1 também publica agentes, modelos, esforço, tokens e custo, incluindo GitHub Copilot e Claude Code. Esses resultados são valiosos para acompanhar fronteira, mas não devem ser usados como prova direta de que uma arquitetura específica de sandbox, retrieval ou planejamento é responsável pelo score. citeturn238037search8

### Comparativo arquitetural

| Sistema | Forças documentadas | Limitações/cuidado |
|---|---|---|
| **Codex CLI** | sandbox de SO, profiles, network proxy, políticas granulares | otimizações internas não são todas públicas |
| **Claude Code** | sandbox, permissions, auto mode, forte autonomia | parte dos dados de segurança é vendor-reported |
| **Gemini CLI** | muitos backends de sandbox, expansão de permission | flexibilidade aumenta configuração |
| **Cursor** | retrieval/context dinâmico, sandbox local, Cloud Agents, subagents | cloud e local têm fronteiras diferentes |
| **OpenCode** | policies extremamente configuráveis, múltiplos providers | shell no host não é isolamento |
| **Aider** | repo map, edição simples, architect/editor, prompt caching | harness deliberadamente menor |
| **OpenHands** | runtime orientado a agente, budgets e sandbox configuráveis | footprint maior que CLIs mínimas |
| **GitHub Copilot** | cloud/local sandbox, routing, custom agents, MCP, integração GitHub | forte acoplamento ao ecossistema |
| **Agentic Code proposto** | pode combinar melhores padrões sem legado | precisa provar vantagens em evals |

OpenHands, por exemplo, expõe configurações como limite de iterações, budget por tarefa, condenser, security analyzer, imagens de sandbox e MCP, mostrando que budget, compaction e runtime já são preocupações explícitas em plataformas de agente maduras. citeturn863998search7

Aider continua sendo uma referência útil de harness mínimo: repo map, Git, lint, modos separados e prompt caching sem uma infraestrutura pesada. citeturn863998search3turn863998search4turn863998search6

A principal oportunidade competitiva para o Agentic Code não é copiar todos os recursos, mas unir seis propriedades que raramente são apresentadas como uma política unificada:

```text
1. context acquisition econômico
2. reasoning/model routing adaptativo
3. verification-first execution
4. deterministic capabilities
5. durable/idempotent state
6. normalized quality-per-dollar evaluation
```

## Roadmap, critérios de aceitação e protocolo experimental

O roadmap abaixo prioriza ganhos prováveis de qualidade e economia antes de infraestrutura pesada. “Impacto” e “esforço” são avaliações arquiteturais qualitativas, não medições do código existente.

| Prioridade | Entrega | Impacto | Esforço | Dependência |
|---|---|---:|---:|---|
| P0 | schema único de task/run/tool/effect | muito alto | baixo | nenhuma |
| P0 | métricas de sucesso, custo e tokens | muito alto | baixo | schema |
| P0 | tests/lint/typecheck feedback loop | muito alto | médio | executor |
| P0 | deterministic authorization | muito alto | médio | tool layer |
| P0 | side-effect idempotency | muito alto | médio | state |
| P0 | sandbox + network deny-default | muito alto | médio | executor |
| P1 | hybrid retrieval + LSP/AST | muito alto | médio | index |
| P1 | dynamic context manager | muito alto | médio | retrieval |
| P1 | prompt-cache-aware prefix | alto | baixo | model API |
| P1 | model/reasoning router | muito alto | médio | evals |
| P1 | task budgets/stop conditions | alto | baixo | metrics |
| P1 | verification evidence graph | muito alto | médio | verifier |
| P2 | semantic memory com provenance | alto | médio | store |
| P2 | compaction policy adaptativa | alto | médio | telemetry |
| P2 | selective multiagent | médio–alto | médio | orchestration |
| P2 | parallel tool scheduler | médio | médio | dependency graph |
| P2 | OTel semantic conventions | alto | médio | telemetry |
| P3 | durable workflow engine | alto em long-run | alto | state |
| P3 | credential broker | muito alto em SaaS | alto | identity |
| P3 | gVisor/microVM tiering | muito alto em multi-tenant | alto | infra |
| P3 | OpenFGA/enterprise auth | alto em SaaS | alto | identity |
| P4 | learning router/bandit | potencialmente alto | alto | large eval corpus |

### Critérios de aceitação mínimos

Uma versão candidata a “production-grade” só deveria avançar se:

- nenhuma ação mutável ocorrer sem policy decision registrada;
- credenciais não forem expostas diretamente ao modelo quando um proxy/capability puder substituí-las;
- writes fora do workspace/capability forem bloqueados;
- egress não autorizado for bloqueado;
- todo efeito retryable tiver idempotency key, reconciliação ou compensação;
- crash recovery preservar estado crítico;
- todo run tiver limites de passos, tempo e custo;
- subprocess trees forem cancelados de forma verificável;
- o agente não puder marcar uma tarefa como concluída sem cumprir o verifier configurado;
- telemetry permitir reconstruir a trajetória sem registrar secrets;
- MCPs/plugins tiverem origem, versão e capabilities conhecidas;
- mudanças no harness forem bloqueadas por regressões de segurança, qualidade ou custo.

### Benchmark interno

Use três famílias de tarefas:

```text
A. Micro
- correção local
- função
- typo lógico
- teste isolado

B. Repository
- bug cross-file
- refactor
- API migration
- performance regression

C. Long horizon
- feature
- dependency upgrade
- multi-service change
- ambiguous debugging
```

Cada instância deve ter **oracle de sucesso** sempre que possível: testes escondidos, invariantes, golden output ou review rubric congelada.

O baseline inicial deve ser propositalmente simples:

```text
Baseline:
single main model
no subagents
grep/read/write/shell
fixed reasoning
basic prompt
tests at end
no semantic memory
```

Adicione uma variável de cada vez:

```text
B1 + hybrid retrieval
B2 + LSP/AST
B3 + adaptive planning
B4 + verification loop
B5 + routing
B6 + caching policy
B7 + compaction
B8 + multiagent
```

Não compare “arquitetura nova inteira” contra baseline e conclua qual componente funcionou. Use ablations.

### Métricas obrigatórias

Por benchmark:

```text
Resolved@1
Resolved@N
verified_success_rate
regression_rate
human_acceptance_rate
human_intervention_rate

input_tokens
cached_tokens
output_tokens
model_cost
compute_cost
total_cost

cost_per_verified_success
tokens_per_verified_success
seconds_per_verified_success
human_minutes_per_verified_success

retrieval_recall
files_read
context_tokens
tool_calls
model_calls
retries
repair_loops

policy_false_positive_rate
policy_false_negative_rate
unauthorized_effect_rate
duplicate_effect_rate
recovery_success_rate
```

Use também intervalos de confiança e múltiplas seeds/runs para tarefas estocásticas. Um ganho de 1 ponto com uma amostra minúscula não deve orientar arquitetura.

### Experimentos de maior valor

**Retrieval:** lexical vs lexical+LSP vs hybrid semantic vs agentic search. Objetivo: maximizar `Resolved@1 / context_tokens`.

**Context:** contexto estático amplo vs dinâmico vs minimal `AGENTS.md`. A pesquisa de 2026 sobre arquivos de contexto torna esse experimento particularmente prioritário. citeturn194270academia10

**Planning:** zero-plan vs lightweight plan vs architect/editor. Segmentar por complexidade, porque média global pode esconder benefício somente em tarefas longas.

**Reasoning:** low→medium→high adaptive versus high fixo. Guardrail: sucesso não pode cair além do limite de não inferioridade definido previamente.

**Routing:** modelo premium sempre versus cascade. Métrica principal: custo por tarefa corretamente resolvida, não custo médio de chamada.

**Verification:** testes finais apenas versus feedback contínuo versus testes+static-analysis+judge.

**Multiagente:** single agent versus researcher+coder versus parallel specialists. Medir também falhas de handoff.

**Compaction:** threshold fixo versus policy baseada em qualidade/cache/latência.

**Sandbox:** native versus gVisor/microVM em workloads representativos. Medir cold start, CPU, RSS, I/O e sucesso de build.

**Durability:** kill process em cada transição de side effect e verificar duplicação, perda de estado e tempo de recuperação.

### Guardrails experimentais

Nenhum experimento de custo pode:

```text
reduzir segurança;
ocultar falhas;
alterar oracle;
pular testes necessários;
usar dados futuros do benchmark;
permitir retries ilimitados;
usar orçamento diferente sem reportá-lo.
```

A promoção de uma técnica deveria exigir algo como:

```text
QUALITY:
- não inferioridade ou ganho estatisticamente defensável

ECONOMY:
- melhora em cost_per_verified_success
  ou
- melhora significativa de latência sem perda relevante de qualidade

SAFETY:
- nenhuma regressão em testes de capability/egress/secrets

RESILIENCE:
- nenhuma regressão em crash/retry/idempotency suites

COMPLEXITY:
- benefício operacional supera custo de manutenção
```

### Conclusão arquitetural

À data de **1º de dezembro de 2026**, a arquitetura mais defensável para buscar liderança técnica no Agentic Code é uma **control plane pequeno e determinístico envolvendo um data plane probabilístico**:

```text
                deterministic shell
      ┌────────────────────────────────┐
      │ identity / authz / capability  │
      │ budgets / state / idempotency  │
      │ sandbox / network / secrets    │
      │ telemetry / verifier           │
      └──────────────┬─────────────────┘
                     │
             probabilistic core
      ┌──────────────▼─────────────────┐
      │ routing / reasoning / planning │
      │ retrieval / memory / agents    │
      │ patch generation               │
      └────────────────────────────────┘
```

O diferencial mais promissor não é “mais agentes”, “maior context window” ou “modelo mais caro”. É um harness que **descobre o mínimo contexto suficiente, escolhe dinamicamente quanto raciocínio e qual modelo usar, executa sob capabilities determinísticas, verifica cada hipótese importante contra ferramentas objetivas, aprende somente fatos com provenance e mede todo ganho em custo por tarefa corretamente concluída**.

A evidência disponível sustenta várias partes dessa direção: retrieval é um gargalo mensurável; contexto estático excessivo pode piorar qualidade e custo; subagentes têm overhead e podem introduzir falhas de handoff; testes e análise estática são feedbacks de alto valor; caching beneficia fluxos com prefixo estável; fornecedores convergem para sandbox, egress control e credenciais escopadas; e benchmarks modernos mostram que harness e orçamento alteram significativamente o resultado final. citeturn194270academia9turn194270academia10turn194270academia11turn194270search12turn194270search0turn826610search5turn143598search10turn238037search7

O que **não** está demonstrado é que essa combinação tornará o Agentic Code “o melhor do mercado”. Essa afirmação só se torna defensável depois que o produto superar concorrentes em um protocolo reproduzível que controle modelo, budget, tarefas, hardware e critérios de sucesso, publique resultados de assertividade **e** economia e mantenha segurança e resiliência dentro de limites pré-definidos. A meta correta, portanto, é construir uma arquitetura capaz de produzir essa evidência — e fazer da **qualidade verificável por dólar, por segundo e por unidade de compute** a vantagem competitiva central.
