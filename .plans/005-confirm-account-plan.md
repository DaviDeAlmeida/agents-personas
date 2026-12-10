# Plano: 005-confirm-account

Spec: ./.specs/005-confirm-account.md

## Resumo do conceito

Conforme o **Resumo do conceito** de `./.plans/orchestrate-002-010-plan.md` (aprovado pelo usuário), a spec vale como está, com as decisões transversais DT01 a DT04:

- API: caso de uso `ConfirmAccount` e `POST /api/v1/auth/confirm-account` (`@Public()`). O token só confirma se for de `email_confirmation`, não usado e não expirado (RN01). Consumir o token e preencher `email_confirmed_at` (só se ainda nulo, FA03) acontecem numa transação, segura contra requisições simultâneas (RN02). Depois, `CreateSession` (revoga a sessão anterior, RN04) e resposta 200 `{ sessionToken, user }`. Todo token inválido responde 400 `{ statusCode: 400, message: "Invalid or expired link" }` (RN03); body inválido responde 400 no formato RN10 (RN07). Nenhum e-mail enviado (RN05). Logs `auth.account_confirmed` e `auth.confirmation_rejected` (com `reason` interno), métrica `auth_account_confirmation_total` (`outcome`).
- APP: página `/auth/confirm-account` no layout público, que lê `token` da URL e chama a API uma única vez por carregamento (RN06, inclusive em `StrictMode`). Sucesso: grava `sessionToken`, atualiza o cache `["auth","me"]` e navega para `/app` com `replace`. Estados: carregando, link inválido (sem token ou 400) com "Create an account", erro geral (rede ou 5xx) com "Try again". Região `aria-live="polite"` e foco no `h1` ao trocar de estado.
- Fora: link "Request a new link" (010), proteção de `/app/*` (006), e-mail de nova sessão (006).

## Decisões arquiteturais

- **DT01:** `ConfirmAccountController` em `auth/interface/http/confirm-account.controller.ts`; o `AuthModule` só registra o controller e o caso de uso.
- **Consumo atômico do token no repositório.** Nova operação `consumeEmailConfirmation(tokenHash, now)` no `UserTokenRepository` (porta de domínio), implementada no `DrizzleUserTokenRepository` numa transação: `UPDATE user_tokens SET used_at = now WHERE token_hash = ? AND purpose = 'email_confirmation' AND used_at IS NULL AND expires_at > now RETURNING user_id`; se nada voltar, a transação não muda nada e o repositório devolve o motivo; se voltar, `UPDATE users SET email_confirmed_at = COALESCE(email_confirmed_at, now) ... RETURNING` os dados públicos da conta. Motivo: o `UPDATE` condicional trava a linha e reavalia o `WHERE` depois do lock, então duas requisições simultâneas nunca consomem o mesmo token (RN02), sem `SELECT ... FOR UPDATE` nem lock explícito; a transação é curta. Alternativa descartada: ler o token, validar no caso de uso e depois atualizar (janela de corrida entre leitura e escrita).
- **Motivo da rejeição como regra de domínio.** `userTokenRejection(token, purpose, now)` em `auth/domain/user-token.ts` classifica um token encontrado (ou não) como `unknown` (inexistente ou de outra finalidade), `used` ou `expired`. O repositório só a usa para o log quando o `UPDATE` condicional não consome nada. O motivo nunca vai ao cliente (RN03).
- **Formato de resposta com sessão reutilizável.** `SessionResponse` (`{ sessionToken, user: { id, firstName, lastName, email } }`) em `auth/interface/http/session-response.ts`, para o sign-in (006) devolver o mesmo contrato.
- **Exceção do link inválido.** `InvalidLinkException` (`auth/interface/http/invalid-link.exception.ts`), um `BadRequestException` com o corpo exato `{ statusCode: 400, message: "Invalid or expired link" }`; reutilizável pela 009 (reset-password).
- **Body:** `z.object({ token: z.string().min(1).max(128) })` com mensagens en-US ("Token is required.", "Token must be 128 characters or fewer.") pelo `ZodValidationPipe` (RN07, formato RN10).
- **APP, chamada única (RN06):** `useMutation` (`useConfirmAccount`) disparada num `useEffect` protegido por um `useRef`, que o `StrictMode` do React 19 preserva entre a montagem simulada e a real. "Try again" chama a mutation de novo. Alternativa descartada: `loader` da rota (pode rodar em preload e repetir a chamada) e `useQuery` para um POST.
- **APP, início de sessão reutilizável:** `useStartSession()` (`src/hooks/use-start-session.ts`) grava o `sessionToken`, põe o `user` no cache `["auth","me"]` e navega para `/app` com `replace: true`. A 006 (sign-in) usa o mesmo hook.
- **APP, search param:** `validateSearch` com Zod; `token` opcional. O parser padrão do TanStack Router faz `JSON.parse` dos valores, então um token só com dígitos chega como número: o schema aceita string ou número e converte para string; qualquer outro valor vira ausente (FA01).
- **APP, indicador de progresso:** um `span` circular com `motion-safe:animate-spin` dentro de um elemento `role="status"` com texto acessível; sem biblioteca de ícones nova.

## Módulos e camadas afetados

- `apps/api/src/modules/auth/{domain,application,infrastructure,interface}`.
- `apps/api/test/auth/confirm-account.test.ts`, teste unitário de domínio ao lado do código.
- `apps/app/src/{routes/auth,components,hooks}`, `apps/app/e2e/confirm-account.spec.ts`, `apps/app/src/routeTree.gen.ts` (gerado).
- `.docs/DEVELOPMENT.md` (pontos de reutilização: `SessionResponse`, `InvalidLinkException`, `useStartSession`).

## Bibliotecas a instalar

Nenhuma.

## Tarefas

- [x] 1. API, domínio: `userTokenRejection` (unitário: inexistente, outra finalidade, usado, expirado, válido).
- [x] 2. API: `POST /api/v1/auth/confirm-account` com token válido (CA01): repositório, `ConfirmAccount`, controller, `SessionResponse`; Supertest + PGlite.
- [x] 3. API: tokens inválidos (CA02, CA03), conta já confirmada (FA03), requisições simultâneas (RN02), sessão anterior revogada (CA04), nenhum e-mail (CA05), body inválido (RN07), logs e métrica.
- [x] 4. APP: `useConfirmAccount`, `useStartSession`, rota e página `/auth/confirm-account` com os estados (Testing Library, CA06, CA07, StrictMode).
- [x] 5. APP: E2E com `page.route` (CA06, CA07, CA08).
- [x] 6. Docs (pontos de reutilização), QA completo e spec `Implementada`.

## Critérios de aceite

- [x] CA01: token válido: 200 com `sessionToken` e `user`, `email_confirmed_at` preenchido, token com `used_at`, sessão autentica em `/auth/me`.
- [x] CA02: token já usado: 400 "Invalid or expired link".
- [x] CA03: token expirado, desconhecido e de `password_reset`: 400 e conta não confirmada.
- [x] CA04: sessão anterior recebe 401; só a nova autentica.
- [x] CA05: nenhum e-mail enviado.
- [x] CA06: com 200 simulado, uma única chamada, `sessionToken` no localStorage e URL `/app` sem o link no histórico.
- [x] CA07: 400 ou sem `token`: "This link is invalid or has expired." e "Create an account"; 500: "Try again" repete a chamada.
- [x] CA08: sem rolagem horizontal em 360, 768 e 1280 px em cada estado; QA passa.

## Estratégia de testes

- **Unitário (Vitest):** `userTokenRejection`.
- **Integração (Vitest + Supertest + PGlite):** `test/auth/confirm-account.test.ts` com `InMemoryEmailService` (CA01 a CA05, FA03, concorrência, RN07, logs sem tokens).
- **Componente (Vitest + Testing Library):** página renderizada pelo router com `fetch` simulado, dentro de `StrictMode` (chamada única, gravação do token, cache, navegação com `replace`, estados inválido e erro, foco e `aria-live`).
- **E2E (Playwright):** `e2e/confirm-account.spec.ts` com `page.route` (CA06 com verificação do histórico, CA07, CA08 em 360/768/1280 px por estado, título do documento).

## Riscos

- PGlite usa uma conexão só: o teste de concorrência prova a garantia de "um consumo por token", não o lock entre conexões. A garantia entre conexões vem do `UPDATE` condicional do Postgres (reavaliação do `WHERE` depois do lock de linha).
- `/app` ainda não é protegido (006); no E2E o `/app` mostra a Home sem chamar `/auth/me`.
