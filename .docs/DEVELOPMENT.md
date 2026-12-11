# Desenvolvimento

Regras aplicadas sempre que qualquer código for criado, alterado ou corrigido.

## Princípios

- **Clean Code** e **SOLID**.
- **DRY sem abstração prematura (WET):** duplicar uma lógica uma vez é aceitável; na terceira ocorrência, extraia para uma abstração compartilhada.
- **TDD:** escreva o teste antes da implementação.

## Idioma

O produto é escrito em **inglês (en-US)**; a documentação do projeto, em **português (pt-BR)**.

| Em en-US                                        | Em pt-BR                   |
| ----------------------------------------------- | -------------------------- |
| Código, identificadores e nomes de arquivos     | `.docs/`                   |
| Rotas do APP (ex.: `/auth/sign-in`) e endpoints | `.specs/` e `.plans/`      |
| Textos da interface e títulos de página         | `.adrs/`                   |
| Mensagens de erro da API                        | Skills (`.agents/skills/`) |
| E-mails enviados às pessoas usuárias            |                            |
| Logs, nomes de testes e mensagens de commit     |                            |

O documento HTML do APP declara `lang="en"`.

## Versionamento da API

- Todo endpoint fica sob o prefixo global `/api/v1`.
- Endpoints de um domínio ficam em `/api/v1/<dominio>/*` (ex.: `/api/v1/auth/sign-in`).
- Uma nova versão (`/api/v2`) só é criada para mudança incompatível de contrato.
- O contrato da API vale só sob o prefixo: rotas inexistentes em `/api/v1/*` respondem 404 em JSON; fora do prefixo não há rotas.

## Organização: vertical slices

A aplicação é dividida por **domínio**, e cada domínio é um módulo: `experts`, `connectors`, `accounts` etc.

```
src/modules/
  <dominio>/
    domain/
    application/
    infrastructure/
    interface/
  shared/
```

- Código de um domínio fica dentro do seu módulo.
- Arquivos e lógica usados por mais de um módulo ficam em `src/modules/shared`.

## Camadas

| Camada           | Responsabilidade                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`         | Entidades, regras de negócio e interfaces (contratos) de repositórios e serviços. Não depende de nenhuma outra camada nem de frameworks. |
| `application`    | Casos de uso que orquestram o domínio.                                                                                                   |
| `infrastructure` | Implementações concretas: repositórios (Drizzle), serviços externos, eventos, mensageria, filas.                                         |
| `interface`      | Entrada e saída HTTP: endpoints, requests, handlers.                                                                                     |

As dependências apontam para dentro: `interface` → `application` → `domain`. `infrastructure` implementa os contratos do `domain`.

## Testes

Toda mudança termina com testes que cobrem os comportamentos alterados:

- **Unitários e de integração:** Vitest. Rotas HTTP da API com Supertest.
- **End-to-end:** Playwright.

## Testes com banco e com a API

Estratégia descrita em [ARCHITECTURE.md](./ARCHITECTURE.md#estratégia-de-testes).

- **Integração da API:** use `createTestApp()` (`apps/api/test/support/test-app.ts`). Ele sobe o `AppModule` real, configurado como no `main.ts`, sobre um PGlite em memória com as migrations aplicadas (`createTestDatabase()` em `test/support/test-database.ts`). Prepare os dados com `testApp.database.db` (Drizzle) e chame os endpoints com Supertest. O `EmailService` já vem trocado pelo `InMemoryEmailService`, exposto em `testApp.email`. Para endpoints privados, crie a sessão com o caso de uso `CreateSession` (`testApp.app.get(CreateSession)`) e envie `Authorization: Bearer <token>`.
- **Mudou o schema?** Gere a migration (`npm run db:generate -w api`) antes de rodar os testes: o PGlite aplica só o que está em `apps/api/drizzle/`.
- **E2E do APP:** simule a API com `page.route` no próprio teste, respondendo com o contrato do endpoint (status e corpo). Toda página de `/app/*` exige sessão: antes de navegar, chame `mockSignedIn(page)` (`apps/app/e2e/support/session.ts`), que grava o token com `page.addInitScript` e responde `GET /api/v1/auth/me` com 200.
- **Testes do APP (Testing Library):** renderize o APP inteiro com `renderApp(path, { strict? })` (`apps/app/src/test/render-app.tsx`), que cria o `QueryClient` sem retries, o router com memory history e devolve `{ router, queryClient, history }`. Simule a API com `vi.stubGlobal("fetch", ...)` e `jsonResponse(status, body)`. Para `/app/*`, grave um token com `setSessionToken` e responda `/auth/me`.

## Observabilidade (o11y)

- Usamos **Grafana (stack LGTM)** para logs, métricas e traces.
- Desde o primeiro dia, todo fluxo novo deve ter logs estruturados integrados à observabilidade.

## E-mail

Provedores e variáveis em [ARCHITECTURE.md](./ARCHITECTURE.md#e-mail). Para enviar e-mail a partir de um módulo:

1. Importe o `EmailModule` (`src/modules/shared/infrastructure/email/email.module.ts`) no módulo e injete o contrato `EmailService` (`src/modules/shared/domain/email-service.ts`) no caso de uso. Nunca importe o SDK do Mailtrap ou do Resend fora de `shared/infrastructure/email/`.
2. Monte o conteúdo com `renderEmailLayout({ heading, paragraphs, action?, footer? })` (`shared/infrastructure/email/email-layout.ts`), que devolve `{ html, text }` com os valores já escapados. Passe os valores crus: não escape antes. Textos em en-US.
3. Chame `send({ to, subject, html, text, template })`, com `template` em kebab-case (ex.: `account-confirmation`). O `send` nunca lança: devolve `{ ok: true, messageId }` ou `{ ok: false, error }`, e o caso de uso decide como seguir.

```ts
const { html, text } = renderEmailLayout({
  heading: "Confirm your account",
  paragraphs: [`Hi ${user.name}, confirm your email to start using Agents Personas.`],
  action: { label: "Confirm account", url: confirmationUrl },
});
const result = await this.email.send({
  to: user.email,
  subject: "Confirm your account",
  html,
  text,
  template: "account-confirmation",
});
```

O `EmailService` já registra os logs `email.sent` e `email.failed` (só com o domínio do destinatário) e o span `email.send`; não logue o endereço, o corpo nem tokens no caso de uso.

**Testes:** substitua o provedor pelo falso em memória, que guarda as mensagens para inspeção e não usa rede:

```ts
const email = new InMemoryEmailService(); // src/modules/shared/testing/
Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(EmailService)
  .useValue(email);
// ...
expect(email.lastSentTo("ada@example.com")?.template).toBe("account-confirmation");
email.failNextSend("Provider unavailable"); // simula falha do provedor
```

## Execução depois da resposta

Para trabalho que não deve atrasar nem influenciar a resposta HTTP (ex.: emitir um token e enviar o e-mail sem revelar pelo tempo de resposta se a conta existe), injete o contrato `DeferredTasks` (`src/modules/shared/domain/deferred-tasks.ts`). O `DeferredTasksModule` é global (importado pelo `SharedModule`), então não precisa ser importado no módulo.

```ts
this.deferredTasks.schedule("send-password-reset-email", async () => {
  await this.issuePasswordReset.execute(email);
});
return; // a resposta sai sem esperar a tarefa
```

- `schedule(name, task)` volta na hora e nunca lança. A tarefa começa depois que o handler devolveu e a resposta foi escrita.
- Erro da tarefa (exceção ou rejeição) vira o log `deferred_task.failed` com `task` e `error` e não afeta a requisição nem o processo. Não coloque dados pessoais na mensagem de erro.
- `settle()` espera todas as tarefas pendentes, inclusive as agendadas por outras tarefas. A API também espera as pendentes ao desligar.

**Testes:** use `settle()` antes de verificar os efeitos da tarefa. Com a implementação real (`app.get(DeferredTasks)`), as tarefas rodam sozinhas; com `ManualDeferredTasks` (`src/modules/shared/testing/`), só rodam quando o teste chama `settle()`, o que permite verificar a resposta antes de qualquer efeito:

```ts
const deferredTasks = new ManualDeferredTasks();
Test.createTestingModule({ imports: [AppModule] })
  .overrideProvider(DeferredTasks)
  .useValue(deferredTasks);
// ... requisição, asserções sobre a resposta
expect(deferredTasks.pendingCount).toBe(1);
await deferredTasks.settle();
// ... asserções sobre o e-mail enviado; falhas ficam em deferredTasks.failures
```

Nos testes de integração, passe-o ao `createTestApp({ deferredTasks })` (ex.: `test/auth/forgot-password.test.ts`).

## Formulários e validação

### API: erro de validação padrão

Todo body inválido responde 400 neste formato, com o primeiro erro de cada campo, na ordem do schema:

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "errors": [{ "field": "email", "message": "Enter a valid email address." }]
}
```

- Valide o body com um schema Zod e o `ZodValidationPipe` (`src/modules/shared/interface/http/zod-validation.pipe.ts`): `@Body(new ZodValidationPipe(schema)) body: z.output<typeof schema>`. O controller recebe o valor já transformado (ex.: e-mail normalizado).
- Para uma regra que o schema não cobre, lance `ValidationFailedException([{ field, message }])` (`shared/interface/http/validation-failed.exception.ts`).
- Mensagens em en-US, escritas para pessoas.

### Campos de autenticação

As regras de nome (RN01), e-mail (RN02) e senha (RN04) de `004-sign-up` existem uma vez em cada app, com as mesmas mensagens:

| Regra                                                      | API                                                                             | APP                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------- |
| Nome e e-mail                                              | `src/modules/auth/domain/account-rules.ts` (`normalizeEmail`, `emailError` ...) | `src/lib/auth-fields.ts`                           |
| Política de senha                                          | `src/modules/auth/domain/password-policy.ts` (`passwordPolicyError`)            | `src/lib/password-policy.ts` (com `PASSWORD_HINT`) |
| Campos Zod (`nameField`, `emailField`, `newPasswordField`) | `src/modules/auth/interface/http/auth-request-fields.ts`                        | `src/lib/auth-fields.ts`                           |

Monte o schema de cada endpoint ou formulário com esses campos, ex.: `z.object({ email: emailField(), password: newPasswordField() })`. Senha de conta existente (sign-in) usa `currentPasswordField()`: só presença ("Password is required.") e até 72 bytes, sem a política de força. Mudou uma regra? Mude nos dois apps.

### APP: formulários

- React Hook Form com `zodResolver(schema)` e `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`. O React Hook Form já foca o primeiro campo inválido no envio.
- Cada campo de texto usa o `FormTextField` (`src/components/form-text-field.tsx`): label visível, texto de ajuda e erro abaixo do campo, ligados por `aria-describedby`, e `aria-invalid`. Espalhe o `register(name)` nele.
- Erro 400 da API: `getValidationErrors(error)` (`src/lib/validation-error.ts`) devolve os `{ field, message }`; mostre-os com `setError(field, { type: "server", message }, { shouldFocus: index === 0 })`.
- Rede ou 5xx: `setError("root.server", ...)` e um `Alert` do shadcn (`role="alert"`) acima do botão, mantendo os dados digitados. Texto: "Something went wrong. Please try again."
- Carregando: botão desabilitado, com `aria-busy` e o texto da ação no gerúndio terminado em `…`.

### APP: páginas públicas de `/auth/*`

A rota de layout `src/routes/auth/route.tsx` usa o `AuthLayout` (`src/components/auth-layout.tsx`): o nome "Agents Personas" acima de um `Card` centralizado de até 400 px, dentro de `<main>`. Uma página nova em `/auth/<nome>` é só um arquivo em `src/routes/auth/` cujo componente renderiza o conteúdo do card (`CardHeader` com o `h1`, `CardContent` com o formulário). O título do documento vem de `useDocumentTitle("<título>")` (`src/hooks/use-document-title.ts`), que gera `"<título> · Agents Personas"`.

## Sessão e links de uso único

- **API, resposta que abre sessão:** endpoints que criam sessão (confirm-account, sign-in) chamam `CreateSession` e devolvem `SessionResponse` (`{ sessionToken, user: { id, firstName, lastName, email } }`), montado por `toSessionResponse` (`src/modules/auth/interface/http/session-response.ts`).
- **API, sessão atual:** em endpoints privados, `@CurrentUser()` entrega a conta da sessão; `@CurrentSession()` (`auth/interface/http/current-session.decorator.ts`) entrega `{ sessionId, account }`, para casos de uso que agem sobre a própria sessão do token (ex.: sign-out revoga só ela com `SessionRepository.revoke`).
- **API, link inválido:** todo token de uso único recusado (desconhecido, usado, expirado ou de outra finalidade) responde com `InvalidLinkException` (`auth/interface/http/invalid-link.exception.ts`): 400 `{ "statusCode": 400, "message": "Invalid or expired link" }`, sem o motivo. O motivo (`unknown`, `used`, `expired`) vem de `userTokenRejection` (`auth/domain/user-token.ts`) e só vai para o log.
- **API, consumo do token:** o token é consumido por um `UPDATE` condicional (`used_at IS NULL AND expires_at > now`) na mesma transação do efeito (ex.: `UserTokenRepository.consumeEmailConfirmation` e `consumePasswordReset`), para que duas requisições simultâneas nunca usem o mesmo link. No body, valide o token com `linkTokenField()` (`auth/interface/http/auth-request-fields.ts`).
- **APP, página aberta por um link do e-mail:** use `validateSearch: linkTokenSearchSchema` (`src/lib/link-token-search.ts`) na rota. Ele entrega `token` como string, inclusive quando só tem dígitos (o router faz `JSON.parse` dos search params), ou `undefined`, e a página mostra o estado de link inválido (ex.: `/auth/confirm-account` e `/auth/reset-password`).
- **APP, iniciar a sessão:** `useStartSession()` (`src/hooks/use-start-session.ts`) recebe o `SessionResponse`, grava o `sessionToken` (substituindo o anterior), põe o `user` no cache `["auth","me"]` e navega para `/app` com `replace: true`.
- **API, senha:** compare com `PasswordHasher.verify(password, hash | null)`. Sem conta, passe `null`: a implementação compara com um hash bcrypt fixo de custo 12 e devolve `false`, para o tempo de resposta não revelar contas. `CreateSession` registra `session.revoked` para a sessão substituída.
- **APP, contexto do router:** `createAppRouter({ queryClient, history? })` põe o `QueryClient` no contexto das rotas (`RouterContext`, `src/lib/route-guards.ts`), e `App` recebe `router` e `queryClient`.
- **APP, área privada (`/app/*`):** o `beforeLoad` de `src/routes/app/route.tsx` é `requireSession` (`src/lib/route-guards.ts`). Sem token, vai para `/auth/sign-in` sem chamar a API; com o cache `["auth","me"]` preenchido, passa sem chamar a API; senão chama `/auth/me` e, em 401, vai para `/auth/sign-in` (com `replace`). Enquanto verifica, mostra `SessionCheckPending`; em rede ou 5xx, `SessionCheckError` com "Try again" (`src/components/session-check.tsx`). Rotas novas em `src/routes/app/` já ficam protegidas.
- **APP, 401 dentro de `/app/*`:** o `api-client` remove o token e avisa os ouvintes de `onUnauthorized(listener)`. O `AppLayout` usa `useLeaveOnUnauthorized()`, que limpa o cache `["auth","me"]` e leva a `/auth/sign-in`. Para encerrar a sessão de propósito, use `useSignOut()` (`src/hooks/use-sign-out.ts`), o botão "Sign out" do header: chama `POST /auth/sign-out` e, qualquer que seja a resposta, remove o token, limpa todo o cache (`queryClient.clear()`) e leva a `/auth/sign-in` com `replace`.
- **APP, página pública que quem tem sessão não vê:** use `beforeLoad: redirectIfSignedIn` (`src/lib/route-guards.ts`) na rota da página, ex.: `createFileRoute("/auth/forgot-password")({ beforeLoad: redirectIfSignedIn, component: ... })`. Com sessão válida, leva a `/app` com `replace`; sem token, com 401 ou com erro, abre a página. Não fica no layout de `/auth/*`, porque `/auth/confirm-account` funciona com sessão. Hoje é usado em `/auth/sign-in` e `/auth/sign-up`.
- **APP, links de texto:** `TextLink` (`src/components/text-link.tsx`) é o `Link` do router com o estilo dos links das páginas públicas.
- **APP, página que chama a API ao abrir:** dispare a mutation num `useEffect` protegido por um `useRef`, para uma única chamada por carregamento mesmo com o `StrictMode` (ex.: `src/components/confirm-account-page.tsx`).

## Acessibilidade (a11y)

- Todos os componentes e telas devem ser acessíveis: HTML semântico, navegação por teclado, foco visível, labels e contraste adequado.

## Responsividade

- Todos os componentes e telas devem funcionar em desktop, tablet e mobile.

## Mensagens de commit

Use o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/): `<tipo>(<escopo opcional>): <descrição>`. O hook `commit-msg` roda o commitlint (`@commitlint/config-conventional`) e recusa o commit se a mensagem não seguir o padrão.

- **Tipos aceitos:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` e `revert`.
- **Escopo:** opcional. Use o app, pacote ou módulo afetado, em minúsculas, como `api`, `app`, `ui` ou `experts`.
- **Descrição:** não pode começar com maiúscula nem terminar com ponto. O cabeçalho inteiro tem no máximo 100 caracteres. Escreva no imperativo.
- **Mudança incompatível:** marque com `!` depois do tipo ou do escopo (`feat(api)!: ...`) ou com um rodapé `BREAKING CHANGE: ...`.

Exemplos: `feat(api): add experts endpoint`, `fix(app): keep header visible on mobile`, `docs: update QA steps`.

Para validar uma mensagem sem commitar, rode `echo "feat: minha mensagem" | npx commitlint`.
