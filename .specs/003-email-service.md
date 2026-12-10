# Serviço de e-mail (Mailtrap fora de produção, Resend em produção)

| Campo         | Valor        |
| ------------- | ------------ |
| Status        | Implementada |
| Criada em     | 2026-12-09   |
| Atualizada em | 2026-12-10   |
| Módulos       | shared (API) |

## Contexto

As specs de autenticação enviam e-mails transacionais: confirmação de conta (004 e 010), nova sessão (006), link de redefinição de senha (008) e senha redefinida (009). Fora de produção os e-mails devem cair no sandbox do Mailtrap, para nunca chegarem a pessoas reais. Em produção devem sair pelo Resend. Quem envia não deve saber qual provedor está ativo: a escolha fica abstraída no `EmailService`.

## Objetivo

Oferecer um contrato único de envio de e-mail aos módulos da API. Saberemos que funcionou quando:

- Com `NODE_ENV=production`, o `EmailService` envia pelo Resend; com qualquer outro valor, envia pelo sandbox do Mailtrap.
- Uma falha do provedor gera log de erro e devolve falha a quem chamou, sem lançar exceção.
- Os testes automatizados usam um `EmailService` falso em memória, sem rede.

## Escopo

### Dentro

- Contrato `EmailService` em `apps/api/src/modules/shared/domain/`.
- Implementações em `apps/api/src/modules/shared/infrastructure/email/`: provedor Mailtrap (SDK `mailtrap`, modo sandbox), provedor Resend (SDK `resend`) e o `EmailService` que escolhe o provedor.
- `EmailModule` do NestJS que exporta o `EmailService`.
- `EmailService` falso em memória para os testes, que guarda as mensagens enviadas para inspeção.
- Layout base de e-mail (HTML + texto puro) reutilizado pelos templates das próximas specs, com escape de HTML nos valores interpolados.
- Validação das variáveis de ambiente do provedor ativo na inicialização da API.
- Variáveis novas no `.env.example` da API e no `globalPassThroughEnv` do `turbo.json`.
- Documentar em `.docs/ARCHITECTURE.md` o Mailtrap e o Resend na stack e em `.docs/DEVELOPMENT.md` como enviar e-mail por um módulo.
- Utilitário de execução depois da resposta (DT02 do plano `orchestrate-002-010`): contrato `DeferredTasks` em `apps/api/src/modules/shared/domain/`, implementação no `DeferredTasksModule` global, que agenda uma tarefa para depois do envio da resposta HTTP e registra erro em log (`deferred_task.failed`) sem derrubar a requisição nem o processo, e o falso `ManualDeferredTasks` para os testes. `settle()` aguarda as tarefas pendentes. Usado pelas specs 008 e 010; uso documentado em `.docs/DEVELOPMENT.md`.

### Fora

- Conteúdo de cada e-mail: coberto pela spec que o envia (`004-sign-up`, `006-sign-in`, `008-forgot-password`, `009-reset-password`, `010-resend-confirmation`).
- Fila, reenvio automático ou agendamento: fora desta leva. O envio é feito no mesmo processo da requisição (dentro dela ou, com `DeferredTasks`, logo depois da resposta), sem fila persistente.
- Anexos, cópias (cc/bcc) e e-mails de marketing: fora desta leva.
- Webhooks de entrega dos provedores: fora desta leva.
- Configuração de domínio no Resend: tarefa de infra, fora desta leva.

## Atores e permissões

| Ator                  | Pode                                         | Não pode                                     |
| --------------------- | -------------------------------------------- | -------------------------------------------- |
| Módulos da API        | Enviar e-mail pelo contrato `EmailService`   | Chamar o SDK do Mailtrap ou do Resend direto |
| Pessoa desenvolvedora | Ver os e-mails de dev no sandbox do Mailtrap | Não se aplica                                |

## Fluxos

### Fluxo principal

1. Um caso de uso chama `EmailService.send({ to, subject, html, text, template })`.
2. O `EmailService` repassa a mensagem ao provedor ativo, com o remetente `EMAIL_FROM`.
3. O provedor aceita a mensagem e devolve um id.
4. O `EmailService` registra o log `email.sent` e devolve `{ ok: true, messageId }`.

### Fluxos alternativos

- FA01: O provedor recusa a mensagem ou está fora do ar → o `EmailService` registra o log `email.failed` e devolve `{ ok: false, error }`, sem lançar exceção. O caso de uso segue o próprio fluxo.
- FA02: A API inicia sem uma variável obrigatória do provedor ativo → a API não sobe e o erro cita o nome da variável ausente.
- FA03: Testes automatizados → o `EmailModule` é substituído pelo `EmailService` falso em memória, sem chamada de rede.

## Regras de negócio

- RN01: Com `NODE_ENV=production`, o provedor é o Resend. Com qualquer outro valor (ou sem valor), o provedor é o Mailtrap em modo sandbox (`sandbox: true` e `sandboxId`).
- RN02: Módulos de domínio dependem só do contrato `EmailService`, nunca dos SDKs.
- RN03: `send` nunca lança exceção por falha do provedor. Devolve `{ ok: true, messageId }` ou `{ ok: false, error }`.
- RN04: Toda mensagem tem `to`, `subject`, `html`, `text` e `template` (nome do template, ex.: `account-confirmation`). O remetente é sempre `EMAIL_FROM`.
- RN05: Valores interpolados no HTML são escapados pelo layout base.
- RN06: A API valida na inicialização as variáveis do provedor ativo: `RESEND_API_KEY` para o Resend; `MAILTRAP_API_TOKEN` e `MAILTRAP_SANDBOX_ID` para o Mailtrap. `EMAIL_FROM` é obrigatória nos dois.
- RN07: Logs de e-mail nunca trazem o endereço completo do destinatário, o corpo do e-mail nem tokens. Trazem só o domínio do destinatário.
- RN08: Textos dos e-mails seguem a convenção en-US (`001-platform-conventions`).

## Dados

Não se aplica: esta spec não cria entidades nem migrations.

Variáveis de ambiente da API:

| Variável              | Obrigatória quando        | Exemplo local                                    |
| --------------------- | ------------------------- | ------------------------------------------------ |
| `EMAIL_FROM`          | Sempre                    | `Agents Personas <no-reply@agents-personas.dev>` |
| `MAILTRAP_API_TOKEN`  | `NODE_ENV` ≠ `production` | Token do Mailtrap (não versionado)               |
| `MAILTRAP_SANDBOX_ID` | `NODE_ENV` ≠ `production` | Id numérico do sandbox do Mailtrap               |
| `RESEND_API_KEY`      | `NODE_ENV` = `production` | Chave do Resend (não versionada)                 |

Contrato:

| Tipo         | Campo       | Tipo    | Obrigatório     | Regras                                   |
| ------------ | ----------- | ------- | --------------- | ---------------------------------------- |
| EmailMessage | `to`        | string  | Sim             | Um destinatário                          |
| EmailMessage | `subject`   | string  | Sim             | en-US                                    |
| EmailMessage | `html`      | string  | Sim             | Gerado pelo layout base                  |
| EmailMessage | `text`      | string  | Sim             | Versão texto puro do mesmo conteúdo      |
| EmailMessage | `template`  | string  | Sim             | kebab-case; usado em logs e métricas     |
| EmailResult  | `ok`        | boolean | Sim             |                                          |
| EmailResult  | `messageId` | string  | Quando `ok`     | Id devolvido pelo provedor               |
| EmailResult  | `error`     | string  | Quando não `ok` | Mensagem do provedor, sem dados pessoais |

## Casos de borda e erros

| Situação                                              | Comportamento esperado                        | Mensagem ao usuário |
| ----------------------------------------------------- | --------------------------------------------- | ------------------- |
| Resend devolve `error`                                | Log `email.failed`; `{ ok: false, error }`    | Não se aplica       |
| Mailtrap rejeita (`MailtrapError`) ou timeout de rede | Log `email.failed`; `{ ok: false, error }`    | Não se aplica       |
| `MAILTRAP_SANDBOX_ID` ausente fora de produção        | API não sobe; erro cita `MAILTRAP_SANDBOX_ID` | Erro no terminal    |
| `RESEND_API_KEY` ausente em produção                  | API não sobe; erro cita `RESEND_API_KEY`      | Erro no terminal    |
| `EMAIL_FROM` ausente                                  | API não sobe; erro cita `EMAIL_FROM`          | Erro no terminal    |
| Nome da pessoa com HTML (ex.: `<script>`)             | Texto aparece escapado no HTML do e-mail      | Não se aplica       |

## Interface

Não se aplica: esta spec não cria telas. O layout base de e-mail é HTML simples, com largura máxima de 600 px, texto escuro sobre fundo claro (paleta de `.docs/DESIGN.md`), botão de ação como link e o mesmo conteúdo em texto puro.

## API e integrações

Nenhum endpoint novo.

| Serviço  | Uso                                 | Integração                                                                                           |
| -------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Mailtrap | Sandbox de e-mails fora de produção | SDK `mailtrap`: `new MailtrapClient({ token, sandbox: true, sandboxId })` e `client.send(...)`       |
| Resend   | Envio real em produção              | SDK `resend`: `resend.emails.send({ from, to, subject, html, text })`, que devolve `{ data, error }` |

## Requisitos não funcionais

- Performance: o envio espera a resposta do provedor com timeout de 10 s; passado o tempo, vale FA01.
- Segurança: chaves só em variáveis de ambiente, nunca versionadas. Fora de produção nenhum e-mail sai para destinatários reais (RN01). RN05 e RN07.
- Observabilidade:
  - Log `info` `email.sent` com `provider`, `template`, `messageId` e domínio do destinatário.
  - Log `error` `email.failed` com `provider`, `template`, `error` e domínio do destinatário.
  - Span do OpenTelemetry `email.send` com os atributos `email.provider` e `email.template`.
- Acessibilidade e responsividade: o HTML do e-mail usa texto real (sem imagem de texto), contraste WCAG AA e largura fluida até 600 px.

## Critérios de aceite

- [x] CA01: Dado `NODE_ENV=production` e `RESEND_API_KEY` definida, quando o `EmailModule` inicia, então o provedor ativo é o Resend; e dado `NODE_ENV=development` com as variáveis do Mailtrap, então o provedor ativo é o Mailtrap em sandbox (Vitest).
- [x] CA02: Dado o provedor Resend com o SDK simulado, quando envio uma mensagem, então `emails.send` recebe `from` = `EMAIL_FROM`, `to`, `subject`, `html` e `text`, e o resultado é `{ ok: true, messageId }` (Vitest).
- [x] CA03: Dado o provedor Mailtrap com o SDK simulado, quando envio uma mensagem, então o cliente foi criado com `sandbox: true` e `sandboxId` = `MAILTRAP_SANDBOX_ID`, e o resultado é `{ ok: true, messageId }` (Vitest).
- [x] CA04: Dado um provedor que falha (erro devolvido ou exceção), quando envio uma mensagem, então `send` não lança, devolve `{ ok: false, error }` e registra `email.failed` sem o endereço completo do destinatário (Vitest).
- [x] CA05: Dado a falta de uma variável obrigatória do provedor ativo, quando o `EmailModule` inicia, então a inicialização falha com erro que cita o nome da variável (Vitest).
- [x] CA06: Dado o layout base, quando interpolo `<script>alert(1)</script>`, então o HTML gerado contém o texto escapado e o texto puro contém o mesmo conteúdo legível (Vitest).
- [x] CA07: Dado o `EmailService` falso em memória, quando um teste envia uma mensagem, então ela fica disponível para inspeção e nenhuma chamada de rede acontece (Vitest).
- [x] CA08: Dado o repositório com as mudanças, quando rodo os comandos de `.docs/QA.md` na raiz, então todos saem com código 0 sem credenciais do Mailtrap ou do Resend.

## Questões em aberto

Nenhuma.

## Referências

- `.specs/001-platform-conventions.md`: convenção en-US.
- `.specs/002-auth-base.md`: ADR de autenticação própria e regras de segurança.
- `.docs/ARCHITECTURE.md` e `.docs/DEVELOPMENT.md`: camadas e observabilidade.
- Documentação do SDK `mailtrap` (modo sandbox) e do SDK `resend` (`emails.send`).
- Specs que dependem desta: `004-sign-up`, `006-sign-in`, `008-forgot-password`, `009-reset-password`, `010-resend-confirmation`.
