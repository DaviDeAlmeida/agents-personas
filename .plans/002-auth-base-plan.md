# Plano: 002-auth-base

Spec: ./.specs/002-auth-base.md

## Resumo do conceito

Conforme o **Resumo do conceito** de `./.plans/orchestrate-002-010-plan.md` (aprovado pelo usuário), a spec vale como está:

- API: módulo `auth` com as camadas `domain`, `application`, `infrastructure` e `interface`; `DatabaseModule` em `shared/infrastructure/database` (Drizzle a partir de `DATABASE_URL`, trocado por PGlite com as migrations aplicadas nos testes); tabelas `users` e `sessions` com a migration; caso de uso `CreateSession` (revoga a sessão aberta e cria a nova na mesma transação); guard Bearer global com `@Public()` e `@CurrentUser()`; `GET /api/v1/auth/me` num controller próprio (DT01); `GET /api/v1` público.
- APP: `session-token`, `api-client` e `useCurrentUser`, sem UI.
- Docs: glossário (Conta, Sessão) e seção sobre a estratégia de testes (PGlite e `page.route`).

## Decisões arquiteturais

- **Token de injeção `DATABASE` com tipo `Database = PgDatabase<PgQueryResultHKT, typeof schema>`.** Motivo: o mesmo tipo cobre o driver `postgres-js` (produção) e o `pglite` (testes), e os repositórios não dependem do driver. Alternativa descartada: tipar com `PostgresJsDatabase`, que impediria trocar por PGlite sem cast.
- **`DatabaseModule` global.** Exporta `DATABASE` para qualquer módulo sem reimportar. O cliente `postgres` é encerrado em `onApplicationShutdown`.
- **Testes trocam o provider `DATABASE` com `overrideProvider`.** Um helper de teste (`test/support/test-database.ts`) cria um PGlite em memória e aplica as migrations de `apps/api/drizzle` com o migrator do Drizzle. Assim CA01 valida a migration real.
- **`@Public()` fica em `shared/interface/http/public.decorator.ts`.** Motivo: o `HelloController` (shared) e todos os módulos usam o decorator; `shared` não deve depender de `auth`. O guard e o `@CurrentUser()` ficam no `auth`.
- **Guard registrado como `APP_GUARD` no `AuthModule`.** Global, sem tocar no `app.module.ts` além do import.
- **Contrato de domínio `SessionRepository`** (porta) com implementação Drizzle. `CreateSession` e `AuthenticateSession` dependem da porta (token `SESSION_REPOSITORY`). `findByTokenHash` usa uma única consulta com join entre `sessions` e `users`.
- **Motivos de 401 nos logs.** O repositório devolve a sessão com a conta mesmo se revogada ou expirada; a regra de domínio `checkSession` (RN07) decide o motivo (`unknown_token`, `revoked`, `expired`) e o guard o registra. Alternativa descartada: filtrar no SQL, que perderia o motivo. Durante a implementação, o relógio injetável previsto foi descartado: os testes de expiração ajustam `expires_at` no banco, sem precisar controlar o tempo.
- **`createdAt` e `expiresAt` vêm do mesmo instante na aplicação**, para garantir `expires_at = created_at + 7 dias` exato (CA06).
- **Concorrência de `CreateSession`.** Transação com `UPDATE ... SET revoked_at = <agora> WHERE user_id = $1 AND revoked_at IS NULL` seguido do `INSERT`. O índice único parcial garante no banco que nunca existam duas abertas: a chamada concorrente que perder falha com violação única.
- **401 sempre `{ statusCode: 401, message: "Unauthorized" }`.** `new UnauthorizedException()` do NestJS já produz exatamente esse corpo.
- **APP:** `ApiError` com `status` e `body`; `apiFetch<T>(path, init)` lê `import.meta.env.VITE_API_URL`; respostas 204 devolvem `undefined`.

## Módulos e camadas afetados

- `apps/api/src/modules/auth/{domain,application,infrastructure,interface}` (novo).
- `apps/api/src/modules/shared/infrastructure/database/` (`schema.ts`, `database.module.ts`, `database.ts`).
- `apps/api/src/modules/shared/interface/` (`public.decorator.ts`, `hello.controller.ts`).
- `apps/api/src/app.module.ts` (imports `AuthModule` e `DatabaseModule`).
- `apps/api/drizzle/` (migration gerada).
- `apps/api/test/` (helpers e testes).
- `apps/app/src/lib/` (`session-token.ts`, `api-client.ts`) e `apps/app/src/hooks/use-current-user.ts`.
- `.docs/BUSINESS.md`, `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`.

## Bibliotecas a instalar

- `@electric-sql/pglite` 0.6.3 (devDependency da API): Postgres em memória para os testes de integração.

## Tarefas

- [x] 1. Schema `users` e `sessions`, migration gerada, `DatabaseModule` e helper de PGlite; teste CA01 (inspeção do schema no PGlite).
- [x] 2. `CreateSession` com repositório Drizzle e log `session.created`; testes CA06 e "duas chamadas deixam uma sessão aberta" (parte de CA02).
- [x] 3. Guard Bearer global, `@Public()`, `@CurrentUser()` e `MeController` (`GET /api/v1/auth/me`); testes CA03, CA04, CA02 (HTTP) e CA05; `api-v1.test.ts` passa a usar PGlite.
- [x] 4. APP: `session-token` e `api-client`; teste CA07.
- [x] 5. APP: `useCurrentUser`; teste do hook (habilitado só com token).
- [x] 6. Docs: glossário (Conta, Sessão) e estratégia de testes em `ARCHITECTURE.md` e `DEVELOPMENT.md`.
- [x] 7. QA completo (CA08) e atualização da spec.

## Critérios de aceite

- [x] CA01: schema com `users`, `sessions`, `email` único, FK com cascade e índice único parcial.
- [x] CA02: duas `CreateSession` deixam uma sessão aberta; primeiro token 401, segundo 200.
- [x] CA03: `GET /api/v1/auth/me` com token válido devolve só `id`, `firstName`, `lastName`, `email`.
- [x] CA04: sem header, `Basic`, token desconhecido, revogada e expirada dão 401 com o corpo padrão.
- [x] CA05: `GET /api/v1` dá 200 sem token e com token inválido.
- [x] CA06: `token_hash` é o SHA-256 do token; token puro não salvo; `expires_at = created_at + 7 dias`.
- [x] CA07: cliente HTTP envia Bearer quando há token, não envia quando não há e remove o token em 401.
- [x] CA08: comandos de `.docs/QA.md` passam sem infra.

## Estratégia de testes

- **Integração (Vitest + Supertest + PGlite):** `AppModule` com o provider `DATABASE` trocado por PGlite com as migrations aplicadas. Cobre CA01 a CA06.
- **Unitários (Vitest + jsdom):** `api-client` e `session-token` com `fetch` simulado (CA07); `useCurrentUser` com `QueryClientProvider`.
- **E2E (Playwright):** sem UI nova, nenhum E2E novo; a suíte existente deve continuar passando. A estratégia `page.route` fica documentada para as specs seguintes.

## Riscos

- PGlite com migrations geradas pelo drizzle-kit: diferenças de dialeto improváveis (Postgres 17 em WASM).
- Conflitos com a 003 em `app.module.ts`, `package.json`, lockfile e `.docs/`: resolvidos na integração (DT04).
- Tempo de inicialização do PGlite por arquivo de teste (~1 s): aceitável.
