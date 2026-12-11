# Plano: 009-reset-password

Spec: ./.specs/009-reset-password.md

## Resumo do conceito

A spec `009-reset-password` vale como está, com as decisões transversais do plano de orquestração (`./.plans/orchestrate-002-010-plan.md`). Não houve entrevista: o resumo do conceito da orquestração foi aprovado pelo usuário.

- `POST /api/v1/auth/reset-password` (`@Public()`) recebe `{ token, password, passwordConfirmation }`. Valida o body: token não vazio de até 128 caracteres, a política de senha e a igualdade da confirmação.
- Com token `password_reset` válido, uma única transação faz quatro coisas: consome o token, grava o novo hash bcrypt (custo 12), confirma a conta se ainda não estiver confirmada e revoga a sessão aberta. Depois a API envia o e-mail `password-changed` e responde 200 `{ message: "Your password has been reset." }`.
- Token recusado responde 400 "Invalid or expired link". O motivo só vai para o log.
- Falha no envio do e-mail não muda o 200.
- O APP tem a página `/auth/reset-password?token=`, que funciona com ou sem sessão. Com sucesso, o APP remove o token de sessão, limpa o cache e vai para `/auth/sign-in?reset=success` com `replace`, e a página de sign-in mostra o alerta de sucesso.

## Decisões arquiteturais

- **`UserTokenRepository.consumePasswordReset(tokenHash, newPasswordHash, now)`.** Segue o modelo de `consumeEmailConfirmation`. Numa única transação, faz o `UPDATE` condicional do token e depois atualiza `users`: `password_hash` e `email_confirmed_at = COALESCE(email_confirmed_at, now)`. Por fim, revoga as sessões abertas.
  - O retorno traz `account`, `confirmedEmail` e `revokedSessions`, ou o motivo da recusa.
  - Motivo: atende RN04 sem expor transação ao caso de uso. Fica no repositório de tokens porque o token comanda o efeito, como na 005.
  - Alternativa descartada: orquestrar três repositórios no caso de uso, porque o contrato atual não tem unidade de trabalho.
- **O hash bcrypt é calculado antes da transação.** Ele custa cerca de 250 ms e não deve segurar o lock da linha do token. Se o token for recusado, o hash é descartado.
  - Custo: um bcrypt também para token inválido. É aceitável, e o tempo de resposta fica igual nos dois casos.
- **Campo do token compartilhado na API.** `linkTokenField()` vai para `auth-request-fields.ts` e passa a ser usado pela confirm-account e pela reset-password, com as mesmas mensagens.
- **Busca do token compartilhada no APP.** `linkTokenSearchSchema` vai para `src/lib/link-token-search.ts`, que trata o token só de dígitos que o router entrega como número. Passa a ser usado pelas rotas de confirm-account e reset-password.
- **"Password is required." para a senha nova vazia.** A spec pede essa mensagem na tabela de borda, mas `newPasswordField()` devolve a mensagem de tamanho mínimo, comportamento da 004. O schema da reset aplica `min(1)` antes de `newPasswordField()`, nos dois apps, sem mudar a 004.
- **Igualdade da confirmação.** Usa `refine` do objeto Zod com `path: ["passwordConfirmation"]` e a mensagem "Passwords don't match.", nos dois apps. A API devolve o erro no formato RN10.
- **Data no e-mail.** `formatSignInTime` é renomeado para `formatUtcDateTime` no próprio `new-session.email.ts`, uma mudança mínima, e o `password-changed` o importa de lá.
- **Sucesso no sign-in.** A rota `/auth/sign-in` ganha `validateSearch` com `reset: "success"` opcional; qualquer outro valor vira `undefined`.
  - `SignInPage` lê o search e mostra o `Alert` (`role="status"`) no topo do `CardContent`.
  - O `redirectIfSignedIn` continua igual, porque só usa o `context`.
- **E-mail depois da troca, mas antes da resposta.** A spec não pede resposta antes do envio, e o `EmailService.send` nunca lança (FA05).

## Módulos e camadas afetados

- API `apps/api/src/modules/auth/`:
  - `domain/user-token.repository.ts`: contrato `consumePasswordReset`.
  - `infrastructure/drizzle-user-token.repository.ts`.
  - `application/reset-password.use-case.ts`.
  - `application/emails/password-changed.email.ts` e `new-session.email.ts` (renomeação).
  - `interface/http/reset-password.controller.ts` e `auth-request-fields.ts`.
  - `auth.module.ts`.
- API `apps/api/test/auth/reset-password.test.ts`.
- APP `apps/app/src/`:
  - `routes/auth/reset-password.tsx`, `routes/auth/sign-in.tsx` e `routes/auth/confirm-account.tsx`.
  - `components/reset-password-page.tsx` e `components/sign-in-page.tsx`.
  - `hooks/use-reset-password.ts`.
  - `lib/link-token-search.ts`.
  - `routeTree.gen.ts`, que é gerado.
- APP `apps/app/e2e/reset-password.spec.ts`.

## Bibliotecas a instalar

Nenhuma.

## Tarefas

- [x] 1. E-mail `password-changed` com a data em UTC, renomeando `formatSignInTime` para `formatUtcDateTime`. Teste unitário do builder.
- [x] 2. API: reset com token válido troca a senha, consome o token, envia o e-mail e responde 200 (CA01).
- [x] 3. API: revoga a sessão aberta e não cria sessão nova (CA02).
- [x] 4. API: confirma a conta não confirmada (CA03).
- [x] 5. API: recusa token usado, expirado, desconhecido ou de `email_confirmation` com 400 e não muda a senha (CA04); só um de dois envios simultâneos vence.
- [x] 6. API: validação do body (senha vazia, fora da política, confirmação vazia ou diferente, token) com 400 no formato RN10, e o token continua sem uso (CA05).
- [x] 7. API: falha do e-mail mantém o 200 (FA05). Logs `auth.password_reset` e `auth.password_reset_rejected`, sem segredos.
- [x] 8. APP: página `/auth/reset-password` com o formulário, a validação local e o estado de link inválido sem token (CA07, FA01).
- [x] 9. APP: envio com sucesso. Remove o token, limpa o cache e vai para `/auth/sign-in` com o alerta de sucesso, com `replace` (CA06). O alerta não aparece no acesso direto.
- [x] 10. APP: 400 "Invalid or expired link" leva ao estado de link inválido; 400 de validação vai para os campos; rede ou 5xx mostram o erro geral (FA02, FA06). Com sessão, a página não redireciona (FA07).
- [x] 11. E2E: sucesso, senhas diferentes, link inválido, uso só pelo teclado e responsividade (CA06 a CA08).
- [x] 12. QA completo e spec atualizada.

## Critérios de aceite

- [x] CA01 a CA05: integração da API com Vitest, Supertest e PGlite.
- [x] CA06 e CA07: Testing Library e Playwright com `page.route`.
- [x] CA08: Playwright e QA.

## Estratégia de testes

- **Unitário:** builder do e-mail `password-changed`.
- **Integração da API:** `test/auth/reset-password.test.ts`, com um único `createTestApp`. As contas usam um hash bcrypt calculado uma vez no `beforeAll`, e o sign-in serve para conferir a senha nova e a antiga.
- **APP:** `components/reset-password-page.test.tsx` com `renderApp` e `fetch` simulado. O caso do alerta no sign-in fica em `sign-in-page.test.tsx`.
- **E2E:** `e2e/reset-password.spec.ts` com `page.route`.

## Riscos

- **Tipagem do router.** A rota `/auth/sign-in` com `validateSearch` exige que o `search` de `Link` e `navigate` seja opcional. O schema só tem campos opcionais, então os links atuais continuam válidos.
- **Tempo dos testes.** O bcrypt de custo 12 roda em cada reset; o arquivo de teste tem poucas chamadas.
