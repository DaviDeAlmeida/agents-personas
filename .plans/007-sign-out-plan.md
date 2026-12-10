# Plano: 007-sign-out

Spec: ./.specs/007-sign-out.md

## Resumo do conceito

Conforme o **Resumo do conceito** do plano de orquestração (`./.plans/orchestrate-002-010-plan.md`), a spec vale como está. A pessoa em `/app` ativa "Sign out" no header; o APP chama `POST /api/v1/auth/sign-out` (privado, sem body), a API preenche `revoked_at` só da sessão do token enviado e responde 204. Qualquer que seja a resposta (204, 401, 5xx ou falha de rede), o APP remove o `sessionToken`, limpa o cache do TanStack Query e navega para `/auth/sign-in` com `replace`. Durante a chamada o botão fica desabilitado ("Signing out…", `aria-busy`) e um duplo clique gera uma única chamada.

## Decisões arquiteturais

- **Id da sessão atual exposto pelo guard.** `checkSession` e `AuthenticateSession` passam a devolver também o `sessionId`; o `BearerAuthGuard` anexa `sessionId` à requisição, e um decorator novo `@CurrentSession()` (`current-session.decorator.ts`) entrega `{ sessionId, account }`. Motivo: RN01 exige revogar só a sessão do token enviado, sem consultar o token de novo. Alternativa descartada: reler o header `Authorization` no controller e buscar a sessão pelo hash (duplica o trabalho do guard).
- **`SessionRepository.revoke(sessionId, revokedAt)`** com `UPDATE ... WHERE id = ? AND revoked_at IS NULL`. Condicional para não sobrescrever o `revoked_at` de uma sessão já revogada por outra requisição concorrente.
- **Caso de uso `SignOut`** em `application/sign-out.use-case.ts`, com o log `auth.sign_out` (`userId`, `sessionId`) e o contador `auth_sign_out_total` (OpenTelemetry, como em `SignIn`).
- **Controller `SignOutController`** (DT01) em `interface/http/sign-out.controller.ts`, privado (sem `@Public()`), `@HttpCode(204)`.
- **APP: `useSignOut()`** (`hooks/use-sign-out.ts`) usa `useMutation` com `onSettled` no próprio hook: `clearSessionToken()`, `queryClient.clear()` (limpa todo o cache, como pede a spec) e `navigate({ to: "/auth/sign-in", replace: true })`. Erros que não são 401 são registrados com `console.error` (FA02). RN04: o botão fica desabilitado com `isPending`, e um `useRef` impede uma segunda chamada no mesmo ciclo de render (duplo clique antes do re-render).
- **Botão no `AppLayout`**: `Button` de `@repo/ui` com `variant="secondary"`, à direita do nome no header que já usa `justify-between`.

## Módulos e camadas afetados

- API `src/modules/auth/`:
  - `domain/session.ts`, `domain/session.repository.ts`
  - `application/authenticate-session.use-case.ts`, `application/sign-out.use-case.ts` (novo)
  - `infrastructure/drizzle-session.repository.ts`
  - `interface/http/bearer-auth.guard.ts`, `interface/http/current-session.decorator.ts` (novo), `interface/http/sign-out.controller.ts` (novo)
  - `auth.module.ts` (só acrescenta controller e provider)
  - `test/auth/sign-out.test.ts` (novo)
- APP: `src/hooks/use-sign-out.ts` (novo), `src/components/app-layout.tsx`, `src/components/app-layout.test.tsx` (novo), `e2e/sign-out.spec.ts` (novo).
- Docs: `.docs/DEVELOPMENT.md` (uma linha sobre `@CurrentSession()` e `useSignOut`).

## Bibliotecas a instalar

Nenhuma.

## Tarefas

- [x] 1. API: guard expõe o id da sessão atual (`checkSession`/`AuthenticateSession` devolvem `sessionId`; `@CurrentSession()`). Coberto pelos testes da tarefa 2 e pelos testes existentes de `me`.
- [x] 2. API: `SessionRepository.revoke`, caso de uso `SignOut`, `SignOutController` e registro no módulo. Testes de integração CA01, CA02 e CA03 (`test/auth/sign-out.test.ts`).
- [x] 3. APP: `useSignOut` e botão "Sign out" no header de `/app`. Testes com Testing Library: CA04 (204), CA05 (401, 500, rede), CA07 (duplo clique), estado de carregamento.
- [x] 4. APP E2E (Playwright): CA04 (sair e ir a `/auth/sign-in`), CA06 (voltar após sair), CA08 (botão visível, operável por teclado, sem rolagem horizontal em 360/768/1280 px).
- [x] 5. Docs: registrar `@CurrentSession()` e `useSignOut` em `.docs/DEVELOPMENT.md`; atualizar a spec.

## Critérios de aceite

- [x] CA01: 204, `revoked_at` preenchido e o mesmo token recebe 401 em `/auth/me`.
- [x] CA02: sem token ou com token revogado, 401.
- [x] CA03: a sessão de outra conta continua válida.
- [x] CA04: com 204, token removido, cache limpo e navegação para `/auth/sign-in`.
- [x] CA05: com 401, 500 ou falha de rede, saída local igual.
- [x] CA06: "voltar" após sair leva a `/auth/sign-in`.
- [x] CA07: duplo clique gera uma única chamada.
- [x] CA08: botão visível, operável por teclado, sem rolagem horizontal; QA passa.

## Estratégia de testes

- Integração da API: Vitest + Supertest + PGlite com `createTestApp()`; sessões criadas com `CreateSession`.
- APP: Vitest + Testing Library com `renderApp("/app")`, `fetch` simulado por URL.
- E2E: Playwright com `mockSignedIn(page)` e `page.route` para `POST /api/v1/auth/sign-out`.

## Riscos

- `auth.module.ts` e `bearer-auth.guard.ts` podem conflitar com 008 e 010 na integração (só linhas acrescentadas; o guard deve ser tocado só por esta spec).
- `queryClient.clear()` também remove a própria mutation do cache; por isso os efeitos ficam nos callbacks do `useMutation` (definidos no hook), e não nos do `mutate`.
