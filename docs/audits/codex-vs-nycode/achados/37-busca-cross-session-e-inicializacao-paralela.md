# Achado 37 — Escalabilidade de Sessões (`ReverseJsonlScanner` / `rg`), Startup Paralelo e Cache TTL de Updates

- **Classificação**: **Classe B** (substitui varredura integral de JSONLs para histórico/listagem por scanner reverso em cauda e busca `rg`, paraleliza `ModelRuntime.create` com `resourceLoader.reload` no startup e altera `version-check.ts` — muda fluxo de inicialização e UX de histórico; exige testes e eval de contrato de velocidade).
- **Prioridade no backlog**: #20 (Classe B — **P2**).

## 1. Como o Codex faz

1. **Scanner reverso em cauda e corte de cabeçalho (`ReverseJsonlScanner`)**: `codex-rs/rollout/src/reverse_jsonl_scanner.rs:11-70` lê chunks de `64 KiB` a partir do EOF para recuperar título/estado em `O(cauda)` e pula linhas excedendo `max_record_bytes`, enquanto `list.rs` limita varredura inicial a `HEAD_RECORD_LIMIT = 10`.
2. **Busca cross-session sob demanda com `rg` streaming**: `codex-rs/rollout/src/search.rs` invoca `rg` (`--count --fixed-strings`) em streaming para filtrar apenas caminhos compatíveis antes de abrir e parsear excerpts, sem carregar todos os textos de todas as sessões em RAM.
3. **Histórico global de prompts e inicialização paralela**: `codex-rs/message-history/src/lib.rs` mantém histórico global persistente limitado (soft cap `0.8`, lote reverso `64 KiB`) entre sessões; `core/src/session/session.rs` inicializa auth/persistência, `AGENTS.md` e skills concorrentemente via `tokio::join!`.
4. **Updates não bloqueantes com TTL de 20h e checagem npm**: `codex-rs/tui/src/updates.rs:27-58` persiste `version.json` (`last_checked_at`, `dismissed_version`, TTL `20h`) e valida disponibilidade no registro npm antes de sugerir comando de atualização.

## 2. Como o `nycode` faz

1. **Leitura integral e `allMessagesText` em RAM**: `buildSessionInfo` (`packages/coding-agent/src/core/session-manager.ts:803-893`) lê cada arquivo `.jsonl` inteiro linha a linha via `createReadStream`/`readline` e junta **todos** os textos em `allMessagesText` na RAM apenas para achar o último nome/atividade e preparar busca; igualmente, `extensions/ui/history.ts:159-194` lê JSONLs de até `128 MiB` inteiros só para listar prompts recentes no `Ctrl+R`.
2. **Inicialização sequencial em `createAgentSessionServices`**: `packages/coding-agent/src/core/agent-session-services.ts:140-155` executa `await ModelRuntime.create(...)` e só depois instancia e executa `await resourceLoader.reload(...)`, embora `DefaultResourceLoader` não dependa de `ModelRuntime` (provedores de extensões são aplicados depois em `L158-194`).
3. **`version-check.ts` dispara HTTP a cada sessão interativa**: sem cache TTL de 20h nem flag de versão dispensada ou validação de propagação no registry npm antes do banner.

## 3. Diferença Concreta

Em ambientes com centenas de sessões ou transcrições com grandes outputs de ferramentas, listar ou abrir `/resume`/`Ctrl+R` no `nycode` escala linearmente ao tamanho histórico total em disco/RAM, enquanto `ReverseJsonlScanner` + busca `rg` escala ao número de correspondências e reduz latência de cold start.

## 4. Benefício e Custo

- **Benefício**: reduz consumo de memória (elimina `allMessagesText` multi-MB), acelera `/resume` e `Ctrl+R` em ordens de grandeza, reduz tempo de boot com `Promise.all([ModelRuntime.create(...), resourceLoader.reload(...)])`, e elimina requisições HTTP redundantes ao GitHub Releases em cada startup.
- **Custo em tokens**: `0` tokens no modelo.
- **Custo em latência**: **ganho líquido** no startup e abertura de seletores de sessão/histórico.
- **Custo de manutenção**: médio (~180 linhas; reaproveita `rg` já gerenciado por `tools-manager.ts`).

## 5. Riscos e Licença

- **Riscos**: paralelizar `ModelRuntime.create` com `resourceLoader.reload` requer que nenhum construtor de extensão acesse `ModelRuntime` antes do registro pós-reload (já verdadeiro pelo mecanismo `pendingProviderRegistrations` em `agent-session-services.ts:158`). Manter fallback puro TS quando `rg` não estiver disponível.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); implementação limpa em Node Streams/`fs.open` posicional + `Promise.all`.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/coding-agent/src/core/session-manager.ts` e `extensions/ui/history.ts`: implementar leitor posicional reverso em chunks de `64 KiB` para capturar último `session_info.name`/`lastActivityTime` e cabecalho inicial (com `maxRecordBytes`); remover `allMessagesText` global usando busca `rg` sob demanda com fallback streaming.
  - `packages/coding-agent/src/core/agent-session-services.ts` e `core/sdk.ts`: rodar `ModelRuntime.create` e `resourceLoader.reload` em `Promise.all` preservando ordem de aplicação dos registros de extensões.
  - `packages/coding-agent/src/utils/version-check.ts`: adicionar cache TTL 20h + `dismissedVersion` e verificação do registro npm para instalações npm.
- **Testes unitários e de integração**:
  - Benchmark/teste com JSONL sintético de `20 MB` verificando abertura de metadata lendo `< 256 KB` do início+fim e busca `rg` funcional com e sem `rg`.
  - Teste confirmando mesma ordem de `pendingProviderRegistrations` e hooks após paralelização em `agent-session-services.ts`.
- **Plano de Eval (Classe B — contrato de desempenho)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` executando `bench/contract/speed.py` e suíte completa `./test.sh` (`docs/bench/RUNBOOK.md`).
  - **Critério de aprovação**: latência startup/sessão menor ou igual à baseline (`<= 1.0x`), zero regressão em carregamento de extensões/modelos nos testes SDK e suite S2.
- **Critério de aceite**: `npm run check` + `./test.sh` + melhoria medida no startup e `/resume`.
- **Rollback**: manter fallback de `listAll` completo / serializado via flag simples durante validação.
