# Plano de orquestração: orchestrate-002-010

Specs: [002-auth-base](../.specs/002-auth-base.md), [003-email-service](../.specs/003-email-service.md), [004-sign-up](../.specs/004-sign-up.md), [005-confirm-account](../.specs/005-confirm-account.md), [006-sign-in](../.specs/006-sign-in.md), [007-sign-out](../.specs/007-sign-out.md), [008-forgot-password](../.specs/008-forgot-password.md), [009-reset-password](../.specs/009-reset-password.md), [010-resend-confirmation](../.specs/010-resend-confirmation.md)

Branch de integração: `feat/orchestrate-002-010`

Dependências fora do intervalo: `000-foundation` e `001-platform-conventions`, ambas `Implementada`.

## Resumo do conceito

As 9 specs estão `Pronta`, sem questões em aberto, e definem escopo, regras de negócio, casos de borda, interface, API, requisitos não funcionais e critérios de aceite. **O conteúdo de cada spec vale como está**, com as decisões transversais abaixo, que prevalecem sobre a spec onde houver diferença. Todas seguem a `.adrs/0001-own-authentication.md`.

| Spec                      | Entrega, em uma frase                                                                                                                                                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `002-auth-base`           | Módulo `auth`, `DatabaseModule` (Drizzle, PGlite nos testes), tabelas `users` e `sessions`, `CreateSession`, guard Bearer global com `@Public()` e `@CurrentUser()`, `GET /auth/me`; no APP, `session-token`, `api-client` e `useCurrentUser`. |
| `003-email-service`       | Contrato `EmailService`, provedores Mailtrap (sandbox) e Resend, `EmailModule`, `EmailService` falso em memória, layout base de e-mail e o utilitário de execução depois da resposta (DT02).                                                   |
| `004-sign-up`             | Tabela `user_tokens`, `IssueAccountConfirmation`, `POST /auth/sign-up`, e-mails `account-confirmation` e `sign-up-attempt`, política de senha, formato de erro de validação, layout público de `/auth/*` e `/auth/sign-up`.                    |
| `005-confirm-account`     | `POST /auth/confirm-account` e a página `/auth/confirm-account`, que confirma, cria a sessão e leva a `/app`.                                                                                                                                  |
| `006-sign-in`             | `POST /auth/sign-in`, e-mail `new-session`, `/auth/sign-in`, proteção de `/app/*` e redirecionamento de quem tem sessão.                                                                                                                       |
| `007-sign-out`            | `POST /auth/sign-out` e o botão "Sign out" no header de `/app`.                                                                                                                                                                                |
| `008-forgot-password`     | `POST /auth/forgot-password` (resposta antes do envio), e-mail `password-reset`, `/auth/forgot-password` e o link "Forgot password?" em `/auth/sign-in`.                                                                                       |
| `009-reset-password`      | `POST /auth/reset-password`, e-mail `password-changed`, `/auth/reset-password` e a mensagem de sucesso em `/auth/sign-in`.                                                                                                                     |
| `010-resend-confirmation` | `POST /auth/resend-confirmation` (resposta antes do envio), `/auth/resend-confirmation` e os links em `/auth/confirm-account` e no aviso de conta não confirmada de `/auth/sign-in`.                                                           |

## Decisões transversais

- **DT01. Um controller por caso de uso.** Cada endpoint de `/api/v1/auth/*` fica num controller próprio em `apps/api/src/modules/auth/interface/http/<caso-de-uso>.controller.ts` (ex.: `me.controller.ts`, `sign-in.controller.ts`). O `AuthModule` só registra controllers e providers. Motivo: fatias verticais e specs paralelas sem editar o mesmo arquivo. Afeta: 002 (define o padrão com `me.controller.ts`) e 004 a 010.
- **DT02. Execução depois da resposta entregue pela 003.** A `003-email-service` acrescenta ao **Dentro** um utilitário em `apps/api/src/modules/shared` que agenda uma tarefa para depois do envio da resposta HTTP, registra erro em log sem derrubar a requisição e é substituível nos testes para aguardar as tarefas pendentes. A 008 (RN03) e a 010 (RN03) usam esse utilitário e não criam outro. Motivo: evitar duas implementações paralelas na onda 5. Afeta: 003, 008 e 010.
- **DT03. Sem pausas entre ondas.** Cada onda é integrada, passa no QA completo e a próxima começa sem esperar o usuário. O orquestrador só para em bloqueio de subagente, falha ou conflito que exija decisão de produto.
- **DT04. Conflitos de arquivos gerados.** Na integração, `package-lock.json` é regenerado com `npm install`, `apps/app/src/routeTree.gen.ts` é regenerado pelo plugin do router (build do APP) e migrations do Drizzle são regeneradas a partir do schema combinado. Nenhum deles é editado à mão.

## Ondas

| Onda | Spec                      | Depende de (no intervalo)                 | Branch                         |
| ---- | ------------------------- | ----------------------------------------- | ------------------------------ |
| 1    | `002-auth-base`           | -                                         | `feat/002-auth-base`           |
| 1    | `003-email-service`       | 002 (só referência de regras; sem código) | `feat/003-email-service`       |
| 2    | `004-sign-up`             | 002, 003                                  | `feat/004-sign-up`             |
| 3    | `005-confirm-account`     | 002, 004                                  | `feat/005-confirm-account`     |
| 4    | `006-sign-in`             | 002, 003, 004, 005                        | `feat/006-sign-in`             |
| 5    | `007-sign-out`            | 002, 006                                  | `feat/007-sign-out`            |
| 5    | `008-forgot-password`     | 002, 003, 004, 006                        | `feat/008-forgot-password`     |
| 5    | `010-resend-confirmation` | 002, 003, 004, 005, 006                   | `feat/010-resend-confirmation` |
| 6    | `009-reset-password`      | 002, 003, 004, 006, 008                   | `feat/009-reset-password`      |

A `003` cita a `002` em **Referências** só pelas regras de segurança da ADR; ela não usa código da 002 e por isso roda na onda 1, em paralelo.

## Responsabilidade por arquivos compartilhados

Onda 1 (002 e 003 em paralelo):

- `apps/api/src/app.module.ts`: 002 importa `AuthModule` e `DatabaseModule`; 003 importa `EmailModule`. Conflito de linhas resolvido na integração.
- `apps/api/src/modules/shared/infrastructure/database/schema.ts` e `apps/api/drizzle/`: só a 002.
- `apps/api/src/modules/shared/infrastructure/email/`, `shared/domain/` (contrato `EmailService`) e o utilitário de DT02: só a 003.
- `apps/api/.env.example` e `turbo.json` (`globalPassThroughEnv`): só a 003.
- `apps/api/package.json`: 002 instala o PGlite (dev); 003 instala `mailtrap` e `resend`. Lockfile segue DT04.
- `.docs/ARCHITECTURE.md` e `.docs/DEVELOPMENT.md`: 002 documenta a estratégia de testes (PGlite e `page.route`); 003 documenta Mailtrap, Resend e como enviar e-mail. Cada uma acrescenta a própria seção, sem reescrever as existentes.
- `.docs/BUSINESS.md` (glossário): só a 002.
- `apps/app/src/lib/` e `apps/app/src/hooks/`: só a 002.

Onda 5 (007, 008 e 010 em paralelo):

- `apps/api/src/modules/auth/auth.module.ts`: cada spec acrescenta os próprios controllers e providers. Conflito de linhas resolvido na integração.
- `apps/api/src/modules/auth/interface/http/`: um controller novo por spec (DT01), sem editar os existentes.
- Header do layout de `/app`: só a 007.
- `/auth/sign-in`: 008 acrescenta o link "Forgot password?" abaixo do campo Password; 010 acrescenta o link "Resend confirmation email" no aviso de conta não confirmada. Pontos diferentes da página.
- `/auth/confirm-account` (estado de link inválido): só a 010.
- `apps/app/src/routeTree.gen.ts`: segue DT04.

## Progresso

| Spec                      | Onda | Fase      | CAs | QA     | Commit    | Merge     | Observações                                                                                      |
| ------------------------- | ---- | --------- | --- | ------ | --------- | --------- | ------------------------------------------------------------------------------------------------ |
| `002-auth-base`           | 1    | integrada | 8/8 | 6/6 ok | `421e33a` | `7bd1a6e` | Não conseguiu gravar o progresso fora da worktree (isolamento).                                  |
| `003-email-service`       | 1    | integrada | 8/8 | 6/6 ok | `28221ea` | `982986c` | Entregou o `DeferredTasks` (DT02). Conflito em `app.module.ts` resolvido na integração.          |
| `004-sign-up`             | 2    | integrada | 8/8 | 6/6 ok | `d9642f9` | `77faffb` | Criou erro de validação (RN10), política de senha e layout público, reutilizados por 005 a 010.  |
| `005-confirm-account`     | 3    | integrada | 8/8 | 6/6 ok | `9241dd3` | `55267e6` | Concorrência do consumo de token não exercitada entre conexões no PGlite (registrado no plano).  |
| `006-sign-in`             | 4    | integrada | 8/8 | 6/6 ok | `cf5ce87` | `424326e` | Criou `redirectIfSignedIn`, `requireSession` e `mockSignedIn` para os E2E.                       |
| `007-sign-out`            | 5    | integrada | 8/8 | 6/6 ok | `d51f634` | `a256a0b` | Guard passou a expor a sessão atual (`@CurrentSession()`).                                       |
| `008-forgot-password`     | 5    | integrada | 8/8 | 6/6 ok | `4713ec3` | `54f61c7` | Interrompida por limite de uso da API depois do commit; retomada só para o push.                 |
| `010-resend-confirmation` | 5    | integrada | 8/8 | 6/6 ok | `91fd188` | `be5e62a` | Conflitos em `auth.module.ts`, `sign-in-page.tsx` e `routeTree.gen.ts` resolvidos na integração. |
| `009-reset-password`      | 6    | integrada | 8/8 | 6/6 ok | `c539672` | `8331c91` | Sem conflitos.                                                                                   |

Correções do orquestrador no branch de integração: `5c93f65` (ignora `.claude/worktrees/`) e `9b16ec4` (limita os workers do Vitest a 33% dos núcleos; sem isso, a suíte combinada estourava os timeouts por saturação de CPU).

QA final no branch de integração (`8331c91`): format, lint, check-types e build ok; `test` com 258 testes na API e 131 no APP, estável em 4 rodadas seguidas; `test:e2e` com 72 testes.

## Riscos

- **Pouco paralelismo.** A cadeia 004 → 005 → 006 é sequencial: das 6 ondas, só a 1 e a 5 rodam specs em paralelo. O ganho de tempo vem principalmente dessas duas ondas.
- **Conflitos na onda 1.** 002 e 003 mexem em `app.module.ts`, `package.json`, lockfile e nos mesmos documentos de `.docs/`. Mitigação: responsabilidades acima e DT04.
- **E2E concorrente.** O `test:e2e` usa a porta 5173 com `reuseExistingServer`. Mitigação: lock em `.orchestration/orchestrate-002-010/e2e.lock`; só um subagente roda E2E por vez.
- **Instalação por worktree.** Cada worktree roda `npm install` do zero, o que leva tempo e espaço em disco.
- **Credenciais de e-mail.** Os testes usam o `EmailService` falso; nenhum comando de QA precisa de credenciais do Mailtrap ou do Resend (critério CA08 da 003).
