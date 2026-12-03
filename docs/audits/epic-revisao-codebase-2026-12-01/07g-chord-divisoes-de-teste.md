# Chord: divisões de arquivos de teste feitas pelo orquestrador

Arquivos de teste acima de 800 linhas divididos por mecanismo enquanto as lanes de chord estavam paradas pela cota
(2026-12-02 à noite). Cada lane da fase 2 (partição em `07e-chord-fase2-particao.md`) parte daqui: a divisão já está
feita, a revisão linha a linha dos testes continua sendo dela. As divisões de CH08 (`test/host/host.test.ts`) e CH10
(`object.test.ts`, `attempt.test.ts`) estão nos relatórios `07f-chord-ch08.md` e `07f-chord-ch10.md`.

## Ferramentas

No diretório de estado do épico (`bin/`), fora do repositório:

- `test-outline.sh FILE`: fim do bloco de imports e cada instrução de coluna 0 (para escolher os cortes).
- `unwrap-describe.py FILE LINE`: um `describe` de coluna 0 que só contém `describe`s internos vira um `describe` de
  coluna 0 por interno, todos com o título original; os nomes completos dos testes não mudam. Recusa se no nível 1
  houver gancho ou declaração, e confere que as linhas não vazias são exatamente as do original.
- `split-test-file.py CONFIG.json`: corta nas fronteiras de coluna 0 (`describe`, e chamadas de grupo configuradas como
  `forEachCodec`); faixas não contíguas podem ir para o mesmo arquivo, na ordem de origem; declarações usadas por mais
  de um arquivo e as fixtures antes do primeiro `describe` vão para um módulo de apoio com `export`; cada arquivo
  recebe só os imports que usa, com os specifiers relativos rebaseados. Recusa instrução de coluna 0 que não seja
  declaração ou grupo (`beforeEach`, `vi.mock`) e `let` compartilhado (não pode ser reatribuído por import).
- `split-test-finish.sh`: grava, formata, tira imports que só comentários citavam, e prova a divisão: multiconjunto
  das linhas de código de HEAD contra as partes, e os nomes de teste.

Nada roda (regra do dono); as suites rodam na verificação final.

## Divisões

### CH18 `test/remote/consumer/remote-object.test.ts` (2108 linhas) -> `remote-object/`

O último grupo (`references sharing one wire hold`, 1113 linhas) foi desembrulhado em 11 `describe`s com o mesmo
título antes do corte.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `remote-object-test-support.ts` | 123 | `Counter`, `Shifting`/`shifting`, `Panel`, `WIDE`, `NARROW`, `bindPanel`, `setX`, `opened`, `taken` |
| `holds.test.ts` | 400 | hold pelo link pai, membros aposentados, snapshot, falhas transitórias, GC, `self.get` |
| `drops.test.ts` | 430 | re-holds depois de queda, get na queda, dependente ativando, GC na queda |
| `spans.test.ts` | 73 | spans do consumidor |
| `shared-hold-state.test.ts` | 599 | compartilhamento, mudanças de estado, `too_large`, membros vistos, diferenças aceitas |
| `shared-hold-events.test.ts` | 607 | eventos, cancelamento, admissão, custo, telemetria, GC |

Prova: 73 `it(` antes e depois, mesmos nomes; linhas de código: 0 faltando, 20 a mais (os 10 títulos e 10 fechamentos
dos `describe`s desembrulhados).

### CH09 `test/host/members/adapted.test.ts` (1644 linhas) -> `adapted/`

O comentário de abertura do original (o que são membros adaptados) passa a abrir o módulo de apoio.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `adapted-test-support.ts` | 91 | `NotesV1`, `NotesV2`, `Items`, `Notes`, `serveV2` |
| `older-consumers.test.ts` | 228 | consumidor antigo: leituras, vida, mapeamento por instância e por membro |
| `reload-topology.test.ts` | 370 | reload: topologia do provedor, quadro coerente, remoção, membros com chave |
| `reload-versions.test.ts` | 364 | reload: chaves e fontes de versão antiga, recusa, rollback, leituras com tipo removido ou estacionado |
| `reload-last-values.test.ts` | 484 | reload: últimos valores de uma referência em remoção, recusa, release e reinício estacionado |
| `events.test.ts` | 141 | eventos de um consumidor antigo |

Prova: 44 `it(` antes e depois, mesmos nomes; linhas de código: 0 faltando, 1 a mais (o separador `//` depois do
comentário de abertura).
