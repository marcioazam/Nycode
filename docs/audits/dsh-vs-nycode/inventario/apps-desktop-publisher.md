# Inventário `dsh`: `apps-desktop-publisher`

Total: **45** arquivos (3783 linhas; `codigo`: 28, `teste`: 17, `gerado`: 0; `sem equivalente`: 37).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `apps/desktop-publisher/src/cos-operation.ts` | codigo | `sem equivalente` | [44L] cosOperation (L13-44) impõe deadline compartilhado via AbortController e wrappers httpModules às requisições e retentativas do SDK COS, aguardando close dos sockets. |
| `apps/desktop-publisher/src/desktop-auto-update-environment.d.mts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [122L] Declarações TypeScript de contratos e resolvers de canal e destino em desktop-auto-update-environment.mjs (L2-122). |
| `apps/desktop-publisher/src/desktop-auto-update-environment.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [211L] resolveDesktopAutoUpdateConfig (L163-192) e resolveDesktopUploadConfig (L202-211) resolvem canais, origens, URLs de instalador e prefixos COS para test e production. |
| `apps/desktop-publisher/src/desktop-cos.ts` | codigo | `sem equivalente` | [54L] createDesktopCos (L35-54) instancia cliente COS em ap-beijing sem redirects, troca de host ou retries automáticos de chunk e remove Cache-Control vazio. |
| `apps/desktop-publisher/src/desktop-publication-failure.ts` | codigo | `sem equivalente` | [61L] DesktopCosOperationError (L10-19) e desktopPublicationFailure (L27-61) produzem diagnósticos sanitizados para stderr e auditoria sem expor credenciais ou respostas brutas. |
| `apps/desktop-publisher/src/desktop-publish-config.ts` | codigo | `sem equivalente` | [57L] readDesktopPublishConfig (L26-33) e readDesktopUploadCredentials (L40-47) separam configuração pública validada com Zod dos arquivos de segredos COS. |
| `apps/desktop-publisher/src/desktop-publish-cos.ts` | codigo | `sem equivalente` | [84L] desktopPublishCos (L24-84) restringe leituras e uploads às chaves do plano com limite de 1 MiB para feeds YAML, MD5 e x-cos-forbid-overwrite. |
| `apps/desktop-publisher/src/desktop-publish-qualification.d.mts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [7L] Declaração TypeScript de desktopPublishQualificationError (L7) para rejeitar pacotes de depuração não qualificados. |
| `apps/desktop-publisher/src/desktop-publish-qualification.mjs` | codigo | `apps/p2-mac/scripts/package-app.sh` | [15L] desktopPublishQualificationError (L8-15) gera diagnóstico impedindo publicação de builds unsigned ou unnotarized em test ou production. |
| `apps/desktop-publisher/src/desktop-publish-record.ts` | codigo | `sem equivalente` | [133L] withDesktopChannelLock (L16-27), createDesktopPublicationRecord (L42-69) e findDesktopPublication (L98-133) gerenciam lock exclusivo e diário JSONL durável. |
| `apps/desktop-publisher/src/desktop-publish-route.ts` | codigo | `apps/p2-mac/scripts/release-secrets.sh` | [70L] resolveDesktopPublishRoute (L44-70) vincula manifesto retido à tentativa, job e label único do runner original na API do GitHub. |
| `apps/desktop-publisher/src/desktop-publish-targets.ts` | codigo | `sem equivalente` | [18L] desktopPackageWorkflows (L5-9) e desktopPublishRunnersSchema (L14-18) mapeiam alvos suportados para workflows aprovados e schemas de runners. |
| `apps/desktop-publisher/src/desktop-publish.ts` | codigo | `apps/p2-mac/scripts/package-app.sh` | [134L] publishDesktopRelease (L82-134) valida progressão semver, reconcilia SHA-512 remoto de binários e feeds YAML, envia alterações e executa tag de produção. |
| `apps/desktop-publisher/src/desktop-purge-recovery.ts` | codigo | `sem equivalente` | [149L] recoverDesktopPurge (L93-149) e observe (L40-82) reconciliam status de purge EdgeOne no histórico antes de aceitar reenvio manual. |
| `apps/desktop-publisher/src/desktop-purge-types.ts` | codigo | `sem equivalente` | [7L] DesktopPurgeConfig (L2-7) define zona EdgeOne, URL pública e credenciais não serializáveis. |
| `apps/desktop-publisher/src/desktop-release-store.ts` | codigo | `apps/p3/scripts/release-local.ts` | [158L] retainDesktopRelease (L79-121) e verifyRetainedDesktopRelease (L150-158) copiam artefatos fora do checkout, conferem SHA-512 e gravam manifest.json atômico. |
| `apps/desktop-publisher/src/desktop-releases-root.ts` | codigo | `sem equivalente` | [15L] desktopReleasesRoot (L9-15) resolve o diretório absoluto de retenção de releases a partir de DSH\_PACKAGING\_CONFIG\_DIR ou DSH\_DESKTOP\_RELEASES\_DIR. |
| `apps/desktop-publisher/src/desktop-rollout.ts` | codigo | `sem equivalente` | [128L] prepareDesktopRollout (L41-77), verifyDesktopRolloutFeed (L85-95) e rolloutDesktopRelease (L104-128) elevam stagingPercentage em metadados já publicados. |
| `apps/desktop-publisher/src/desktop-upload-types.ts` | codigo | `sem equivalente` | [37L] DesktopUploadArtifact (L5-15), DesktopUploadPlan (L18-32) e DesktopSingleUploadPlan (L35-37) tipam artefatos e planos de upload Desktop. |
| `apps/desktop-publisher/src/desktop-website-installer.ts` | codigo | `sem equivalente` | [116L] prepareWebsiteInstaller (L32-76) e uploadWebsiteInstaller (L87-116) verificam SHA-512 com FileHandle aberto e publicam instalador fixo no COS. |
| `apps/desktop-publisher/src/preflight-desktop-publish-local.d.mts` | codigo | `sem equivalente` | [6L] Declaração TypeScript de preflightDesktopPublishLocal (L6) para validação local antecipada. |
| `apps/desktop-publisher/src/preflight-desktop-publish-local.mjs` | codigo | `sem equivalente` | [43L] preflightDesktopPublishLocal (L18-39) valida existência do manifesto retido e JSON de publicação antes de instalar dependências no runner. |
| `apps/desktop-publisher/src/preflight-desktop-publish.d.mts` | codigo | `sem equivalente` | [10L] Declaração TypeScript de preflightDesktopPublish (L9-10) para bloqueio antecipado no Actions. |
| `apps/desktop-publisher/src/preflight-desktop-publish.mjs` | codigo | `sem equivalente` | [47L] preflightDesktopPublish (L15-37) resolve tentativa do run e rejeita artefatos unsigned ou unnotarized via API do GitHub antes do checkout. |
| `apps/desktop-publisher/src/publish-desktop-rollout-ci.ts` | codigo | `sem equivalente` | [137L] prepareDesktopRolloutCi (L29-68) e publishDesktopRolloutCi (L76-118) executam check, aprovação por digest, rollout percentual e disparo de site no CI. |
| `apps/desktop-publisher/src/publish-website-ci.ts` | codigo | `sem equivalente` | [129L] websiteApproval (L33-35) e publishWebsiteCi (L43-119) realizam upload do instalador do site e recuperação durável do purge EdgeOne no CI. |
| `apps/desktop-publisher/src/resolve-desktop-publish-ci.ts` | codigo | `sem equivalente` | [86L] selectDesktopPackage (L26-66) e desktopPublishApi (L74-77) selecionam tentativa bem-sucedida e runner único via gh api sem baixar instaladores. |
| `apps/desktop-publisher/src/resolve-retained-desktop-publish-ci.ts` | codigo | `apps/p2-mac/scripts/release-secrets.sh` | [64L] resolveRetainedDesktopPublication (L16-40) e retainedDesktopPublishApi (L47-57) validam commit/tag no GitHub, reviewers obrigatórios e pacote retido. |
| `apps/desktop-publisher/tests/cos-loopback.ts` | teste | `sem equivalente` | [110L] Servidor loopback HTTP para capturar requisições assinadas do SDK COS |
| `apps/desktop-publisher/tests/cos-operation.spec.ts` | teste | `sem equivalente` | [105L] Testes Vitest de timeout global, cancelamento de retries e PUT COS |
| `apps/desktop-publisher/tests/desktop-auto-update-environment.spec.ts` | teste | `sem equivalente` | [140L] Testes Vitest de resolução de URLs, canais e release IDs de auto-update |
| `apps/desktop-publisher/tests/desktop-package-selection.spec.ts` | teste | `sem equivalente` | [159L] Testa selectDesktopPackage e resolveRetainedDesktopPublication com tentativas e retenção local. |
| `apps/desktop-publisher/tests/desktop-publication-failure.spec.ts` | teste | `sem equivalente` | [76L] Testa sanitização de erros COS e validação em CLIs. |
| `apps/desktop-publisher/tests/desktop-publish-config.spec.ts` | teste | `sem equivalente` | [65L] Testa leitura e validação de configurações e credenciais COS. |
| `apps/desktop-publisher/tests/desktop-publish-cos.spec.ts` | teste | `sem equivalente` | [84L] Testa upload COS via loopback, cabeçalhos e limites de feed. |
| `apps/desktop-publisher/tests/desktop-publish-record.spec.ts` | teste | `sem equivalente` | [82L] Testa lock de canal e diário JSONL de publicação desktop. |
| `apps/desktop-publisher/tests/desktop-publish-route.spec.ts` | teste | `sem equivalente` | [107L] Testa roteamento de máquina, arquitetura e qualificação de pacotes. |
| `apps/desktop-publisher/tests/desktop-publish.spec.ts` | teste | `sem equivalente` | [148L] Testa idempotência, conflitos e retomada de tag no publishDesktopRelease. |
| `apps/desktop-publisher/tests/desktop-purge-recovery.spec.ts` | teste | `sem equivalente` | [123L] Testa reconciliação e limites de retentativa do purge EdgeOne. |
| `apps/desktop-publisher/tests/desktop-release-store.spec.ts` | teste | `sem equivalente` | [84L] Testa retenção atômica, SHA-512 e proteção contra travessia em releases. |
| `apps/desktop-publisher/tests/desktop-website-installer.spec.ts` | teste | `sem equivalente` | [120L] Testa validação, cabeçalhos e reconciliação de instaladores do site. |
| `apps/desktop-publisher/tests/isolated-install.mjs` | teste | `sem equivalente` | [18L] Verifica execução isolada em produção sem dependências Electron ou Vite. |
| `apps/desktop-publisher/tests/preinstall.mjs` | teste | `sem equivalente` | [32L] Verifica entrypoints preflight .mjs sem links de dependências do workspace. |
| `apps/desktop-publisher/tests/publish-website-ci.spec.ts` | teste | `sem equivalente` | [132L] Testa recuperação de upload COS e purge EdgeOne em CI. |
| `apps/desktop-publisher/tests/workflow.spec.ts` | teste | `sem equivalente` | [56L] Valida workflows desktop-rollout.yml e desktop-publish.yml contra scripts do pacote. |
