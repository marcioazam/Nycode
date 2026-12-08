# CH11: revisão de `host/reference/**`, `host/admission/**` e `host/call-context/**` (packages/chord)

Lane CH11 da fase 2 do épico. Prefixo dos achados: `U07-CH11`. Regra do dono (OWNER RULE): a lane só leu, escreveu
código e testes; nada foi rodado (nem testes, nem tsc, nem estrutura). Só `biome check --write` nos arquivos próprios.
Os "vermelhos" abaixo são esperados por leitura do código, o orquestrador os observa na verificação final.

## Inventário

| Arquivo | Linhas | Lido | Achados |
|---------|-------:|------|---------|
| src/host/reference/reference.ts | 1231 (agora 768) | sim, por inteiro | 005 (split) |
| src/host/reference/reference/{shapes,target,binding-state,waits,instance-followers,member-handles}.ts | novos (41, 138, 45, 63, 30, 209) | gerados do original e relidos | |
| src/host/reference/ref-state.ts | 110 | sim | |
| src/host/reference/reference-events.ts | 159 | sim | |
| src/host/reference/parked.ts | 98 | sim | |
| src/host/reference/reference-keys.ts | 195 | sim | |
| src/host/reference/reference-source.ts | 348 | sim | 004 |
| src/host/admission/admission.ts | 384 | sim | 001, 003 |
| src/host/admission/route-admission.ts | 276 | sim | 001 (mesma causa), 002 |
| src/host/admission/revocation.ts | 35 | sim | |
| src/host/call-context/ctx.ts | 265 | sim | |
| src/host/call-context/root.ts | 95 | sim | |
| test/host/reference/reference.test.ts | 734 | sim | |
| test/host/reference/reference-source.test.ts, reference-events.test.ts, parked.test.ts, ref-state.test.ts | 710, 232, 206, 193 | sim, por inteiro (fechamento R7) | |
| test/host/reference/keys/{reference-keys,reference-keyed}.test.ts | 738, 285 | sim, por inteiro (fechamento R7) | 006 |
| test/host/reference/reference-grants.test.ts | 639 | sim, por inteiro (fechamento R7; arquivo novo da divisão do orquestrador) | |
| test/host/admission/admission/{decisions,declarations-and-links,lifecycle,queries-and-commits,reload}.test.ts, `admission-test-support.ts` | 583, 317, 413, 549, 302, 404 | sim, por inteiro (fechamento R7) | |
| test/host/admission/admission/decision-values.test.ts | novo (~34) | sim | 001 |
| test/host/reference/reference/{waits,instance-followers}.test.ts | novos (~65, ~50) | sim | testes dos módulos extraídos |
| test/host/admission/{route-admission,route-admission-fence,revocation}.test.ts, `route-admission-fixtures.ts` | 656, 369, 582, 108 | sim, por inteiro (fechamento R7) | |
| test/host/call-context/{ctx,root}.test.ts | 342, 250 | sim | |

## Diário

- Leitura de todo o código de produção da célula e de `reference.test.ts`, `ctx.test.ts`, `root.test.ts`; títulos dos demais.
- `reference.ts` (1231) dividido em `reference/{shapes,target,binding-state,waits,instance-followers,member-handles}.ts`;
  `place` virou o método `ReferenceSource.place`; `EventsAt` agora é exportado por `reference-events.ts`.
  O caminho antigo reexporta o que tem importador fora da célula (ver "Ripples").
- Achado 001 corrigido (`Decision.#read`) com teste novo.
- Testes novos para os módulos extraídos `StateWaits` e `InstanceFollowers` (antes só cobertos por testes de integração).
- Relatório fechado; nada rodado.
- `2026-12-05` (fechamento R7): leitura integral de todos os testes da célula antes lidos só por título ou em parte:
  reference-source, reference-events, parked, ref-state, keys/reference-keys, keys/reference-keyed, reference-grants,
  os cinco admission/*.test.ts e o support, route-admission, route-admission-fence, route-admission-fixtures e
  revocation. Um achado novo (006, determinismo de teste), corrigido; vitest focado de reference-keys verde (14/14).

## Achados

| id | severidade | arquivo:linha | evidência | correção | status |
|----|-----------|---------------|-----------|----------|--------|
| U07-CH11-001 | low | src/host/admission/admission.ts `#read` | `allow(value)` de plugin com valor sem JSON canônico (BigInt, ciclo): `canonicalJson` lança de dentro de `settle`/`now`. Em `RouteAdmission.#settle` (`void this.#settle`) a rejeição fica sem tratador (unhandled rejection); em `#moved` o `now` lança dentro do flush do batch. O contrato diz que um valor que não é decisão "quebra" (`broken`) | o `canonicalJson` roda num `try`; a falha vira `{ kind: "broken" }` | corrigido |
| U07-CH11-002 | info | src/host/admission/route-admission.ts `#joined`, `#moved` | suspeita: o estado `WAITING` posto depois de um `declare` que lançou deixaria um `moved` tardio sobrescrever o veredito `broken` do declare. Falsificado: o `until` das dependências e o `attachDerives` só ligam depois dos pontos onde `declare` lança, e uma ligação já feita avisa `dependent?.dependencyMoved()`, que é `undefined` numa rota | nenhuma | falsificado |
| U07-CH11-003 | info | src/host/admission/admission.ts `declare` | `.catch(() => {})` de `until` sem o porquê | comentário: a espera só rejeita no fim da referência ou no `release`, e o dono sabe disso por `moved` | corrigido (doc) |
| U07-CH11-004 | info | src/host/reference/reference-source.ts `openWatch`, `#keep` | `!` e cast sem o porquê (ADR-0037: em chord, índice/campo garantido leva `!` com o porquê) | comentários curtos | corrigido (doc) |
| U07-CH11-005 | medium (estrutura) | src/host/reference/reference.ts | 1231 linhas, dois conceitos (tipos do alvo/forma e a classe `Binding`) | divisão (ver Estrutura) | corrigido |
| U07-CH11-006 | low | test/host/reference/keys/reference-keys.test.ts:327,447 | duas asserções de teardown assíncrono (release de pins) após `setTimeout` fixo de 10 ms em relógio real: exatamente a corrida com máquina carregada que `test/waiting/wait-for.ts` existe para evitar (ERNDL-1412); sob carga o pin ainda não liberado falha o teste sem defeito no código | as duas esperas viraram `waitFor` sobre a mesma asserção (helper já importado no arquivo) | corrigido |

## TDD

| id | teste | vermelho esperado sem a correção | verde |
|----|-------|----------------------------------|-------|
| U07-CH11-001 | `test/host/admission/admission/decision-values.test.ts` ("an allow whose value has no canonical JSON breaks the decision...") | `decision.settle(...)` rejeita com `TypeError: Do not know how to serialize a BigInt` em vez de resolver `{ kind: "broken", error: { message: ~"BigInt" } }` | a verificar |

## Estrutura

Antes: `src/host/reference/reference.ts` 1231 linhas. `test/host/admission/admission.test.ts` já estava dividido pelo
orquestrador (07g); nenhum arquivo de teste da célula passa de 800 (maior: `route-admission.test.ts`, 783).

Depois (contagem por `wc -l`, sem rodar `structure.py`): `reference.ts` 768; novos 41, 138, 45, 63, 30, 209.
`src/host/reference/` fica com 6 arquivos de código mais o subdiretório `reference/` (6 arquivos).
`test/host/admission/admission/` fica com 7 arquivos (6 + `decision-values.test.ts`).

| Arquivo | Conteúdo |
|---------|----------|
| `reference/reference/shapes.ts` | `Reference`, `Held`, `RefIn` e o que toda referência tem |
| `reference/reference/target.ts` | `Target`, `Attachable`, `Followed`, `RetryWalk`/`retryWalk`, `CheckedParams` |
| `reference/reference/binding-state.ts` | `BindingState` |
| `reference/reference/waits.ts` | `StateWaits`: as esperas por um estado (antes `#until`/`Waiter`/`Decision`) |
| `reference/reference/instance-followers.ts` | `InstanceFollowers`: leitores das consultas nomeadas (antes campos de `Binding`) |
| `reference/reference/member-handles.ts` | `ReferenceMember`, `ReferenceKeyed`, `KeyedMemberAt`, `resolveKeyed`, `resolveWatchable` |

## Mapa de renomeações

Nenhum arquivo movido pela ferramenta; só a divisão de `reference.ts` (arquivo próprio mantém o caminho).

## Tipagem estrita

Não medida (OWNER RULE). Leitura: nenhum `x?: T` novo; os `!` e casts do código dividido já tinham justificativa ou
ganharam (achado 004); `override` presente onde há método de base concreta (`ReferenceSource`, `ReferenceState`).

## Testes

Não rodados pela lane original (OWNER RULE); no fechamento R7 rodou-se o focado `test/host/reference/keys/reference-keys.test.ts`: 14 passed / 0 failed. Nenhum teste existente foi dividido, editado ou removido (a única edição é o import de
`resolveWatchable` em `reference-source.test.ts`). Testes novos: 1 (`decision-values`), 5 (`waits`), 4
(`instance-followers`). Nenhum teste da célula carrega `dist/`. Cobertura dos arquivos novos: não medida; os módulos
extraídos são exercidos pelos testes de integração de `reference.test.ts` e pelos dois arquivos novos.

### Candidato falsificado no fechamento R7

- `queries-and-commits.test.ts:121` (`Promise.race` contra `setTimeout` de 200 ms): parece a mesma corrida do achado
  006, mas é uma guarda contra travamento, não uma asserção temporizada: com a leitura ainda falhando, o reload só
  resolve se não esperar a leitura; sem a corrida um reload que esperasse trancaria o caso até o timeout do vitest sem
  mensagem útil. A margem de 200 ms é folgada para trabalho em memória. Sem correção.

## Achados herdados

| id | marca no plano | veredito | evidência |
|----|----------------|----------|-----------|
| S04R2-1 | FIXED f3e3432f9 | corrigido de fato | `route-admission.ts#key` usa `joinKey([address.key, principalKeyOf(...)])` |
| S04F-DIFFBASE | ADIADO | ainda presente, adiado de novo | `ReferenceSource.bind` toma `#shown()` (valor corrente do membro) como base; os assinantes ficam presos direto ao membro e a fonte não vê o último quadro entregue. Corrigir exige guardar o valor entregue por assinante: mudança de desenho no caminho quente, sem como validar sem rodar a suíte |
| S04F-GIVENQUERY-BATCH | ADIADO | ainda presente, adiado de novo | `Binding.retarget` chama `InstanceFollowers.told` (antes `#toldOfInstance`) dentro do batch; adiar para o flush muda o momento de entrega que `GivenQuery`/`Reader` observam, só verificável rodando a suíte |

## Ripples fora do escopo

`reference.ts` reexporta (comentário `epic-integration`) o que importadores fora da célula usam. Quando importarem dos
arquivos novos, os reexports saem. Importadores (arquivo | import atual | novo import):

| arquivo | de `reference/reference.ts` | passa a importar de |
|---------|-----------------------------|---------------------|
| src/host/routines/routines.ts | `resolveWatchable` | `reference/reference/member-handles.ts` |
| src/host/queries/read-declarations.ts | `resolveWatchable` | `reference/reference/member-handles.ts` |
| src/host/members/members.ts | `resolveKeyed, resolveWatchable` | `reference/reference/member-handles.ts` |
| src/host/hosting/shared-remotes.ts | `CheckedParams` | `reference/reference/target.ts` |
| src/host/hosting/placement.ts | `CheckedParams, Target` | `reference/reference/target.ts` |
| src/host/host.ts | `CheckedParams, Held, Reference, Target` | `target.ts` (CheckedParams, Target), `shapes.ts` (Held, Reference) |
| src/host/host-types.ts, src/host/index.ts | `Held, Reference, RefIn` | `reference/reference/shapes.ts` |
| src/host/internal.ts | `Attachable, CheckedParams, Followed, RetryWalk, retryWalk, Target` | `reference/reference/target.ts` |
| src/host/object/{attempt/self,attempt/parking,attempt/declarations,object/serving,object/view,object/holder,object.ts} | `Reference, RetryWalk, retryWalk, Target, CheckedParams, Followed` | `shapes.ts` / `target.ts` |
| test/state/sources/watchable.test.ts, test/host/queries/list.test.ts, test/remote/consumer/**/*.test.ts | `resolveWatchable` | `member-handles.ts` |

Docs a corrigir (CH01): `packages/chord/docs/slices.md:257`: `host/reference/reference.ts` `#toldOfInstance` ->
`host/reference/reference/instance-followers.ts` `InstanceFollowers.told` (chamado por `Binding.retarget`).

## Candidatos a teste de propriedade

Nenhum (nenhum parser, sanitizador ou serializador próprio; `canonicalJson` é de `data/`).

## O que não foi feito e por quê

- Nada foi rodado (OWNER RULE).
- S04F-DIFFBASE e S04F-GIVENQUERY-BATCH seguem adiados (ver "Achados herdados").
- Testes de `reference-*`, `parked`, `ref-state`, `route-admission` e `revocation`: lidos por inteiro no fechamento R7 (um achado, 006).

## Integração pelo orquestrador (2026-12-03)

14 importadores de fora da célula repontados por `repoint-barrel-imports.py --exclude` (os de `host/object/**`,
que a CH10 reescreve agora, ficam no re-export de `reference.ts` até ela terminar). `StateWaits` e
`InstanceFollowers` ficam em campos `#` de `Binding`; nenhum cast nem `!` novo (contagem por script). Superfícies de
`src/index.ts`, `src/host/index.ts` e `src/host/internal.ts` iguais às de HEAD. `docs/slices.md:257` aponta
`InstanceFollowers.told`. Linha de CHANGELOG aplicada.
