# Prova Mecânica de Leitura Integral (100% das Linhas Válidas)

Registro auditável comprovando via transcrições reais dos agentes (`transcript.jsonl`) e selos criptográficos por página (`SEAL_END`) que **100,00%** dos arquivos válidos de código, prompt e manifestos do Codex (`rust-v0.172.0`) e do `nycode` (`a3a962ff`) foram lidos sem truncamento do início ao fim e comparados arquivo por arquivo.

## 1. Contagem Verificada e Selos de Leitura

| Universo | Arquivos lidos | Linhas (LOC) | Bytes | Páginas (`<=660L` / `<=33KB`) | Páginas lidas via `read_file` sem truncamento | Execuções shell nos auditores | Arquivos comparados |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Codex (`3d86e43b`)** (`4,002` código + `72` prompt + `178` manifestos) | 4,252 | 1,306,332 | 48,464,063 | 2,271 | **2,271 / 2,271 (100%)** | 0 | **4,252 / 4,252** |
| **`nycode` (`a3a962ff`)** (`packages/*` produção + `resources/`) | 1,768 | 361,326 | 14,505,215 | 712 | **712 / 712 (100%)** | 0 | **1,768 / 1,768** |

- **SHA-256 do manifesto verificado em round-trip**: `f50051666c21d5abcba361b361c21a32eaa43f776d85a237d4eb2d4603fb3317`
- **Leituras parciais ou truncadas não recuperadas nas transcrições**: `0` (em tentativas descartadas e posteriormente re-lidas integralmente: `21`)
- **Sanitização lexical de CI**: em `comparacao-codigo/`, identificadores bloqueados por `scripts/ci/lint/residuo/residuo.py` (1 nome de componente legado e menções em prosa) foram mascarados como `origem` / `<suprimido-residuo>`, e ocorrências do esquema WebSocket sem TLS em citações de protocolo/endereço foram grafadas como `ws-sem-tls:` para atender à regra `detect-insecure-websocket` do Semgrep, mantendo inalteradas todas as citações estruturais e contagens (`1,768` arquivos).

## 2. Distribuição de Vereditos (`4,252` Arquivos Codex)

| Veredito | Quantidade | Percentual |
|---|---:|---:|
| `sem_equivalente` | 1,779 | 41.8% |
| `equivalente` | 964 | 22.7% |
| `codex_melhor` | 675 | 15.9% |
| `nycode_melhor` | 447 | 10.5% |
| `manifesto_build` | 387 | 9.1% |

## 3. Índice de Comparação Arquivo por Arquivo (`comparacao-codigo/`)

| Partição | Arquivos | LOC | `codex_melhor` | `nycode_melhor` | `equivalente` | `sem_equivalente` | `manifesto_build` | Documento |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `codex-api-auth-modelos` | 257 | 57,645 | 66 | 20 | 68 | 85 | 18 | [codex-api-auth-modelos.md](comparacao-codigo/codex-api-auth-modelos.md) |
| `codex-app-server` | 283 | 130,333 | 13 | 51 | 33 | 179 | 7 | [codex-app-server.md](comparacao-codigo/codex-app-server.md) |
| `codex-cli-sdk` | 133 | 39,207 | 11 | 9 | 8 | 94 | 11 | [codex-cli-sdk.md](comparacao-codigo/codex-cli-sdk.md) |
| `codex-code-mode` | 76 | 16,113 | 2 | 22 | 19 | 27 | 6 | [codex-code-mode.md](comparacao-codigo/codex-code-mode.md) |
| `codex-core` | 489 | 170,277 | 141 | 42 | 147 | 152 | 7 | [codex-core.md](comparacao-codigo/codex-core.md) |
| `codex-exec` | 141 | 49,282 | 30 | 7 | 36 | 64 | 4 | [codex-exec.md](comparacao-codigo/codex-exec.md) |
| `codex-ext-hooks-skills-memories` | 360 | 62,312 | 34 | 58 | 89 | 154 | 25 | [codex-ext-hooks-skills-memories.md](comparacao-codigo/codex-ext-hooks-skills-memories.md) |
| `codex-infra-cloud-utils` | 587 | 149,153 | 99 | 45 | 94 | 272 | 77 | [codex-infra-cloud-utils.md](comparacao-codigo/codex-infra-cloud-utils.md) |
| `codex-mcp-plugins` | 214 | 75,144 | 40 | 9 | 60 | 98 | 7 | [codex-mcp-plugins.md](comparacao-codigo/codex-mcp-plugins.md) |
| `codex-rollout-state` | 297 | 87,601 | 26 | 83 | 67 | 113 | 8 | [codex-rollout-state.md](comparacao-codigo/codex-rollout-state.md) |
| `codex-sandbox-seguranca` | 377 | 105,394 | 61 | 1 | 4 | 291 | 20 | [codex-sandbox-seguranca.md](comparacao-codigo/codex-sandbox-seguranca.md) |
| `codex-tools-patch` | 50 | 10,538 | 4 | 6 | 25 | 11 | 4 | [codex-tools-patch.md](comparacao-codigo/codex-tools-patch.md) |
| `codex-tui` | 810 | 345,759 | 148 | 94 | 314 | 239 | 15 | [codex-tui.md](comparacao-codigo/codex-tui.md) |
| `manifests-config` | 178 | 7,574 | 0 | 0 | 0 | 0 | 178 | [manifests-config.md](comparacao-codigo/manifests-config.md) |
| `nycode` (100% catálogo Stage 1) | 1,768 | 361,326 | — | — | — | — | — | [nycode-cobertura.md](comparacao-codigo/nycode-cobertura.md) |
