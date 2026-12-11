# Plano: 010-resend-confirmation

Spec: ./.specs/010-resend-confirmation.md

## Resumo do conceito

Conforme o **Resumo do conceito** de `./.plans/orchestrate-002-010-plan.md`, a spec vale como está: `POST /api/v1/auth/resend-confirmation` (`@Public()`, resposta 202 neutra antes de emitir o token e enviar o e-mail), a página `/auth/resend-confirmation` e os links "Request a new link" (link inválido de `/auth/confirm-account`) e "Resend confirmation email" (aviso de conta não confirmada de `/auth/sign-in`, levando o e-mail pelo estado de navegação do router). Sem entrevista da `feature-concept` (decisão da orquestração).

## Decisões arquiteturais

- **D01. Todo o trabalho fica na tarefa agendada (RN03).** O `ResendAccountConfirmation.execute(email)` só agenda a tarefa `resend-account-confirmation` no `DeferredTasks` (DT02) e volta. A busca da conta, a decisão do `outcome`, a emissão (`IssueAccountConfirmation`), o log e a métrica rodam depois da resposta. Motivo: o caminho síncrono é idêntico em todos os casos (validar o body e agendar), então nem a resposta nem o tempo revelam contas. Alternativa descartada: buscar a conta antes de responder e agendar só a emissão (o tempo da consulta é o mesmo, mas o caminho divergiria pelo estado da conta).
- **D02. Reutiliza `IssueAccountConfirmation`** (004), que apaga os tokens não usados, grava o novo com 24 h e envia `account-confirmation`. Nada duplicado.
- **D03. Testes da API com `ManualDeferredTasks` num módulo de teste próprio** (`test/auth/resend-confirmation.test.ts`), sem alterar `test/support/test-app.ts`, que a 008 pode mexer em paralelo. A montagem reaproveita `createTestDatabase`, `configureApp` e `InMemoryEmailService`.
- **D04. E-mail pelo estado de navegação (RN06).** O `EmailNotConfirmedAlert` recebe a prop `email` e o `TextLink` usa `state={{ resendConfirmationEmail: email }}`. O campo `resendConfirmationEmail?: string` entra no `HistoryState` por module augmentation em `src/router.ts`, junto do `Register`. A página lê com `useLocation({ select: (location) => location.state.resendConfirmationEmail })` e usa como valor inicial do campo. Nada vai para a URL.
- **D05. O e-mail levado é o digitado no momento** (`useWatch` do campo Email em `sign-in-page.tsx`), não o da tentativa anterior, para o link não levar um valor desatualizado se a pessoa corrigir o campo.
- **D06. Teste existente do aviso.** O texto do alerta agora inclui o link: o E2E `sign-in.spec.ts` (CA06) passa de `toHaveText` para `toContainText`.

## Módulos e camadas afetados

- API `src/modules/auth`: `application/resend-account-confirmation.use-case.ts`, `interface/http/resend-confirmation.controller.ts`, `auth.module.ts`.
- APP: `src/routes/auth/resend-confirmation.tsx`, `src/components/resend-confirmation-page.tsx`, `src/hooks/use-resend-confirmation.ts`, `src/components/email-not-confirmed-alert.tsx`, `src/components/sign-in-page.tsx` (só o ponto do alerta), `src/components/confirm-account-page.tsx` (`InvalidLink`), `src/router.ts` (`HistoryState`), `src/routeTree.gen.ts` (gerado).
- Testes: `apps/api/test/auth/resend-confirmation.test.ts`, `apps/app/src/components/resend-confirmation-page.test.tsx`, ajustes em `sign-in-page.test.tsx` e `confirm-account-page.test.tsx`, `apps/app/e2e/resend-confirmation.spec.ts`, ajuste em `e2e/sign-in.spec.ts`.

## Bibliotecas a instalar

Nenhuma.

## Tarefas

- [x] 1. API: `POST /auth/resend-confirmation` para conta não confirmada responde 202 antes de qualquer efeito; depois do `settle()`, o token anterior foi apagado, há um novo com 24 h e o e-mail `account-confirmation` foi enviado (CA01); o novo link confirma e o anterior dá 400 (CA02).
- [x] 2. API: conta confirmada e e-mail sem conta respondem o mesmo 202, sem token e sem e-mail (CA03); falha e lentidão do e-mail não atrasam o 202 (CA04); body inválido dá 400 no formato padrão; logs `auth.confirmation_resend_requested` e métrica.
- [x] 3. APP: página `/auth/resend-confirmation` (campo, validação, 202 → "Check your email" com foco no `h1`, 5xx/rede → alerta, 400 → erro no campo, "Back to sign in") e `redirectIfSignedIn` (CA05, CA07 parte 2).
- [x] 4. APP: link "Request a new link" no estado de link inválido de `/auth/confirm-account` (CA06).
- [x] 5. APP: link "Resend confirmation email" no aviso do sign-in, levando o e-mail pelo estado do router (CA07).
- [x] 6. E2E: `resend-confirmation.spec.ts` (CA05 a CA08) e ajuste do `sign-in.spec.ts`.
- [x] 7. QA completo e spec atualizada.

## Critérios de aceite

- [x] CA01 a CA04: `apps/api/test/auth/resend-confirmation.test.ts`.
- [x] CA05 a CA07: `resend-confirmation-page.test.tsx`, `confirm-account-page.test.tsx`, `sign-in-page.test.tsx` e `e2e/resend-confirmation.spec.ts`.
- [x] CA08: `e2e/resend-confirmation.spec.ts` e comandos de `.docs/QA.md`.

## Estratégia de testes

- Integração (Supertest + PGlite, `ManualDeferredTasks`): endpoint, efeitos depois do `settle()`, neutralidade da resposta, falha e lentidão do e-mail.
- APP (Vitest + Testing Library, `renderApp`): página, links e estado de navegação.
- E2E (Playwright com `page.route`): fluxo da página, links, e-mail pelo estado sem URL, sessão válida, teclado e larguras.

## Riscos

- Conflito em `auth.module.ts`, `sign-in-page.tsx`, `e2e/sign-in.spec.ts` e `routeTree.gen.ts` com a 007 e a 008 na integração (linhas diferentes; `routeTree.gen.ts` segue DT04).
- `HistoryState` é global ao router: a 008 ou a 009 podem acrescentar campos na mesma declaração.
