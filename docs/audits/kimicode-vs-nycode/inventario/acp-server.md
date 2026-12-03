# Inventário: acp-server

Raiz `packages/acp-server` (nucleo), 47 arquivos, 8679 linhas. Lidos inteiros na sessão principal em 2026-11-29.

| Arquivo | Linhas | Papel | Dono no Nycode | Status |
|---|---:|---|---|---|
| `packages/acp-server/tsdown.config.ts` | 9 | config de build ESM com d.ts a partir de src/index.ts | sem equivalente | lido |
| `packages/acp-server/vitest.config.ts` | 43 | config do vitest: resolve imports '#/' para src e carrega texto cru | sem equivalente | lido |
| `packages/acp-server/src/acp-client.ts` | 75 | adapta o AgentContext do SDK ACP em AcpClient (session/update, request_permission, elicitation, fs, terminal) e o handle de terminal remoto | sem equivalente | lido |
| `packages/acp-server/src/approval.ts` | 150 | traduz pedido de aprovação do motor em opções ACP (aprovar uma vez, na sessão, rejeitar; revisão de plano com opções, revisar, rejeitar e sair) e a resposta de volta | sem equivalente | lido |
| `packages/acp-server/src/auth-methods.ts` | 32 | método de login por terminal (fluxo device-code) anunciado no initialize, com env repassado e _meta legado | sem equivalente | lido |
| `packages/acp-server/src/builtin-commands.ts` | 153 | comandos de barra locais do ACP (/compact, /status, /usage, /mcp, /tasks, /help) executados sem turno de LLM | sem equivalente | lido |
| `packages/acp-server/src/config-options.ts` | 83 | monta os seletores de sessão ACP: modelo, nível de thinking (off + esforços do modelo) e modo | sem equivalente | lido |
| `packages/acp-server/src/convert.ts` | 256 | converte blocos de prompt ACP (texto, imagem, resource_link file:// com faixa de linhas, resource) em ContentPart, comprime imagens grandes guardando o original, converte MCP do cliente e saída de tool | sem equivalente | lido |
| `packages/acp-server/src/events-map.ts` | 401 | projeta eventos do motor (delta de texto e thinking, tool call início/delta/upgrade/update/resultado, todo, modo, uso, título) em session/update ACP; infere ToolKind e locations | sem equivalente | lido |
| `packages/acp-server/src/index.ts` | 95 | barrel público do pacote | sem equivalente | lido |
| `packages/acp-server/src/interaction-bridge.ts` | 183 | liga as interações pendentes do motor (aprovação, pergunta) ao cliente ACP; pergunta via elicitation de formulário ou degrada para request_permission só com a 1ª pergunta; falha vira rejeição | sem equivalente | lido |
| `packages/acp-server/src/log.ts` | 16 | logger JSON em stderr (stdout é o canal JSON-RPC) | sem equivalente | lido |
| `packages/acp-server/src/marker.ts` | 14 | marcador que esconde a saída de uma tool do cliente ACP | sem equivalente | lido |
| `packages/acp-server/src/model-catalog.ts` | 50 | projeta o catálogo de modelos em entradas ACP e deduz suporte a thinking, thinking fixo e esforço padrão (heurística por nome e lista kimi-for-coding/kimi-code) | sem equivalente | lido |
| `packages/acp-server/src/modes.ts` | 55 | os 4 modos ACP (default manual, plan só leitura, auto aprova operações seguras, yolo aprova tudo) e seu mapeamento para plan + modo de permissão | sem equivalente | lido |
| `packages/acp-server/src/question.ts` | 123 | converte AskUserQuestion em opções de permissão (q<i>_opt_<j>, skip) ou em schema de elicitation de formulário (escolha única e múltipla) e lê a resposta | sem equivalente | lido |
| `packages/acp-server/src/replay.ts` | 168 | reprojeta o histórico persistido em session/update ao carregar sessão, com turnId sintético por mensagem do assistente para correlacionar tool calls | sem equivalente | lido |
| `packages/acp-server/src/server.ts` | 557 | AcpServer: initialize (capacidades, versão, auth), new/load/resume/list/close/delete/fork de sessão, prompt com cancelamento, set_mode, set_config_option, session/set_model; liga métodos ao app ACP | sem equivalente | lido |
| `packages/acp-server/src/session.ts` | 833 | AcpSession: estado de modelo/thinking/modo, roteia barra para builtin/skill/desconhecido, dirige o turno (TurnDriver com eventos antecipados e cancelamento adiado), reemite eventos, terminal, compactação, uso e título; mapeia erros de lançamento | sem equivalente | lido |
| `packages/acp-server/src/slash.ts` | 82 | parser de comando de barra e intenção (skill, builtin, desconhecido, passthrough); lista de skills ativáveis como comandos (skill:<nome>) | sem equivalente | lido |
| `packages/acp-server/src/start.ts` | 140 | inicia o servidor ACP sobre ndjson em stdio: bootstrap do motor, klient em memória, liga conexão, desvia console para stderr e fecha drenando logs e índices | `packages/coding-agent/src/modes/rpc/rpc-mode.ts` (só como transporte stdio JSONL; não é ACP) | lido |
| `packages/acp-server/src/types.ts` | 7 | aliases de tipos do SDK ACP (stop reason, status e kind de tool) | sem equivalente | lido |
| `packages/acp-server/src/version.ts` | 31 | negociação de versão do protocolo ACP (v1, spec v0.10.x, SDK 0.23.0) | sem equivalente | lido |
| `packages/acp-server/src/acp-fs/acpConnection.ts` | 137 | serviço de escopo App que guarda o cliente ACP e as capacidades de fs e terminal; avisa quando um terminal é criado | sem equivalente | lido |
| `packages/acp-server/src/acp-fs/acpFsService.ts` | 167 | sistema de arquivos de sessão que lê e escreve texto pelo cliente ACP (buffers do editor) quando a capacidade existe, senão usa o disco; append por leitura+escrita | sem equivalente | lido |
| `packages/acp-server/src/acp-fs/index.ts` | 13 | barrel que registra os serviços acp-fs | sem equivalente | lido |
| `packages/acp-server/src/acp-terminal/acpTerminalRunner.ts` | 185 | overlay de ambiente local: chamadas da tool Bash viram terminal/* do cliente (polling de saída a cada 250 ms, limite 4 MiB); o resto roda local | sem equivalente | lido |
| `packages/acp-server/src/acp-terminal/index.ts` | 1 | barrel do overlay de terminal | sem equivalente | lido |
| `packages/acp-server/test/acp-fs.test.ts` | 196 | teste do AcpHostFileSystem: append, not found, falha de transporte, bytes UTF-8 e binários, fallback local, erros de diretório pai (9 casos) | sem equivalente | lido |
| `packages/acp-server/test/acp-terminal.test.ts` | 117 | teste do overlay de terminal: Bash vai para o terminal ACP, outros spawns ficam locais, sem capacidade e ambiente remoto inalterados (5 casos) | sem equivalente | lido |
| `packages/acp-server/test/approval.test.ts` | 197 | teste do mapeamento de aprovação, revisão de plano, ids legados do kimi-cli e rótulo escolhido (15 casos) | sem equivalente | lido |
| `packages/acp-server/test/close.test.ts` | 175 | teste de session/close, reparo de binding ACP persistido e binding remoto desconectado (5 casos) | sem equivalente | lido |
| `packages/acp-server/test/config.test.ts` | 502 | teste dos seletores de modo, modelo e thinking, set_model com sufixo ',thinking', esforços e $/cancel_request (22 casos) | sem equivalente | lido |
| `packages/acp-server/test/convert.test.ts` | 156 | teste da conversão de MCP do cliente, blocos de prompt e compressão de imagem com original guardado (8 casos) | sem equivalente | lido |
| `packages/acp-server/test/di-shadow.test.ts` | 48 | experimento de DI: seed na mesma camada sobrescreve registro e escopo filho sombreia o pai (2 casos) | sem equivalente | lido |
| `packages/acp-server/test/e2e-turn.test.ts` | 981 | e2e com LLM roteirizado: turno, aprovação, elicitation, prompt concorrente, cancelamento, locations, streaming de args, comandos builtin, terminal reverso, higiene de erro | sem equivalente | lido |
| `packages/acp-server/test/initialize.test.ts` | 216 | teste de negociação de versão e handshake initialize (antes do boot, versão maior, auth por terminal) (8 casos) | sem equivalente | lido |
| `packages/acp-server/test/interaction-bridge.test.ts` | 362 | teste da ponte de interação: aprovação, escopo de sessão, falha, plano, pergunta, deduplicação, elicitation e fallback (11 casos) | sem equivalente | lido |
| `packages/acp-server/test/kap-parity.test.ts` | 197 | paridade KAP x ACP por cenário do ledger tests/scenarios/capabilities/conversation.json e cobertura das capacidades anunciadas | sem equivalente | lido |
| `packages/acp-server/test/lifecycle.test.ts` | 578 | teste do ciclo de sessão: fechamento ordenado, new/list/resume/load/fork/delete, MCP efêmero, reinício do host, dirs adicionais, título, logout, filtro por cwd | sem equivalente | lido |
| `packages/acp-server/test/question.test.ts` | 149 | teste de pergunta via opções de permissão e via elicitation (escolha única, múltipla, valores fora da lista) (10 casos) | sem equivalente | lido |
| `packages/acp-server/test/replay.test.ts` | 126 | teste da reprojeção do histórico: usuário, assistente com tool, erro, thinking, órfão, turnId sintético (7 casos) | sem equivalente | lido |
| `packages/acp-server/test/skills.test.ts` | 283 | teste da paleta de comandos com skills, ordem do push, ativação de skill, comando desconhecido, /help e alias do host | sem equivalente | lido |
| `packages/acp-server/test/_helpers/acpClient.ts` | 165 | cliente ACP de teste em memória sobre ndjson com handlers de requisições reversas | sem equivalente | lido |
| `packages/acp-server/test/_helpers/fakeModelConfig.ts` | 55 | gera config.toml com modelos falsos (thinking, esforços, imagem) | sem equivalente | lido |
| `packages/acp-server/test/_helpers/png.ts` | 41 | gera PNG sólido de teste (CRC32 e deflate) | sem equivalente | lido |
| `packages/acp-server/test/_helpers/scriptedProvider.ts` | 76 | provedor de LLM roteirizado que registra o histórico de chamadas | sem equivalente | lido |

## Notas da lane

- O Nycode não tem ACP. O mais próximo é o modo RPC (`packages/coding-agent/src/modes/rpc/rpc-mode.ts:55`), JSONL em stdio com protocolo próprio. O Kimi expõe o mesmo motor por ACP v1 (`packages/acp-server/src/version.ts:7`) e anuncia carregar, retomar, listar, fechar, apagar e bifurcar sessão (`src/server.ts:136-151`).
- Edição pelo editor: com a capacidade `fs` do cliente, a leitura e a escrita de texto passam pelo editor (buffers não salvos) e não pelo disco (`src/acp-fs/acpFsService.ts:46`). Bytes que não são UTF-8 continuam no disco.
- Terminal no editor: com a capacidade `terminal`, só a tool Bash vira `terminal/create` do cliente. A chamada é reconhecida pela forma: `-c`, `NO_COLOR=1`, `TERM=dumb` (`src/acp-terminal/acpTerminalRunner.ts:21`). A saída é lida por polling a cada 250 ms (`:19`).
- Os modos ACP juntam plan e permissão em 4 valores: default, plan, auto e yolo (`src/modes.ts:4-25`). No Nycode, plan (`extensions/plan-mode`) e bypass (`core/permissions/bypass-state.ts`) são controles separados.
- Uma pergunta ao usuário vira formulário (elicitation) quando o cliente suporta. Senão degrada para `request_permission` só com a primeira pergunta e registra as outras como perdidas (`src/interaction-bridge.ts:156`). Uma falha de RPC numa aprovação vira rejeição (`:91`).
- A falha de lançamento de turno sai como erro interno fixo, sem a mensagem do motor (`src/session.ts:81-117`), e há teste de que não vaza (`test/e2e-turn.test.ts`, "never leaks the engine message").
- Paridade KAP x ACP é testada por um ledger de cenários e capacidades anunciadas (`test/kap-parity.test.ts`, ledger em `tests/scenarios/capabilities/conversation.json`). Um teste falha se o cliente anuncia uma capacidade que não tem cenário nem exceção justificada.
- O suporte a thinking é deduzido por heurística de nome (`thinking`, `reason`) e por uma lista fixa de modelos Kimi (`src/model-catalog.ts:13`). É específico dos modelos Kimi.
