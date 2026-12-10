# Plano: 004-sign-up

Spec: ./.specs/004-sign-up.md

## Resumo do conceito

Conforme o **Resumo do conceito** de `./.plans/orchestrate-002-010-plan.md` (aprovado pelo usuário), a spec vale como está, com as decisões transversais DT01 a DT04:

- API: tabela `user_tokens` (migration gerada), caso de uso `IssueAccountConfirmation` (token de 32 bytes, só o SHA-256 no banco, 24 h, apaga os não usados da mesma finalidade e envia `account-confirmation`), caso de uso `SignUp` e `POST /api/v1/auth/sign-up` (`@Public()`, 202 neutro, bcrypt custo 12 sempre calculado), e-mail `sign-up-attempt` para conta confirmada, logs `auth.sign_up` e `auth.confirmation_issued`, métrica `auth_sign_up_total`.
- Reutilizáveis pelas specs 005 a 010: formato de erro de validação (RN10), política de senha (RN04, um módulo por app) e layout público de `/auth/*`.
- APP: layout público e a página `/auth/sign-up` com React Hook Form + Zod e componentes shadcn/ui (base-nova, Base UI).

## Decisões arquiteturais

- **DT01:** `SignUpController` em `auth/interface/http/sign-up.controller.ts`; o `AuthModule` só registra controllers e providers.
- **Formato de erro de validação (RN10) em `shared`.** `ZodValidationPipe` (`apps/api/src/modules/shared/interface/http/zod-validation.pipe.ts`) valida o body com um schema Zod e lança `ValidationFailedException` (`validation-failed.exception.ts`), cujo corpo é `{ statusCode: 400, message: "Validation failed", errors: [{ field, message }] }`. Um erro por campo (o primeiro), na ordem dos campos do schema. Body que não é objeto vira `{ field: "body", message: "Request body must be a JSON object." }`. Uso: `@Body(new ZodValidationPipe(schema)) body: T`. Motivo: qualquer módulo reutiliza; alternativa descartada: `class-validator` (exigiria mais duas bibliotecas e DTOs com decorators; a spec pede Zod).
- **Regras de campo da API em `auth/domain/account-rules.ts`** (funções puras que devolvem a mensagem en-US ou `null`): `normalizeEmail`, `emailError`, `nameError(label)`, e **política de senha em `auth/domain/password-policy.ts`** (`passwordPolicyError`). Os schemas Zod de request ficam em `auth/interface/http/auth-request-fields.ts` (`emailField`, `nameField`, `newPasswordField`), prontos para sign-in, forgot-password, resend-confirmation e reset-password.
- **Mínimo da senha contado em caracteres (code points) e máximo em bytes UTF-8.** RN04 diz "8 a 72 bytes"; a mensagem da spec diz "at least 8 characters". Exigir 8 caracteres garante 8 bytes, e 72 bytes é o limite real do bcrypt. Ordem: tamanho mínimo, tamanho máximo, composição; uma mensagem por vez. Senha ausente ou não string usa a mensagem de tamanho mínimo.
- **Nomes contados em code points** (o `varchar(100)` do Postgres conta caracteres). E-mail acima de 254 caracteres: "Must be 254 characters or fewer." (não listado na spec; mesmo padrão do limite de nome). Formato do e-mail com `z.regexes.email` (regex padrão do Zod 4) no APP e uma cópia dela na API.
- **Portas de domínio** `UserRepository` (`findByEmail`, `createIfEmailFree` com `ON CONFLICT DO NOTHING` em `users.email`), `UserTokenRepository` (`replaceUnused`: apaga os não usados da mesma conta e finalidade e insere o novo, numa transação) e `PasswordHasher` (`BcryptPasswordHasher`, custo 12). Implementações Drizzle e bcrypt em `auth/infrastructure`.
- **Concorrência (duas requisições com o mesmo e-mail novo):** a segunda inserção não cria linha (`ON CONFLICT DO NOTHING`), o caso de uso relê a conta e segue FA02 (ou FA01, se já estiver confirmada).
- **Envio síncrono do e-mail no sign-up** (antes da resposta). Os três desfechos enviam exatamente um e-mail e calculam um bcrypt, então o tempo não revela contas; a spec não pede resposta antes do envio. `DeferredTasks` não é usado aqui.
- **Templates de e-mail em `auth/application/emails/`** (`account-confirmation.email.ts`, `sign-up-attempt.email.ts`), funções puras que devolvem `EmailMessage` com `renderEmailLayout`.
- **`APP_URL` centralizado** em `shared/infrastructure/config/app-url.ts` (`resolveAppUrl()`), usado pelo `configureApp` (CORS) e pelo link de confirmação.
- **Token de uso único** em `auth/domain/user-token.ts` (`generateUserToken`, `hashUserToken`, TTLs por finalidade): mesmo algoritmo do token de sessão (ADR 0001, regra 1). Segunda ocorrência: duplicação aceita (WET).
- **Métrica** `auth_sign_up_total` com `@opentelemetry/api` (`metrics.getMeter("api").createCounter`), no-op sem SDK nos testes.
- **APP, política de senha** em `apps/app/src/lib/password-policy.ts` e **campos de auth** em `apps/app/src/lib/auth-fields.ts` (schemas Zod `emailField`, `nameField`, `newPasswordField` com as mesmas mensagens da API). **Erro de validação da API** lido por `getValidationErrors(error)` em `apps/app/src/lib/validation-error.ts`, que devolve os `{ field, message }` de um `ApiError` 400 no formato RN10.
- **APP, layout público** em `apps/app/src/components/auth-layout.tsx`, usado pela rota de layout `src/routes/auth/route.tsx` (todas as páginas `/auth/*` herdam). O layout já renderiza o `Card` (nome "Agents Personas" acima, até 400 px, dentro de `<main>`); cada página renderiza só o conteúdo do card (`CardHeader` com o `h1`, `CardContent`).
- **APP, `FormTextField`** (`apps/app/src/components/form-text-field.tsx`, decisão da implementação): campo de texto com label, ajuda e erro ligados por `aria-describedby` e `aria-invalid`, para os formulários de 005 a 010 não repetirem a marcação. Erro geral (FA05) com `setError("root.server")` e `Alert` do shadcn.
- **API, e-mail no `createTestApp`** (decisão da implementação): o helper troca o `EmailService` pelo `InMemoryEmailService` e o expõe em `testApp.email`, para nenhum teste de integração depender do provedor.
- **API, regex de e-mail** (decisão da implementação): o `domain` não importa Zod; `EMAIL_PATTERN` é uma cópia de `z.regexes.email`, e um teste unitário confere que os dois concordam num conjunto de endereços.
- **Fora do formato RN10:** JSON malformado continua com o 400 padrão do NestJS (o parser do Express falha antes do pipe). Nenhuma spec da leva testa esse caso.
- **APP, título do documento** com o hook `useDocumentTitle(title)` (`apps/app/src/hooks/use-document-title.ts`), que define `"<title> · Agents Personas"`.
- **Componentes shadcn/ui em `packages/ui/src/components/`** (button, input, label, card, field, separator, alert), copiados do registro `base-nova` com `npx shadcn view` (o `shadcn add` resolve os aliases do monorepo para fora da worktree), sem as variantes `dark:` (DESIGN.md: só tema claro).

## Módulos e camadas afetados

- `apps/api/src/modules/auth/{domain,application,infrastructure,interface}`.
- `apps/api/src/modules/shared/interface/http/` (pipe e exceção de validação; `configure-app.ts`), `shared/infrastructure/config/app-url.ts`, `shared/infrastructure/database/schema.ts`.
- `apps/api/drizzle/` (migration `user_tokens`).
- `apps/api/test/auth/sign-up.test.ts` e testes unitários ao lado do código.
- `apps/app/src/{routes/auth,components,lib,hooks}`, `apps/app/e2e/sign-up.spec.ts`.
- `packages/ui/src/components/`.
- `.docs/ARCHITECTURE.md` e `.docs/DEVELOPMENT.md` (pontos de reutilização).

## Bibliotecas a instalar

- API: `bcrypt` 6.0.0 (hash de senha), `@types/bcrypt` 6.0.0 (dev), `zod` 4.6.7 (validação do body).
- APP: `zod` 4.6.7, `react-hook-form` 7.93.0, `@hookform/resolvers` 7.0.13.
- UI (`@repo/ui`): `@base-ui/react` 1.9.0 e `class-variance-authority` 0.7.1 (dependências dos componentes shadcn base-nova).

## Tarefas

- [x] 1. Tabela `user_tokens` no schema, migration gerada; teste de schema (enum, FK cascade, índice, unique).
- [x] 2. API: regras de campo e política de senha (unitários) e `ZodValidationPipe` com o formato RN10.
- [x] 3. API: `POST /api/v1/auth/sign-up` com e-mail novo (CA01, CA02): `SignUp`, `IssueAccountConfirmation`, repositórios, bcrypt, e-mail `account-confirmation`, logs e métrica.
- [x] 4. API: conta confirmada (CA03, `sign-up-attempt`), não confirmada (CA04), concorrência e falha do e-mail (CA06).
- [x] 5. API: bodies inválidos (CA05).
- [x] 6. UI: componentes shadcn em `@repo/ui`.
- [x] 7. APP: política de senha, campos de auth e leitura do erro de validação (unitários).
- [x] 8. APP: layout público, `useDocumentTitle` e página `/auth/sign-up` (Testing Library, CA07).
- [x] 9. APP: E2E do sign-up (CA07, CA08) com `page.route`.
- [x] 10. Docs (pontos de reutilização), QA completo e spec `Implementada`.

## Critérios de aceite

- [x] CA01: e-mail novo: 202 neutro, conta normalizada, `email_confirmed_at` nulo, bcrypt custo 12, `account-confirmation` enviado.
- [x] CA02: link `APP_URL/auth/confirm-account?token=<token>`; `user_tokens` só com o SHA-256, `email_confirmation`, `expires_at` = criação + 24 h.
- [x] CA03: conta confirmada: mesma 202, conta não muda, `sign-up-attempt` enviado.
- [x] CA04: conta não confirmada: 202, nome e senha iguais, token anterior apagado, novo `account-confirmation`.
- [x] CA05: cada linha de validação da tabela dá 400 no formato RN10.
- [x] CA06: `EmailService` falhando: 202 e conta criada.
- [x] CA07: formulário vazio ou senha fraca mostram erros sem requisição; dados válidos com 202 mostram "Check your email" com o e-mail.
- [x] CA08: sem rolagem horizontal em 360, 768 e 1280 px, operável pelo teclado; QA passa.

## Estratégia de testes

- **Unitários (Vitest):** regras de campo e política de senha (API e APP), `ZodValidationPipe`, `getValidationErrors`, templates de e-mail.
- **Integração (Vitest + Supertest + PGlite):** `test/auth/sign-up.test.ts` com `InMemoryEmailService` (CA01 a CA06, concorrência e logs sem e-mail).
- **Componente (Vitest + Testing Library):** página `/auth/sign-up` renderizada pelo router com `fetch` simulado (CA07, estados de carregamento, erro geral, erro 400 da API, foco no primeiro inválido).
- **E2E (Playwright):** `e2e/sign-up.spec.ts` com `page.route` (CA07, CA08 em 360/768/1280 px, teclado, título do documento).

## Riscos

- bcrypt nativo: o pacote 6 traz binários pré-compilados (`node-gyp-build`); se não houver binário para a plataforma, a instalação exige toolchain.
- Custo 12 do bcrypt nos testes (~250 ms por hash): poucos testes fazem sign-up válido.
- Componentes shadcn copiados à mão: precisam passar no lint estrito do monorepo.
