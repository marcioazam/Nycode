# 31 — `@cortexkit/pi-antigravity-auth` (`31-cortexkit-pi-antigravity-auth`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@cortexkit/pi-antigravity-auth@3.2.5` (`cortexkit/antigravity-auth`, commit `63dab1acbf`)
- **SHA-256 (tarball)**: `b6b8b8fcb04eb0ed60976e6b3e7a02cf27f780c68528dbb13ff2b32ba8abaceb`
- **Score de ranking**: `53.28`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `33` arquivos totais no tarball (`1` arquivo de runtime JS `package/dist/index.js` com `2.634` LOC, `1` `package/README.md` com `161` LOC, `1` `package/LICENSE` com `21` LOC, `1` `package/package.json` com `52` LOC, e `29` arquivos `.d.ts`/`.map` gerados pelo compilador TypeScript sem fonte `.ts` empacotada).
- **Superfície Pi declarada**: `package/package.json:21-24` declara `pi.extensions: ["./dist/index.js"]`; `0` ferramentas (`registerTool`), `1` comando (`/antigravity`), `2` eventos de ciclo de vida (`session_start`, `session_shutdown` via `pi.on?.(...)` em `package/dist/index.js:2586-2602`; o inventário automático registrou `hook_events: []` devido ao encadeamento opcional `pi.on?.`).
- **Dependências runtime (`package/package.json:26-30`)**: `@cortexkit/antigravity-auth-core@3.2.5`, `@cortexkit/claustrum-client@0.21.0`, `@cortexkit/subc-client@0.24.0` (3 pacotes externos não empacotados no tarball).
- **Prova de leitura**: leitura integral de `package/package.json` (`1-52`), `package/README.md` (`1-161`), `package/LICENSE` (`1-21`) e `package/dist/index.js` (`1-2634`) em `~/source/pi-ext-ref-r2/31-cortexkit-pi-antigravity-auth/pkg/`.

## 2. Função, Arquitetura e Superfície Pi

A extensão substitui o provedor nativo `google` no Pi por um adaptador de transporte voltado ao backend interno do Google Antigravity (`https://cloudcode-pa.googleapis.com`), permitindo rotear chamadas de modelos Gemini e Claude hospedados via contas Google pessoais/Workspace (OAuth / quota do produto Antigravity) em vez da API oficial Google AI Studio ou Vertex AI.

Arquitetura observada em `package/dist/index.js`:

1. **Delegação de autenticação e transporte a pacotes externos** (`package/dist/index.js:1-60`): importa `authorizeAntigravity`, `fetchWithAgyCliTransport`, gestão de perfis multi-conta e fingerprinting de cliente dos pacotes `@cortexkit/antigravity-auth-core`, `@cortexkit/claustrum-client` e `@cortexkit/subc-client`.
2. **Registro e sequestro do provedor `google`** (`package/dist/index.js:2386,2432,2447,2495-2498`): registra o provedor sob o ID `"google"` com `baseUrl: "https://cloudcode-pa.googleapis.com"`, sobrescrevendo o provedor oficial embutido no agente.
3. **Mutação do cofre `~/.pi/agent/auth.json`** (`package/dist/index.js:2560-2575`): grava/atualiza slot de credencial em `auth.json` com valor placeholder/tombstone para satisfazer o fluxo de autenticação do host enquanto delega o token real ao store próprio.
4. **Comando interativo `/antigravity`** (`package/dist/index.js:2586-2630`): subcomandos de login, rotação de contas, diagnóstico e status; limpeza de recursos em `session_start` e `session_shutdown`.

## 3. Trechos Técnicos Relevantes

Aviso explícito de suspensão permanente de contas Google no topo da documentação oficial do pacote (`package/README.md:3-11`):

```text
package/README.md:3-11
Aviso explícito de risco de banimento: usuários relatam respostas
`403 PERMISSION_DENIED` / `TOS_VIOLATION` e suspensão da conta Google inteira
(incluindo bloqueio do CLI oficial) ao usar clientes de terceiros contra o
endpoint do Antigravity.
```

Sobrescrita do provedor nativo `google` e direcionamento ao endpoint interno `cloudcode-pa.googleapis.com` (`package/dist/index.js:2386,2495-2498`):

```js
// package/dist/index.js:2386, 2495-2498 (resumo estrutural)
const ANTIGRAVITY_BASE_URL = "https://cloudcode-pa.googleapis.com";
// ...
pi.registerProvider("google", {
  baseUrl: ANTIGRAVITY_BASE_URL,
  // delega OAuth e transporte CLI ao pacote @cortexkit/antigravity-auth-core
});
```

Escrita em `~/.pi/agent/auth.json` com slot sintético/tombstone (`package/dist/index.js:2560-2575`) e redação defensiva de credenciais em logs (`redactCredentialText`, permissões `0o700`/`0o600`), mostrando que o wrapper em si evita vazar tokens em texto plano, mas a operação central permanece acoplada a um endpoint não público.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` High, `2` Medium (`pi-extension-code`, `pi-package-manifest`), `1` Low (`network-hosts`: `cloudcode-pa.googleapis.com`, `generativelanguage.googleapis.com`).
- **Scripts de ciclo de vida**: ausentes (`package/package.json:31-38` contém apenas `build`/`test`/`typecheck` de desenvolvimento, sem `postinstall`/`preinstall`).
- **Segredos literais no wrapper**: nenhum segredo OAuth cru encontrado em `package/dist/index.js` (diferente de wrappers que embutem `client_secret` diretamente no arquivo da extensão; aqui toda a lógica OAuth, transporte e cabeçalhos de cliente foi externalizada para as 3 dependências `@cortexkit/*`, não auditáveis no tarball isolado).
- **Risco crítico — Violação de Termos de Serviço (`TOS_VIOLATION`) e risco de suspensão de conta**: o próprio `package/README.md:3-11` confirma que o uso do endpoint interno `cloudcode-pa.googleapis.com` via cliente de terceiros desencadeia bloqueios `403 PERMISSION_DENIED` (`TOS_VIOLATION`) e suspensão integral de contas Google. Além disso, o sequestro silencioso do provedor `"google"` e a escrita direta em `~/.pi/agent/auth.json` sem lock coordenado criam risco de corrupção e interferência com credenciais legítimas da API Google.
- **Superfície opaca de cadeia de suprimentos**: 3 dependências externas `@cortexkit/*` (sem código-fonte incluído no tarball) controlam o transporte HTTP (`fetchWithAgyCliTransport`) e a autenticação OAuth.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens por turno (`o200k_base`)**: `56` tokens estimados no inventário (`0` ferramentas de modelo, apenas registro de comando `/antigravity`).
- **Latência**: overhead de handshake OAuth, rotação multi-conta e transporte proxy/CLI em cada requisição.
- **Manutenção**: risco altíssimo de quebra contínua (corrida de gato e rato contra cabeçalhos, versões e bloqueios de abuso em `cloudcode-pa.googleapis.com`), somado a 3 pacotes externos acoplados e ausência de código-fonte `.ts` no tarball publicado.

## 6. Licença e Viabilidade Jurídica

- **Licença do código**: MIT (`package/LICENSE:1-21`).
- **Viabilidade jurídica e operacional**: **inviável**. Embora o código seja MIT, o propósito funcional do pacote viola os Termos de Serviço do provedor Google (`TOS_VIOLATION`), conforme admitido no próprio `package/README.md:3-11`, expondo usuários do nycode à suspensão definitiva de suas contas Google.

## 7. Comparação Direta vs nycode (main + PR #464)

- **Provedores oficiais Google no nycode (`origin/main`)**:
  - `packages/ai/src/providers/google.ts:1-15` (API oficial Gemini via `GEMINI_API_KEY`).
  - `packages/ai/src/providers/google-vertex.ts:1-100` (Google Cloud Vertex AI com credenciais ADC/serviço oficiais).
- **Armazenamento seguro de credenciais (`origin/main`)**:
  - `packages/coding-agent/src/core/auth-storage.ts:37-79` usa `proper-lockfile` e permissões restritas `0o600`/`0o700`, sem sobrescrita concorrente de slots por extensões.
- **Integrações nativas de cliente/stream (`PR #464`)**:
  - `PR #464 (packages/coding-agent/src/modes/acp/acp-mode.ts:1-565)` oferece integração ACP nativa documentada (Achado 20).
  - `PR #464 (packages/ai/src/utils/stream-watchdog.ts:1-208)` protege streams contra travamentos sem depender de transportes não oficiais.
- **Verificação de lacuna**: não há lacuna legítima. Mesmo padrão rejeitado na Rodada 1 (`pi-antigravity`): o nycode suporta exclusivamente endpoints oficiais sancionados pelos provedores.

## 8. Veredito, Ação e Classe

- **Veredito**: **REJEITAR** — violação explícita de Termos de Serviço (`TOS_VIOLATION`) com risco documentado de suspensão permanente de contas Google, sequestro do provedor `google` e 3 dependências externas opacas de transporte/OAuth.
- **Ação**: `REJEITAR`
- **Classe**: `Classe C`
