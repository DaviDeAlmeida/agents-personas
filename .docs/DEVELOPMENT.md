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

- **Integração da API:** use `createTestApp()` (`apps/api/test/support/test-app.ts`). Ele sobe o `AppModule` real, configurado como no `main.ts`, sobre um PGlite em memória com as migrations aplicadas (`createTestDatabase()` em `test/support/test-database.ts`). Prepare os dados com `testApp.database.db` (Drizzle) e chame os endpoints com Supertest. Para endpoints privados, crie a sessão com o caso de uso `CreateSession` (`testApp.app.get(CreateSession)`) e envie `Authorization: Bearer <token>`.
- **Mudou o schema?** Gere a migration (`npm run db:generate -w api`) antes de rodar os testes: o PGlite aplica só o que está em `apps/api/drizzle/`.
- **E2E do APP:** simule a API com `page.route` no próprio teste, respondendo com o contrato do endpoint (status e corpo). Para uma página privada, grave o token antes de navegar com `page.addInitScript(() => localStorage.setItem("sessionToken", "<token>"))` e simule `GET /api/v1/auth/me`.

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
