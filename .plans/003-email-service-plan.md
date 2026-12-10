# Plano: 003-email-service

Spec: ./.specs/003-email-service.md

## Resumo do conceito

Conceito confirmado no plano de orquestração `./.plans/orchestrate-002-010-plan.md` (a spec vale como está, mais a DT02):

- Contrato único `EmailService.send({ to, subject, html, text, template })` que devolve `{ ok: true, messageId }` ou `{ ok: false, error }` e nunca lança por falha do provedor.
- Com `NODE_ENV=production` o provedor é o Resend; com qualquer outro valor, o Mailtrap em modo sandbox.
- Variáveis do provedor ativo e `EMAIL_FROM` validadas na inicialização; a API não sobe e o erro cita a variável ausente.
- Logs `email.sent` e `email.failed` só com o domínio do destinatário; span `email.send`; timeout de 10 s.
- Layout base de e-mail (HTML + texto puro) com escape de HTML.
- `EmailService` falso em memória para os testes.
- **DT02:** utilitário em `shared` que agenda uma tarefa para depois da resposta HTTP, registra erro em log sem derrubar a requisição nem o processo e é substituível nos testes, com um método que aguarda as tarefas pendentes.
- Nenhum comando de QA depende de credenciais do Mailtrap ou do Resend.

## Decisões arquiteturais

- **Contratos como classes abstratas em `shared/domain`** (`EmailService` e `DeferredTasks`). Motivo: a classe abstrata serve de token de injeção do NestJS sem `@Inject(TOKEN)` e não depende de framework. Alternativa descartada: `interface` + `Symbol`, que obriga `@Inject` em cada consumidor.
- **Provedor como porta interna da infraestrutura** (`EmailProvider` com `name` e `send` que lança em falha). O `ProviderEmailService` concentra o que é comum: remetente, timeout de 10 s, log, span e conversão de erro em `{ ok: false }`. Os provedores ficam finos (só tradução para o SDK). Alternativa descartada: cada provedor tratar log e erro, o que duplicaria a lógica.
- **Configuração lida por função pura** `loadEmailConfig(env)`, chamada pela factory do `EmailModule`. Falha com `Missing required environment variable: <NOME>` (e valor inválido de `MAILTRAP_SANDBOX_ID` também cita a variável). Motivo: testável sem Nest e falha na inicialização (FA02).
- **`EMAIL_FROM` no formato `Name <email>`** é usado direto no Resend e convertido para `{ name, email }` no Mailtrap, que exige objeto. O `template` vai como `category` no Mailtrap.
- **Testes sem credenciais (CA08):** o `vitest.config.ts` da API define valores fictícios de `EMAIL_FROM`, `MAILTRAP_API_TOKEN` e `MAILTRAP_SANDBOX_ID`, para que qualquer teste que suba o `AppModule` (inclusive os da 002) inicie. Testes que enviam e-mail substituem o `EmailService` pelo falso (`overrideProvider(EmailService).useValue(new InMemoryEmailService())`). Alternativa descartada: usar o falso automaticamente com `NODE_ENV=test`, que contraria RN01.
- **DT02 com `setImmediate`:** `DeferredTasks.schedule(name, task)` agenda a tarefa com `setImmediate`, que roda depois que o handler devolveu e o NestJS escreveu a resposta (a escrita acontece na cadeia de microtasks, antes da fase de check do event loop). A resposta nunca espera a tarefa. Erros (síncronos ou rejeições) viram log `deferred_task.failed` e nunca chegam ao processo. A implementação guarda as tarefas pendentes, expõe `settle()` para aguardá-las e as aguarda no `onApplicationShutdown`. Para testes há `ManualDeferredTasks`, que só roda as tarefas quando o teste chama `runPending()`, permitindo afirmar que a resposta saiu antes. Alternativa descartada: `AsyncLocalStorage` + `res.on("finish")`, mais acoplado ao Express e com casos de `close` sem `finish`, sem ganho para o objetivo (não atrasar a resposta).
- **`DeferredTasksModule` global**, importado pelo `SharedModule`, para que o `auth` (008 e 010) injete `DeferredTasks` sem mexer no `app.module.ts`. O `EmailModule` não é global: quem envia e-mail importa `EmailModule`.
- **Fakes em `src/modules/shared/testing/`**, importáveis por testes de qualquer módulo.
- **Build sem testes (decisão da implementação):** os testes ficam ao lado do código (`src/**/*.test.ts`, já previsto no `vitest.config.ts`), e o `tsconfig.build.json` passou a excluir `src/**/*.test.ts` e `src/**/testing/**`, que quebravam o `build` (sem tipos do Vitest) e não devem ir para o `dist`. O `check-types` e o lint continuam cobrindo esses arquivos.
- **Logs com o `Logger` do `@nestjs/common`** com objeto (`{ msg: "email.sent", ... }`): o `nestjs-pino` transforma em campos estruturados.
- **Span com `@opentelemetry/api`** (`trace.getTracer("api").startActiveSpan("email.send")`): sem SDK registrado é no-op, então não afeta os testes.

## Módulos e camadas afetados

- `apps/api/src/modules/shared/domain/`: `email-service.ts` (contrato e tipos), `deferred-tasks.ts` (contrato).
- `apps/api/src/modules/shared/infrastructure/email/`: `email-config.ts`, `email-provider.ts`, `mailtrap-email-provider.ts`, `resend-email-provider.ts`, `provider-email-service.ts`, `email-layout.ts`, `email.module.ts`.
- `apps/api/src/modules/shared/infrastructure/deferred-tasks/`: `immediate-deferred-tasks.ts`, `deferred-tasks.module.ts`.
- `apps/api/src/modules/shared/testing/`: `in-memory-email-service.ts`, `manual-deferred-tasks.ts`.
- `apps/api/src/modules/shared/shared.module.ts` (importa `DeferredTasksModule`) e `apps/api/src/app.module.ts` (importa `EmailModule`).
- `apps/api/vitest.config.ts`, `apps/api/.env.example`, `turbo.json`.
- `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md`, `.specs/003-email-service.md`.

## Bibliotecas a instalar

- `mailtrap` 6.3.0: SDK do Mailtrap (sandbox fora de produção).
- `resend` 6.43.1: SDK do Resend (produção).
- `@opentelemetry/api` 1.10.0: span `email.send` (já vinha como dependência transitiva; passa a ser direta).

## Tarefas

- [x] 1. Layout base de e-mail com escape de HTML e versão em texto puro (CA06).
- [x] 2. `loadEmailConfig`: escolha do provedor por `NODE_ENV` e erro que cita a variável ausente (CA01, CA05).
- [x] 3. `ResendEmailProvider` com o SDK simulado: `from`, `to`, `subject`, `html`, `text`; erro devolvido vira exceção (CA02).
- [x] 4. `MailtrapEmailProvider` com o SDK simulado: cliente com `sandbox: true` e `sandboxId` (CA03).
- [x] 5. `ProviderEmailService`: `{ ok, messageId }`, `email.sent`; falha, exceção e timeout de 10 s viram `{ ok: false, error }` e `email.failed` sem o endereço completo (CA02, CA03, CA04).
- [x] 6. `EmailModule`: provedor ativo por ambiente e falha de inicialização sem variável obrigatória (CA01, CA05); import no `AppModule`; valores fictícios no `vitest.config.ts`.
- [x] 7. `InMemoryEmailService` falso (CA07).
- [x] 8. DT02: `DeferredTasks`, `ImmediateDeferredTasks` (agenda depois da resposta, loga erro, `settle()`), `ManualDeferredTasks` e `DeferredTasksModule` global; teste HTTP com Supertest provando que a resposta sai antes da tarefa e que erro na tarefa não derruba a requisição.
- [x] 9. `.env.example`, `turbo.json` (`globalPassThroughEnv`), `.docs/ARCHITECTURE.md`, `.docs/DEVELOPMENT.md` e item de DT02 no **Dentro** da spec.
- [x] 10. QA completo, status da spec `Implementada`.

## Critérios de aceite

- [x] CA01: provedor ativo Resend em produção e Mailtrap sandbox fora dela.
- [x] CA02: Resend recebe `from` = `EMAIL_FROM`, `to`, `subject`, `html`, `text`; resultado `{ ok: true, messageId }`.
- [x] CA03: Mailtrap criado com `sandbox: true` e `sandboxId`; resultado `{ ok: true, messageId }`.
- [x] CA04: falha não lança, devolve `{ ok: false, error }` e loga `email.failed` sem o endereço completo.
- [x] CA05: falta de variável obrigatória falha a inicialização citando o nome.
- [x] CA06: `<script>alert(1)</script>` escapado no HTML e legível no texto.
- [x] CA07: `EmailService` falso guarda as mensagens, sem rede.
- [x] CA08: QA completo passa sem credenciais.
- [x] DT02: tarefa roda depois da resposta, erro vira log, testes aguardam as pendentes.

## Estratégia de testes

- Unitários (Vitest) nos seams: `renderEmailLayout`, `loadEmailConfig`, cada provedor com o SDK injetado como dublê (fábrica de cliente), `ProviderEmailService` com um provedor dublê, `InMemoryEmailService`, `ImmediateDeferredTasks`.
- Integração (Nest Testing + Supertest): `EmailModule` com variáveis de ambiente controladas (`vi.stubEnv`); controller de teste que agenda tarefa via `DeferredTasks`.
- E2E: não se aplica (sem UI); o `test:e2e` existente precisa continuar passando.

## Riscos

- Conflito com a 002 em `app.module.ts`, `package.json`, lockfile, `vitest.config.ts` e `.docs/`: seções próprias e mudanças mínimas.
- Testes futuros que subirem o `AppModule` e enviarem e-mail sem substituir o `EmailService` tentariam a rede com token fictício; o resultado seria `{ ok: false }`, sem quebrar. Documentado em `.docs/DEVELOPMENT.md`.
