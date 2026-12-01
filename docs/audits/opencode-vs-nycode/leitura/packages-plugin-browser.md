# Leitura integral: packages-plugin-browser

OpenCode `fc31a485`. 15/15 arquivos de produção lidos linha a linha e conferidos (número de linhas e selo contra o arquivo real; `../verificacoes.md`, V6). Termos vetados pelo `residuo` aparecem como p·i. Os trechos e textos dos candidatos são dos workers (faixas de linha estimadas, a ferramenta de leitura não numera); o veredito é da auditoria (`../leitura.md`, camada 5).

## Candidatos (13)

| Trecho | Mecanismo (worker) | Veredito |
|---|---|---|
| `packages/plugin-browser/src/connection.ts:~` | (linhas aproximadas) \[S,L\] reconcileStaleGrants revoga grants órfãos no startup, poupando processos vivos; permission hook nega quando as regras não podem ser lidas (grant não decide sozinho); prompt filho revoga grant copiado antes do primeiro passo. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/files.ts:~` | (linhas aproximadas) \[S\] authorize antes de qualquer leitura; read só lê arquivos regulares e limita o total a MAX\_FILE\_BYTES (5 MiB); captureName impede .. e nomes reservados do Windows. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/machine.ts:~` | (linhas aproximadas) \[S,L\] máquina de estados do anexo: sincronia de permissão com timeout de 10 s, pedido com timeout de 60 s (resultado marcado como desconhecido), e mensagens que dizem se a ação pode já ter rodado antes de repetir. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/preview-path.ts:1-31` | \[S\] caminho remoto só com segmentos relativos portáveis; rejeita .., separadores codificados e nomes reservados do Windows. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/proxy-machine.ts:1-55` | \[S\] no máximo uma leitura pendente por túnel; sem leitura depois de EOF ou destruição. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/proxy.ts:~` | (linhas aproximadas) \[S\] proxy local com usuário e senha aleatórios (128 e 256 bits), comparação em tempo constante, cabeçalho máximo de 64 KB e timeouts de 30 s e 10 s. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/rpc.ts:~` | (linhas aproximadas) \[T,S\] contratos com limites: texto 100 000 caracteres, arquivo 5 MiB, chunk de túnel 64 KiB; parâmetro desconhecido é recusado listando os válidos; espera máxima de 30 s. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/skill.ts:1-97` | \[P,X\] instruções da skill browser só entram no contexto enquanto há anexo ativo; conteúdo de página é marcado como não confiável. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/tools.ts:~` | (linha aproximada) \[S,T\] execute autoriza antes de ler abas ou arquivos; normalizeAction recusa campos conflitantes; modelResult marca a saída como dado de página não confiável. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/tunnel-machine.ts:6-8` | \[S\] MAX\_TUNNELS = 64 limita conexões por anexo; a vaga é reservada antes do await, então aberturas concorrentes não passam do teto. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/tunnel.ts:~` | (linha aproximada) \[S\] read entrega no máximo TUNNEL\_CHUNK\_BYTES por chamada; buffers do socket dão backpressure, sem acumular stream ilimitado. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/wildcard.ts:1-23` | \[S\] match de padrão de permissão copiado do core, com ignoreCase só quando o servidor roda em Windows. | C (R25): navegador do app desktop |
| `packages/plugin-browser/src/workspace.ts:1-19` | \[S\] workspaceTarget confere nome e alvo real (realpath) dentro dos roots, evitando sair do workspace por link. | C (R25): navegador do app desktop |

## Arquivos

| arquivo | linhas | selo | papel | cat | cand |
|---|---:|---|---|---|---|
| `packages/plugin-browser/script/pack.ts` | 5 | `await pack(path.resolve(import.meta.dir,` | empacota o plugin do navegador | U | N |
| `packages/plugin-browser/src/connection.ts` | 476 | `}` | Conexão do navegador: anexo, grants, pedidos e permissões | S,L | S |
| `packages/plugin-browser/src/files.ts` | 209 | `}` | Arquivos do navegador: autorização, upload, exportação | S,T | S |
| `packages/plugin-browser/src/index.ts` | 13 | `})` | Plugin browser: monta conexão e ferramentas | X | N |
| `packages/plugin-browser/src/machine.ts` | 731 | `}` | Máquina de estados do anexo e dos pedidos do navegador | S,L | S |
| `packages/plugin-browser/src/preview-path.ts` | 31 | `}` | Valida caminhos de pré-visualização do workspace | S | S |
| `packages/plugin-browser/src/proxy-machine.ts` | 55 | `}` | Estado de leitura dos sockets do proxy | S | S |
| `packages/plugin-browser/src/proxy.ts` | 348 | `}` | Proxy HTTP/CONNECT local com credenciais aleatórias | S | S |
| `packages/plugin-browser/src/rpc.ts` | 758 | `})` | Contratos RPC e esquemas das ações do navegador | T,S | S |
| `packages/plugin-browser/src/skill.ts` | 97 | `})` | Skill do navegador, injetada só com anexo ativo | P,X | S |
| `packages/plugin-browser/src/tools.ts` | 561 | `}` | Ferramenta browser: wait, preview, normalização e autorização | T,S | S |
| `packages/plugin-browser/src/tunnel-machine.ts` | 194 | `}` | Máquina de estados dos túneis TCP, com limite de 64 | S,L | S |
| `packages/plugin-browser/src/tunnel.ts` | 156 | `}` | Túneis TCP com leitura e escrita limitadas | S | S |
| `packages/plugin-browser/src/wildcard.ts` | 23 | `}` | Casamento de padrões de permissão (cópia do core) | S | S |
| `packages/plugin-browser/src/workspace.ts` | 19 | `}` | Confere que o alvo real fica dentro do workspace | S | S |
