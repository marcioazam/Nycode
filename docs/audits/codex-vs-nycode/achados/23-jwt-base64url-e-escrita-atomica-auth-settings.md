# Achado 23 — Decodificação JWT Base64URL/UTF-8 e Escrita Atômica com Lock Realpath em `auth.json` e `settings.json`

- **Classificação**: **Classe A** (`0` tokens extras, correção pura de bugs de decodificação e persistência local sem alterar comportamento do modelo, prompts, tool schemas ou loop).
- **Prioridade no backlog**: #6 (Classe A).

## 1. Como o Codex faz

Na extração de claims JWT (`codex-rs/login/src/token_data.rs:144-156`), o Codex decodifica explicitamente o payload com o alfabeto Base64URL sem padding (`URL_SAFE_NO_PAD`) e converte os bytes UTF-8 via `serde_json::from_slice`:

```rust
// codex-rs/login/src/token_data.rs:144-155
pub(crate) fn decode_jwt_payload<T: DeserializeOwned>(jwt: &str) -> Result<T, IdTokenInfoError> {
    let mut parts = jwt.split('.');
    let (_header_b64, payload_b64, _sig_b64) = match (parts.next(), parts.next(), parts.next()) {
        (Some(h), Some(p), Some(s)) if !h.is_empty() && !p.is_empty() && !s.is_empty() => (h, p, s),
        _ => return Err(IdTokenInfoError::InvalidFormat),
    };

    let payload_bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(payload_b64)?;
    let claims = serde_json::from_slice(&payload_bytes)?;
    Ok(claims)
}
```

Na persistência de `auth.json` (`codex-rs/login/src/auth/storage.rs:274-295`) e `config.toml` (`codex-rs/core/src/config/edit.rs:533-1012`), o Codex resolve symlinks antes de escolher o diretório de staging, grava um arquivo temporário `0o600`, executa `sync_all()` (`fsync`) e substitui o destino via `std::fs::rename`:

```rust
// codex-rs/login/src/auth/storage.rs:274-294
    fn save(&self, auth_dot_json: &AuthDotJson) -> std::io::Result<()> {
        let auth_file = storage_file::resolve_auth_file(get_auth_file(&self.codex_home))?;
        ...
        let mut replacement = storage_file::replacement(&auth_file)?;
        replacement.write_all(json_data.as_bytes())?;
        replacement.as_file().sync_all()?;
        let (_file, path) = replacement.keep().map_err(|error| error.error)?;
        let mut path = tempfile::TempPath::try_from_path(path)?;
        std::fs::rename(&path, auth_file)?;
        path.disable_cleanup(/*disable_cleanup*/ true);
        Ok(())
    }
```

## 2. Como o `nycode` faz

- **JWT com `atob()`**: tanto `extractAccountId` (`packages/ai/src/api/openai-codex-responses.ts:1674-1685`) quanto `decodeJwt` (`packages/ai/src/auth/oauth/openai-codex.ts:99-109`) decodificam `parts[1]` diretamente com `atob()`:

```ts
// packages/ai/src/api/openai-codex-responses.ts:1674-1685
function extractAccountId(token: string): string {
    try {
        const parts = token.split(".");
        if (parts.length !== 3) throw new Error("Invalid token");
        const payload = JSON.parse(atob(parts[1]));
        const accountId = payload?.[JWT_CLAIM_PATH]?.chatgpt_account_id;
        if (!accountId) throw new Error("No account ID in token");
        return accountId;
    } catch {
        throw new Error("Failed to extract accountId from token");
    }
}
```

- **Escrita truncada in-place (`O_TRUNC`) e lock sem `realpath`**: `FileAuthStorageBackend` (`packages/coding-agent/src/core/auth-storage.ts:108,189`) e `FileSettingsStorage` (`packages/coding-agent/src/core/settings-manager.ts:212,253`) chamam `writeFileSync(path, next, ...)` diretamente no alvo, e `settings-manager.ts:212` trava com `{ realpath: false }`:

```ts
// packages/coding-agent/src/core/settings-manager.ts:212,253
return lockfile.lockSync(path, { realpath: false });
...
writeFileSync(path, next, "utf-8");
```

## 3. Diferença Concreta

1. Payloads JWT válidos codificados em Base64URL contêm `-` e `_` e omitem `=`. `atob()` aceita apenas Base64 padrão (`+`/`/`), lançando `InvalidCharacterError` e derrubando requisições/logins OpenAI Codex sempre que o token possui `-` ou `_`, além de decodificar caracteres UTF-8 multi-byte como Latin-1.
2. `writeFileSync` abre o arquivo de destino com `O_TRUNC`: qualquer queda de energia, `SIGKILL` ou `ENOSPC` no meio da escrita zera `auth.json` (destruindo `refresh_token`s de uso único de todos os provedores) ou `settings.json`, enquanto `realpath: false` dessincroniza locks em instalações com `settings.json` symlinkado.

## 4. Benefício e Custo

- **Benefício**: elimina falhas intermitentes reais de OAuth/JWT Base64URL e protege `auth.json` e `settings.json` contra truncamento/corrupção em crashes.
- **Custo em tokens**: `0` tokens.
- **Custo em latência**: `< 1 ms` por escrita rara em configuração/credenciais.
- **Custo de manutenção**: muito baixo (~40 linhas em helpers compartilhados).

## 5. Riscos e Licença

- **Riscos**: `renameSync` no Windows sobre destino aberto exige preservar fallback/atributos existentes; no POSIX, resolver `realpathSync` antes do `renameSync` garante não substituir o próprio symlink pelo arquivo novo.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); uso de `Buffer.from(payload, "base64url").toString("utf8")` e `write-temp + fsyncSync + renameSync` em stdlib Node.

## 6. Proposta Técnica e Critérios

- **Arquivos a tocar no `nycode`**:
  - `packages/ai/src/api/openai-codex-responses.ts` e `packages/ai/src/auth/oauth/openai-codex.ts`: substituir `atob(parts[1])` por helper compartilhado Base64URL + UTF-8 (`Buffer.from(..., "base64url").toString("utf8")` com fallback Web/Browser usando normalização `-`->`+`, `_`->`/` + `TextDecoder`).
  - `packages/coding-agent/src/core/auth-storage.ts` e `packages/coding-agent/src/core/settings-manager.ts`: helper atômico `writeFileAtomic(targetPath, data, { mode })` resolvendo symlink destino com `realpathSync`, criando arquivo temporário no mesmo diretório, chamando `fsyncSync` e `renameSync`; ativar resolução real de caminho no `lockfile.lockSync` de `settings-manager.ts`.
- **Testes unitários**:
  - Decodificação JWT contendo `-`, `_`, ausência de padding `=` e claims UTF-8 multi-byte.
  - Escrita atômica preservando conteúdo anterior se falhar antes do `renameSync` e preservando alvo real através de symlink (`0o600` em `auth.json`).
- **Plano de eval**: não aplicável (Classe A).
- **Critério de aceite**: `npm run check` limpo + testes de JWT Base64URL e persistência atômica passando.
- **Rollback**: reverter helpers nas 4 rotas tocadas.
