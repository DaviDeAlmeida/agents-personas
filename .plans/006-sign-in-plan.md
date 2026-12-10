# Plano: 006-sign-in

Spec: ./.specs/006-sign-in.md

## Resumo do conceito

Conforme o **Resumo do conceito** de `./.plans/orchestrate-002-010-plan.md`, a spec vale como está: `POST /api/v1/auth/sign-in` (`@Public()`), e-mail `new-session`, página `/auth/sign-in`, proteção de `/app/*` e redirecionamento de quem tem sessão em `/auth/sign-in` e `/auth/sign-up`. Sem entrevista da `feature-concept` (decisão da orquestração).

## Decisões arquiteturais

- **D01. `PasswordHasher.verify(password, hash | null)`.** Com `hash` nulo (e-mail sem conta), a implementação bcrypt compara a senha com um hash fixo de custo 12 e devolve `false` (RN03). Motivo: o detalhe do bcrypt e o hash fixo ficam na infraestrutura; o caso de uso não sabe de bcrypt. Alternativa descartada: constante do hash fixo no caso de uso.
- **D02. `UserRepository.findCredentialsByEmail`.** Devolve `{ account, passwordHash }`. O tipo `Account` continua sem o hash; só o sign-in lê o hash.
- **D03. `SessionRepository.replaceOpenSession` devolve também `revokedSessionIds`.** O `CreateSession` registra `session.revoked` com o `sessionId` anterior (requisito de observabilidade da spec). Afeta confirm-account também, o que é correto: ali a sessão anterior também é substituída.
- **D04. Dispositivo do e-mail.** `describeDevice(userAgent)` (em `auth/application/emails/new-session.email.ts`, junto com `formatSignInTime`) reconhece navegador (Edge, Opera, Firefox, Chrome, Safari) e sistema (Windows, macOS, iOS, Android, ChromeOS, Linux) sem biblioteca; sem nenhum dos dois, "Unknown device". O `User-Agent` só vai para o e-mail.
- **D05. Contexto do router com o `QueryClient`.** `createRootRouteWithContext<RouterContext>()` e `createAppRouter({ history, queryClient })`. O `App` recebe `router` e `queryClient` e monta o `QueryClientProvider`. Motivo: os guards de rota leem e preenchem o cache `["auth","me"]` com `ensureQueryData`.
- **D06. Guards de rota reutilizáveis em `src/lib/route-guards.ts`.**
  - `requireSession` (`beforeLoad` de `src/routes/app/route.tsx`): sem token, redireciona para `/auth/sign-in` com `replace` sem chamar a API (FA04); com o cache `["auth","me"]` preenchido, passa sem chamar a API; senão chama `/auth/me` e, em 401, redireciona (FA05). Outros erros vão para o `errorComponent` de `/app`.
  - `redirectIfSignedIn` (`beforeLoad` de `/auth/sign-in` e `/auth/sign-up`): com sessão válida (cache ou `/auth/me` 200), redireciona para `/app` com `replace` (RN08). Sem token ou com erro, mostra a página. As specs 008 e 010 usam `beforeLoad: redirectIfSignedIn` nas próprias rotas. Não fica no layout de `/auth/*` porque `/auth/confirm-account` não redireciona.
- **D07. 401 dentro de `/app/*` (FA06).** O `api-client` avisa ouvintes registrados com `onUnauthorized(listener)` depois de remover o token. O `AppLayout` registra um ouvinte (`useLeaveOnUnauthorized`, `src/hooks/use-leave-on-unauthorized.ts`) que limpa o cache `["auth","me"]` e navega para `/auth/sign-in` com `replace`. Só vale enquanto o layout de `/app` está montado.
- **D08. Indicador de verificação.** `pendingComponent` em `/app` (`SessionCheckPending`, `src/components/session-check.tsx`) com `role="status"` e "Loading…", com `pendingMs: 0`, para não mostrar tela vazia durante `/auth/me`. Com o cache preenchido o guard é síncrono e o indicador não aparece.
- **D09. Senha do sign-in.** `currentPasswordField()` nos dois apps: presença ("Password is required.") e até 72 bytes ("Password must be 72 bytes or fewer."), sem a política de força e sem trim.
- **D10. Aviso de conta não confirmada** num componente próprio (`components/email-not-confirmed-alert.tsx`), para a 010 acrescentar o link "Resend confirmation email" sem mexer no formulário.
- **D11. Helper de testes do APP** `src/test/render-app.tsx` (`renderApp(path)`) e helper de E2E `e2e/support/session.ts` (`mockSignedIn`), porque as páginas agora dependem do `QueryClient` no router e as rotas `/app/*` exigem sessão.

## Módulos e camadas afetados

- API `src/modules/auth`: `domain` (password-hasher, user.repository, session.repository), `application` (sign-in.use-case, create-session.use-case, emails/new-session.email), `infrastructure` (bcrypt-password-hasher, drizzle-user.repository, drizzle-session.repository), `interface/http` (sign-in.controller, auth-request-fields), `auth.module.ts`.
- APP: `src/lib` (route-guards, api-client, auth-fields), `src/hooks` (use-sign-in, use-current-user, use-leave-on-unauthorized), `src/components` (sign-in-page, email-not-confirmed-alert, sign-up-page, app-layout, session-check, text-link), `src/routes` (`__root`, `app/route`, `auth/sign-in`, `auth/sign-up`), `src/router.ts`, `src/app.tsx`, `src/main.tsx`; testes e E2E.
- Docs: `.docs/DEVELOPMENT.md` (seção de sessão: guards, ouvinte de 401, simulação de sessão nos E2E).

## Bibliotecas a instalar

Nenhuma.

## Tarefas

- [x] 1. API: `PasswordHasher.verify` com hash fixo para conta inexistente (teste unitário do `BcryptPasswordHasher`).
- [x] 2. API: `POST /auth/sign-in` com sucesso, sessão nova e `new-session` (CA01), revogação da anterior (CA02) e log `session.revoked` (integração).
- [x] 3. API: 401 genérico para e-mail sem conta e senha errada (CA03), 403 para conta não confirmada (CA04), falha de e-mail (CA05), 400 de validação e logs/métrica (integração).
- [x] 4. API: `describeDevice` e formatação da data do e-mail (unitário).
- [x] 5. APP: contexto do router com `QueryClient`, `renderApp` e ajuste dos testes existentes.
- [x] 6. APP: proteção de `/app/*` (`requireSession`, indicador, 401 → sign-in, ouvinte de 401) (CA07, Testing Library).
- [x] 7. APP: página `/auth/sign-in` (campos, validação, 200/401/403/5xx, links) e link em `/auth/sign-up` (CA06, Testing Library).
- [x] 8. APP: `redirectIfSignedIn` em `/auth/sign-in` e `/auth/sign-up` (CA07, Testing Library).
- [x] 9. E2E: `sign-in.spec.ts` (CA06, CA07, CA08) e ajuste de `routing.spec.ts` e `confirm-account.spec.ts` com sessão simulada.
- [x] 10. Docs: `.docs/DEVELOPMENT.md` e spec atualizada.

## Critérios de aceite

- [x] CA01 a CA05: testes de integração em `apps/api/test/auth/sign-in.test.ts`.
- [x] CA06 e CA07: `sign-in-page.test.tsx`, `route-guards` via `app.test.tsx` e `e2e/sign-in.spec.ts`.
- [x] CA08: `e2e/sign-in.spec.ts` e comandos de `.docs/QA.md`.

## Estratégia de testes

- Unitários: `BcryptPasswordHasher`, `describeDevice`, `newSessionEmail`.
- Integração (Supertest + PGlite): `apps/api/test/auth/sign-in.test.ts`.
- APP (Vitest + Testing Library): página de sign-in, guards de `/app` e de `/auth/*`.
- E2E (Playwright com `page.route`): fluxos de sign-in, guards, responsividade e teclado.

## Riscos

- Mudar `createAppRouter` e `App` quebra os testes existentes do APP: ajustados na tarefa 5.
- A proteção de `/app/*` quebra E2E que abrem `/app` sem sessão: ajustados com `mockSignedIn`.
- `pendingMs: 0` pode piscar o indicador em navegações dentro de `/app`: o guard é síncrono quando o cache está preenchido.
