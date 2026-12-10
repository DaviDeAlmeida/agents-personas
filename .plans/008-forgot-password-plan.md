# Plano: 008-forgot-password

Spec: ./.specs/008-forgot-password.md

## Resumo do conceito

Conforme o **Resumo do conceito** de `.plans/orchestrate-002-010-plan.md` (spec vale como está, com DT01 e DT02):

- `POST /api/v1/auth/forgot-password` (`@Public()`), body `{ email }` validado com `emailField()`. Body válido responde sempre `202 { "message": "If an account exists for this email, we sent a password reset link." }`; body inválido, 400 no formato padrão.
- Caso de uso `RequestPasswordReset`: agenda, com `DeferredTasks`, a busca da conta, a emissão do token `password_reset` (32 bytes base64url, só o SHA-256 gravado, validade 1 h, apaga os não usados da conta) e o envio do e-mail `password-reset` com `APP_URL/auth/reset-password?token=<token>`. Conta confirmada ou não recebe o link; e-mail sem conta não grava nem envia nada. Nada muda na senha nem na sessão.
- Log `auth.password_reset_requested` com `outcome` (`issued` | `no_account`) e `userId` quando houver, sem e-mail nem token; contador `auth_password_reset_request_total` com `outcome`.
- APP: página `/auth/forgot-password` (`redirectIfSignedIn`), formulário Email + "Send reset link", estado de carregamento "Sending…", erro geral em `Alert`, sucesso "Check your email" com foco no `h1` e link "Back to sign in"; link "Forgot password?" logo abaixo do campo Password de `/auth/sign-in`.

## Decisões arquiteturais

- **Todo o trabalho dependente da conta fica na tarefa adiada.** O caminho síncrono (validar, agendar, responder) é idêntico com e sem conta, então nem a resposta nem o tempo revelam contas (RN02, RN03). Alternativa descartada: buscar a conta antes de responder (o tempo da consulta e da emissão seria diferente).
- **`RequestPasswordReset.execute(email)` agenda e volta na hora**; a emissão fica no método `issue(email)` do mesmo caso de uso. O controller só valida e chama o caso de uso (DT01). Alternativa descartada: agendar no controller (a regra RN03 é do caso de uso).
- **E-mail `password-reset` em `auth/application/emails/password-reset.email.ts`**, no modelo de `account-confirmation.email.ts`.
- **`createTestApp({ deferredTasks })`**: opção nova e opcional para trocar o `DeferredTasks` pelo `ManualDeferredTasks` e verificar a resposta antes de qualquer efeito. Sem a opção, nada muda para os testes existentes.
- **APP:** `useForgotPassword` (mutation) e `ForgotPasswordPage` no modelo de `sign-up-page.tsx` (formulário e confirmação trocados por estado).

## Módulos e camadas afetados

- API `src/modules/auth/application` (caso de uso e e-mail), `src/modules/auth/interface/http` (controller), `auth.module.ts`; `test/support/test-app.ts`; `test/auth/forgot-password.test.ts`.
- APP `src/routes/auth/forgot-password.tsx`, `src/components/forgot-password-page.tsx`, `src/hooks/use-forgot-password.ts`, `src/components/sign-in-page.tsx` (só o link), testes Vitest e `e2e/forgot-password.spec.ts`, ajuste do teste de teclado de `e2e/sign-in.spec.ts`; `routeTree.gen.ts` (gerado).

## Bibliotecas a instalar

Nenhuma.

## Tarefas

- [x] 1. E-mail `password-reset` (assunto, saudação, botão, validade, aviso) com teste unitário.
- [x] 2. `POST /auth/forgot-password`: 202 neutro antes de qualquer efeito; conta confirmada recebe token (hash, 1 h) e e-mail com o link (CA01, CA05 parte de resposta) — Supertest + PGlite + `ManualDeferredTasks`.
- [x] 3. Sem conta (CA02), conta não confirmada (CA03), dois pedidos (CA04), e-mail falhando e senha/sessão intactas (CA05), 400 de validação.
- [x] 4. Log e métrica `auth.password_reset_requested` sem e-mail nem token.
- [x] 5. APP: página `/auth/forgot-password` (form, validação sem API, sucesso com foco, erro geral, carregando, redirecionamento com sessão) — Vitest + Testing Library.
- [x] 6. APP: link "Forgot password?" em `/auth/sign-in` — Vitest.
- [x] 7. E2E: fluxo a partir do sign-in, erros, teclado, sessão e larguras; ajuste do teste de teclado do sign-in.
- [x] 8. QA completo e atualização da spec.

## Critérios de aceite

- [x] CA01 a CA08 da spec.

## Estratégia de testes

- Unitário: `password-reset.email.test.ts`.
- Integração (Vitest + Supertest + PGlite): `test/auth/forgot-password.test.ts`, com `ManualDeferredTasks` para separar resposta e efeitos.
- APP (Vitest + Testing Library): `forgot-password-page.test.tsx` (inclui a navegação a partir do link "Forgot password?" de `/auth/sign-in`).
- E2E (Playwright, `page.route`): `e2e/forgot-password.spec.ts`.

## Riscos

- Conflito de linhas em `auth.module.ts`, `test/support/test-app.ts` (010 também pode precisar do `ManualDeferredTasks`), `sign-in-page.tsx` e `e2e/sign-in.spec.ts` com 007/010 na integração.
- O link novo no sign-in muda a ordem de tabulação: o teste de teclado do sign-in é ajustado.
