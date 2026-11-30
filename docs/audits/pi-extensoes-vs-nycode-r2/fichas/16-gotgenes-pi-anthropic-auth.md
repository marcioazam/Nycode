# 16 — `@gotgenes/pi-anthropic-auth` (`16-gotgenes-pi-anthropic-auth`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `@gotgenes/pi-anthropic-auth@3.7.0`
- **Repositório / commit:** `gotgenes/pi-anthropic-auth@3766ccd3d0`
- **Categoria / score de triagem:** `provedores-auth` (score `58.5`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `348131a40307394e9e873c9d6ec935244d79e3995be2cca4ce3fa121de53170a`
- **Reconciliação de arquivos:** `23/23` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `19` arquivos de código (`2.946` LOC), `2` docs, `2` pulados.
- **Prova de leitura:** Lidos 100% dos 19 arquivos `.ts` em `package/src/` (`index.ts`, `billing-header.ts`, `billing-version-sync.ts`, `system-prompt-shaping.ts`, `account-profile.ts`, `constants.ts`, `oauth.ts`, `headers.ts`, `status.ts`, entre outros), além de `package/package.json` e `package/README.md`.

## 2. Função, Arquitetura e Superfície Pi

Shim de autenticação OAuth para Anthropic projetado explicitamente para disfarçar requisições do Pi como se fossem originadas do Claude Code oficial, contornando o gate de cobrança de terceiros da Anthropic (`"You're out of extra usage"`).

- **Manifesto `pi`:** `{"extensions": ["./src/index.ts"]}`.
- **Ferramentas registradas:** `0`.
- **Comandos slash (1):** `/anthropic-auth:status`.
- **Hooks registrados (1):** `session_start`.
- **Dependências runtime npm:** `[]`.

## 3. Trechos Técnicos Relevantes

- **Forja de `x-anthropic-billing-header` (`package/src/billing-header.ts:18-99`):** sintetiza o cabeçalho de billing do Claude Code combinando um salt extraído por engenharia reversa (`[REDACTED]`) com amostragem de caracteres nos índices `[4, 7, 20]` da mensagem do usuário (`cc_version`, `cch`, `cc_entrypoint`).
- **Evasão de classificador de prompt (`package/src/constants.ts:29-37,97-120`, `package/src/system-prompt-shaping.ts`):** reescreve o system prompt do Pi para imitar o formato do Claude Code e driblar o detector server-side de clientes de terceiros.
- **Auto-incremento de versão spoofada (`package/src/billing-version-sync.ts`):** intercepta respostas HTTP `400` com erro `claude_code_version_too_old` e eleva automaticamente o `cc_version` falsificado.
- **Endpoint OAuth não documentado (`package/src/account-profile.ts:8`):** consulta `https://api.anthropic.com/api/oauth/profile` para inspecionar perfil/plano da conta.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `0H / 2M / 0L` (`pi-package-manifest`, `pi-extension-code`) — scanner estático não detecta falsificação de protocolos proprietários.
- **Achados críticos da auditoria manual:**
  - **CRÍTICO — Contorno deliberado de controle de acesso/cobrança e spoofing de identidade:** forja cabeçalhos criptográficos/hash de billing (`billing-header.ts:18-99`), manipula system prompt para evasão de fingerprinting (`system-prompt-shaping.ts`) e consome endpoint interno não documentado (`account-profile.ts:8`).
  - Viola frontalmente as regras de segurança e conformidade do nycode (nunca contornar controle de acesso, verificação de credenciais ou falsificar identidade de cliente).
- **Classificação de segurança:** `BLOQUEAR` (evasão de billing/classificador).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `32` tokens (`o200k_base`) declarados no inventário, porém reescreve o system prompt em runtime (`system-prompt-shaping.ts`), invalidando prefixo e alterando comportamento do modelo.
- **Latência:** requisições extras a `/api/oauth/profile` e retries em `400 claude_code_version_too_old`.
- **Manutenção:** corrida armamentista permanente contra mudanças de hash/versão/classificador da Anthropic.

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade jurídica/contratual:** **inviável** — viola Termos de Serviço da Anthropic e expõe usuários a suspensão de conta por fraude de cabeçalho de cobrança.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `@gotgenes/pi-anthropic-auth` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Autenticação Anthropic | Forja `x-anthropic-billing-header` (`billing-header.ts:18-99`), reescreve prompt e spoofa `cc_version` | Fluxos documentados e legítimos em `packages/ai/src/providers/anthropic.ts:1-90` e `packages/coding-agent/src/core/auth-storage.ts:1-508` |
| Conformidade de segurança | Contorna gate de cobrança e classificador de cliente | Proíbe explicitamente bypass de controle de acesso e spoofing de identidade |
| Estabilidade | Quebra a cada rotação de versão/salt da Anthropic | Estável sobre contratos públicos da API |

## 8. Veredito, Ação e Classe

- **Veredito:** `REJEITAR` — extensão dedicada exclusivamente a falsificar identidade de cliente e contornar o controle de cobrança/classificador da Anthropic; incompatível com as diretrizes de segurança e conformidade do nycode.
- **Ação:** `REJEITAR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
