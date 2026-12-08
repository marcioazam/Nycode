# Travas de um harness de terceiro contra o nycode (2026-12-02)

Entrada: um documento de 2026-12-01 que descreve o harness de outra equipe: princípios, critérios de decisão, cerca de 134 hooks, juízes LLM, portões de entrega e escala de execução. O dono perguntou o que dele vale trazer para o nycode.

## Método

1. Cada trava do documento foi mapeada para o equivalente no nycode (produto e harness pessoal), em 13 itens (C1 a C13).
2. Medição somente leitura nas sessões reais (`~/.nycode/agent/sessions`, 558 sessões modificadas nos 30 dias até 2026-12-02; na prática começam em 2026-11-10, então são cerca de 22 dias; 70.377 mensagens do assistente, US$ 4.730,59 a preço de tabela). O script é avulso, fora do repositório, com as regras de [medicao.md](../engenharia-harness-pesquisa/medicao.md) para ler os registros.
3. Dois juízes independentes, sem ver o veredito um do outro: `agent-systems-auditor` (lente: qualidade de harness) e `general-purpose` (lente: cético, com padrão "não implementar"). Cada um conferiu as afirmações no código, executou a guarda real e refez as contagens que pôs em dúvida.
4. Critério do repositório (ADR-0015, ADR-0018): item de custo entra só com ganho ≥ 2%; exposição real de segredo conta sem limiar.

## Medição

| Medida | Valor | Depois de conferir |
|:-|:-|:-|
| Mesmo `bash` falhando pela 3ª vez sem edição entre as falhas | 0 | 1 se falhas mascaradas por pipe contam; 0 se edição por `sed -i` conta |
| Mesmo `bash` falhando pela 3ª vez, com edições entre | 6, US$ 0,33 (0,01%) | — |
| Fim de turno pedindo permissão | 115 | 8 a 14 seguidos de "sim" puro; custo de token 0,01% (o custo real é a ida e volta humana) |
| OOM e disco cheio nos resultados de ferramenta | 6 e 11 | 0 reais nas sessões; o journal do kernel tem OOMs globais em 2026-11-28 e 2026-12-02 (ver "A medir") |
| `index.lock` | 1 | sem erro |
| Push recusado por proteção de segredo (GH013) | 0 | as linhas achadas eram avisos `WRN` do gitleaks local |
| Formatos de segredo em resultado de ferramenta | 47 em 18 sessões | a maioria são fixtures; 4 exposições reais (abaixo) |
| Subagentes que falharam | 103 de 1.490 | cota ou limite real ≈ 53 (23 eram cliente Devin desatualizado, já tratado); US$ 9,81 de trabalho parcial (0,2%) |
| Comandos pesados fora de `systemd-run` | 2.317 pela regex larga | 121 com âncora; nenhum OOM associado nas sessões |
| Commits não-merge de `origin/main` acima de 400 linhas | 32% (mediana 134 a 139) | — |
| Funções acima de 15 de complexidade cognitiva (Biome) | ~800 em `packages/coding-agent/src` | — |

Exposições reais de credencial ao provedor (valores não reproduzidos):

1. 2026-11-11, sessão principal: `tr '\0' '\n' < /proc/<pid>/environ | grep -i ... PI_` imprimiu variáveis `*_API_KEY` (`PI_` casa `API_`). A guarda nega isso desde 2026-11-22.
2. 2026-11-11, num subagente: `env | rg -i "CLAUDE_CONFIG|PI_"`, mesmo efeito.
3. 2026-11-26: `cat ~/.local/share/opencode/auth.json | python3 -c ...` imprimiu a chave de outro CLI. A guarda permitia.
4. 2026-11-27: `env | rg -i "effort|thinking|NYCODE_MODEL|PI_"` imprimiu 8 chaves de provedor.

## Veredito por item

| Id | Trava do terceiro | Juiz 1 | Juiz 2 | Decisão |
|:-|:-|:-|:-|:-|
| C1 | Gitleaks no diff de cada entrega | já existe | já existe | nada a fazer (`git_deliver`, `scripts/check-leaks.sh`, pre-commit, CI) |
| C2 | Aviso na 3ª tentativa às cegas | não | não | não fazer (0 casos; `loopGuard` desligado pela ADR-0018) |
| C3 | Barra "pronto" sem prova | já existe | já existe | nada a fazer (`extensions/completion-gate`, ADR-0016, ligada por padrão) |
| C4 | Build pesado só em escopo com teto de memória | não | não | não fazer agora; medir o OOM do kernel primeiro |
| C5 | Remover `index.lock` órfão | não | não | não fazer (1 caso; remover concorre com git vivo) |
| C6 | Detector de pergunta desnecessária no fim do turno | não | não | não fazer (o contrato já manda agir por padrão; falso positivo em ação destrutiva) |
| C7a | Valor de credencial nunca chega ao modelo | só config | só config | ligar `NYCODE_SECRETS_OBFUSCATE=1` no harness pessoal (abaixo) |
| C7b | Idem, padrão do produto | não por ora | não por ora | não fazer sem rodada `s10` (ADR-0015); 9 de 18 variáveis de ambiente com nome sensível eram falso positivo |
| C7c | Guarda nega lojas de credencial de outros CLIs | implementar | implementar | **implementado** (abaixo) |
| C7c' | Guarda nega `env`, `printenv`, `os.environ` | não | não | não fazer (quebra usos legítimos; o ofuscador cobre) |
| C8 | Placar separando falha de cota de falha de código | implementar (telemetria pessoal) | já existe em parte | não fazer: nenhuma decisão depende do placar (critério da ADR-0018); o produto já classifica (`subagent/respawn`, `devin/errors/classify.ts`) |
| C9 | Barra despejo de log e arquivo gigante | já existe | já existe | nada a fazer (truncamento de 2000 linhas / 50 KB) |
| C10 | Juiz LLM da spec antes do despacho e da saída spec×diff com limiar 0,6/0,5 | não | não | não fazer (`plan-gate`, `plan-reviewer`, `code-reviewer` existem; limiar sem calibração; as 27 falhas sem cota não vieram de spec ruim) |
| C11 | Portão de complexidade ciclomática 10/15 | não | não | não fazer (o Biome só mede complexidade cognitiva; ~800 funções reprovariam) |
| C12 | PR ≤ 400 linhas | não | não | não fazer (reprovaria 1 em 3 entregas) |
| C13 | GUT, SWOT, SIPOC, BSC obrigatórios por gatilho | não | não | não fazer (ritual sem ganho medido; o contrato proíbe) |

Única divergência: C8. Desempate pelo critério do repositório, que tira métricas de que nenhuma decisão pendente depende.

## O que mudou

- `packages/coding-agent/src/core/permissions/guard/rules/read.ts`: `READ_DENY_FILE_NAMES` passa a incluir `~/.local/share/opencode/auth.json`, `~/.local/share/opencode/mcp-auth.json` e `~/.config/github-copilot/apps.json`. A leitura é negada em todo modo, inclusive bypass, como as demais lojas de credencial. A loja do harness de origem, que o juiz 2 também propôs, ficou de fora: o critério 2 da migração (`scripts/ci/lint/criterio2`) não aceita referência nova a ela fora das exceções, e ela não teve incidente. O arquivo ainda existe na máquina do dono; a saída é apagá-lo, já que o nycode não depende dele desde 2026-11-25.
- Teste: três casos novos em `test/harness/permissions/guard/hardening/bash-secrets.test.ts`, incluindo o comando do incidente 3. Vermelho antes da correção (com um quarto caso, depois retirado: 4 falhas, 103 passando) e verde depois.

## Fora do repositório (harness pessoal)

C7a não entra pelo `local.env`: `NYCODE_SECRETS_OBFUSCATE` não está na lista de chaves que ele aceita (`core/local-env.ts`). O caminho é o `env` do `~/.nycode/agent/settings.json`, e a guarda nega ao agente editar esse arquivo. Por isso fica como passo manual do dono:

```json
"env": { "NYCODE_SECRETS_OBFUSCATE": "1" }
```

Limites conferidos no código:

- Três caminhos montam o pedido ao modelo que resume sem passar por `transformContext`, então o segredo vai sem máscara:
  - o resumo textual da compactação (`_summarizeForCompaction`, quando o reaproveitamento do cache não se aplica ou a compactação é por estouro);
  - o resumo de ramo (`generateBranchSummary`);
  - a dobra de turnos antigos (`experimental.layeredCompaction`, desligada).

  O caminho padrão (`compactWithCacheReuse`) mascara.
- O JSONL da sessão em disco continua em texto puro.
- Ficam sem máscara os formatos que o ofuscador não reconhece (por exemplo `sk_live_`, `pplx-`, `tvly-`, UUID) quando o valor também não está no ambiente do processo.

As chaves dos incidentes 1, 2 e 4 já foram enviadas ao provedor. Mascarar daqui em diante não as recupera: a remediação é rotacioná-las.

## A medir antes de decidir

1. OOM do kernel: houve OOMs globais em 2026-11-28 e 2026-12-02, um deles de um processo com 12 a 14 GB fora do `build.slice`. Atribuir o processo antes de escolher um teto de memória.
2. Ponto cego da trava de conclusão: código escrito por `bash` (`sed -i`, heredoc) não conta como edição. Comparar o `git status --porcelain` do início e do fim do turno.
3. Recibo de entrega: 61 de 431 fins de turno que afirmam push, merge ou deploy não têm, no mesmo turno, uma consulta que o prove. Falta separar os casos em que a prova veio do subagente `git-delivery`.
   Medido de novo em 2026-12-08 (H-040.3), separando o `git-delivery`: 662 sessões em `~/.nycode/agent/sessions`,
   5.394 turnos, 242 fins de turno com afirmação de push, merge, deploy ou publicação. 174 têm consulta direta no mesmo
   turno (`gh pr view|checks|merge`, `gh run`, `git push|fetch|ls-remote`, `git-deliver`), 9 têm a prova num resultado
   do `git-delivery` e 59 não têm prova no turno. Lidos à mão os 15 primeiros dos 59: nenhum é uma entrega nova sem
   prova; são relatos de estado (o que falta, PRs abertas), negações que o padrão não pegou ("nenhuma PR foi mergeada")
   ou um merge provado num turno anterior. Decisão: sem trava nova, porque uma regra "afirmou entrega, mostre o recibo
   no turno" bloquearia esses relatos legítimos. O script da medição é descartável (padrão `CLAIM` e
   `DIRECT` descritos acima) e não entra no repositório.
4. Máscara nos resumos: levar o ofuscador aos três caminhos acima, se o dono ligar C7a.
