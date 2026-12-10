# Criar conta (sign-up)

| Campo         | Valor           |
| ------------- | --------------- |
| Status        | Implementada    |
| Criada em     | 2026-12-09      |
| Atualizada em | 2026-12-10      |
| Módulos       | auth (API); APP |

## Contexto

Para usar a plataforma de experts, a pessoa precisa de uma conta. Esta spec permite criar a conta com nome, sobrenome, e-mail e senha. A conta nasce pendente de confirmação e a pessoa recebe um e-mail com o link de confirmação, que é tratado por `005-confirm-account`.

## Objetivo

Uma pessoa sem conta preenche o formulário em `/auth/sign-up` e recebe o e-mail de confirmação. Saberemos que funcionou quando:

- A conta é criada com `email_confirmed_at` nulo e senha só como hash bcrypt.
- O e-mail `account-confirmation` é enviado com um link `APP_URL/auth/confirm-account?token=<token>` válido por 24 h.
- A resposta da API é a mesma exista ou não uma conta com o e-mail.

## Escopo

### Dentro

- Tabela `user_tokens` (tokens de uso único por finalidade), usada também por `008-forgot-password` e `010-resend-confirmation`.
- Caso de uso `IssueAccountConfirmation`: gera o token de confirmação e envia o e-mail `account-confirmation`. Reutilizado por `010-resend-confirmation`.
- Caso de uso `SignUp` e endpoint `POST /api/v1/auth/sign-up` (`@Public()`).
- E-mails `account-confirmation` e `sign-up-attempt`.
- Política de senha (RN04) num único módulo por app, reutilizado por `009-reset-password`.
- Formato padrão de erro de validação (RN10), reutilizado pelos demais endpoints de auth.
- Layout público de `/auth/*` e a página `/auth/sign-up`.
- Instalar bcrypt, Zod (API e APP), React Hook Form e os componentes do shadcn/ui necessários (form/field, input, button, label, card).

### Fora

- Confirmar a conta e criar a sessão: coberto por `005-confirm-account`.
- Reenviar a confirmação por pedido da pessoa: coberto por `010-resend-confirmation`.
- Link "Already have an account? Sign in" e página de sign-in: cobertos por `006-sign-in`.
- Login social, captcha e aceite de termos: fora desta leva.
- Confirmação de senha no cadastro: fora (não pedida). Existe só em `009-reset-password`.
- Rate limit: fora desta leva (dívida na `.adrs/0001-own-authentication.md`).

## Atores e permissões

| Ator                   | Pode                           | Não pode                            |
| ---------------------- | ------------------------------ | ----------------------------------- |
| Visitante (sem sessão) | Criar conta em `/auth/sign-up` | Descobrir se um e-mail já tem conta |

## Fluxos

### Fluxo principal

1. O visitante abre `/auth/sign-up`.
2. Preenche First name, Last name, Email e Password e envia.
3. O APP valida os campos (RN01 a RN04) e chama `POST /api/v1/auth/sign-up`.
4. A API valida o body, normaliza o e-mail, calcula o hash bcrypt da senha e cria a conta com `email_confirmed_at` nulo.
5. A API chama `IssueAccountConfirmation`: gera o token, grava o hash em `user_tokens` com validade de 24 h e envia o e-mail `account-confirmation`.
6. A API responde 202 com a mensagem neutra.
7. O APP troca o formulário pela confirmação "Check your email", com o e-mail informado.

### Fluxos alternativos

- FA01: E-mail já pertence a uma conta confirmada → a conta não muda; a API envia ao dono o e-mail `sign-up-attempt` e responde 202 igual ao fluxo principal.
- FA02: E-mail já pertence a uma conta não confirmada → a conta não muda (nome e senha originais ficam); a API chama `IssueAccountConfirmation`, que invalida o link anterior e envia um novo `account-confirmation`; responde 202 igual ao fluxo principal.
- FA03: Campo inválido → o APP mostra o erro no campo sem chamar a API; se a API receber um body inválido, responde 400 (RN10).
- FA04: Falha no envio do e-mail → a conta continua criada e a resposta continua 202 (`003-email-service`, RN03). A pessoa pode pedir outro link em `010-resend-confirmation`.
- FA05: Falha de rede ou 5xx → o APP mantém os dados digitados e mostra "Something went wrong. Please try again."

## Regras de negócio

- RN01: First name e Last name são obrigatórios, têm espaços das pontas removidos e de 1 a 100 caracteres.
- RN02: Email é obrigatório, tem espaços das pontas removidos, é convertido para minúsculas, tem formato de e-mail válido e no máximo 254 caracteres.
- RN03: A resposta de `POST /api/v1/auth/sign-up` é sempre 202 com `{ "message": "Check your email to confirm your account." }` quando o body é válido, exista ou não uma conta com o e-mail.
- RN04: Password tem de 8 a 72 bytes em UTF-8, pelo menos uma letra maiúscula (A-Z), pelo menos um número (0-9) e pelo menos um símbolo (caractere que não é letra nem número). A senha não tem espaços removidos.
- RN05: A senha é guardada só como hash bcrypt com custo 12.
- RN06: A API calcula o hash bcrypt em todos os pedidos válidos, mesmo quando o e-mail já existe, para o tempo de resposta não revelar contas.
- RN07: O token de confirmação tem 32 bytes de `crypto.randomBytes` em base64url; `user_tokens` guarda só o SHA-256 dele, com `purpose = email_confirmation` e `expires_at` = criação + 24 h.
- RN08: Emitir um token de uma finalidade apaga os tokens não usados da mesma finalidade e da mesma conta. Só o link mais recente funciona.
- RN09: O link de confirmação é `APP_URL/auth/confirm-account?token=<token>`.
- RN10: Body inválido em qualquer endpoint de auth responde 400 com `{ "statusCode": 400, "message": "Validation failed", "errors": [{ "field": "<campo>", "message": "<mensagem en-US>" }] }`.
- RN11: O sign-up não cria sessão. A sessão nasce na confirmação (`005-confirm-account`).
- RN12: Um visitante com sessão válida ainda pode abrir `/auth/sign-up` nesta spec; o redirecionamento de quem já tem sessão é de `006-sign-in`.

## Dados

Nova tabela:

| Entidade    | Campo        | Tipo        | Obrigatório | Regras                                                    |
| ----------- | ------------ | ----------- | ----------- | --------------------------------------------------------- |
| user_tokens | `id`         | uuid        | Sim         | Chave primária, gerada pelo banco                         |
| user_tokens | `user_id`    | uuid        | Sim         | FK para `users.id`, `ON DELETE CASCADE`; indexado         |
| user_tokens | `purpose`    | enum        | Sim         | `email_confirmation` ou `password_reset`                  |
| user_tokens | `token_hash` | char(64)    | Sim         | Único; SHA-256 hex do token                               |
| user_tokens | `expires_at` | timestamptz | Sim         | 24 h para `email_confirmation`; 1 h para `password_reset` |
| user_tokens | `used_at`    | timestamptz | Não         | Preenchido quando o token é consumido                     |
| user_tokens | `created_at` | timestamptz | Sim         | Padrão `now()`                                            |

Usa `users` de `002-auth-base`. Request do endpoint:

| Campo       | Tipo   | Obrigatório | Regras |
| ----------- | ------ | ----------- | ------ |
| `firstName` | string | Sim         | RN01   |
| `lastName`  | string | Sim         | RN01   |
| `email`     | string | Sim         | RN02   |
| `password`  | string | Sim         | RN04   |

E-mails (en-US, layout base de `003-email-service`):

| Template               | Assunto                                    | Conteúdo                                                                                                                                                                                                                          |
| ---------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `account-confirmation` | "Confirm your Agents Personas account"     | Saudação com o first name, botão "Confirm account" com o link de RN09, aviso de validade de 24 h e "If you didn't create an account, you can ignore this email."                                                                  |
| `sign-up-attempt`      | "Someone tried to sign up with your email" | Saudação com o first name, aviso de que alguém tentou criar conta com este e-mail, orientação para entrar normalmente ou redefinir a senha se não lembrar dela, e "If this wasn't you, no action is needed." Sem links com token. |

## Casos de borda e erros

| Situação                                             | Comportamento esperado                                                             | Mensagem ao usuário                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| First name vazio ou só espaços                       | Erro no campo                                                                      | "First name is required."                                           |
| Last name vazio ou só espaços                        | Erro no campo                                                                      | "Last name is required."                                            |
| Nome com mais de 100 caracteres                      | Erro no campo                                                                      | "Must be 100 characters or fewer."                                  |
| E-mail vazio                                         | Erro no campo                                                                      | "Email is required."                                                |
| E-mail com formato inválido                          | Erro no campo                                                                      | "Enter a valid email address."                                      |
| Senha com menos de 8 caracteres                      | Erro no campo                                                                      | "Password must be at least 8 characters."                           |
| Senha com mais de 72 bytes                           | Erro no campo                                                                      | "Password must be 72 bytes or fewer."                               |
| Senha sem maiúscula, número ou símbolo               | Erro no campo, citando o que falta                                                 | "Password must include an uppercase letter, a number and a symbol." |
| `Ada@Example.com ` informado                         | Conta gravada com `ada@example.com`                                                | Não se aplica                                                       |
| E-mail de conta confirmada                           | FA01; resposta 202 neutra                                                          | "Check your email"                                                  |
| E-mail de conta não confirmada                       | FA02; resposta 202 neutra                                                          | "Check your email"                                                  |
| Duas requisições simultâneas com o mesmo e-mail novo | Só uma conta é criada (unique em `users.email`); a outra segue FA02 e responde 202 | "Check your email"                                                  |
| Falha do provedor de e-mail                          | FA04; resposta 202                                                                 | "Check your email"                                                  |
| Rede ou 5xx                                          | FA05                                                                               | "Something went wrong. Please try again."                           |

## Interface

Seguir `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`, com componentes do shadcn/ui.

- **Layout público de `/auth/*`:** fundo claro da paleta, card centralizado com largura máxima de 400 px e o nome "Agents Personas" acima do conteúdo, dentro de `<main>`.
- **`/auth/sign-up`:**
  - Título (`h1`): "Create your account".
  - Campos, nesta ordem, com `<label>` visível: "First name" (`autocomplete="given-name"`), "Last name" (`autocomplete="family-name"`), "Email" (`type="email"`, `autocomplete="email"`), "Password" (`type="password"`, `autocomplete="new-password"`), com o texto de ajuda "At least 8 characters, with an uppercase letter, a number and a symbol."
  - Botão "Create account".
  - Título do documento: "Create your account · Agents Personas".
- **Estados:**
  - Carregando: botão desabilitado com o texto "Creating account…" e `aria-busy`.
  - Erro de campo: mensagem abaixo do campo, ligada por `aria-describedby`, `aria-invalid` no campo e foco no primeiro campo inválido.
  - Erro geral (FA05): alerta (`role="alert"`) acima do botão, mantendo os dados.
  - Sucesso: o card troca o formulário por `h1` "Check your email" e o texto "We sent a confirmation link to <email>. The link expires in 24 hours."
  - Vazio: não se aplica.
- **Acessibilidade:** navegação por teclado na ordem dos campos, foco visível e contraste WCAG AA.
- **Responsividade:** sem rolagem horizontal em 360 px, 768 px e 1280 px; o card ocupa a largura útil no mobile.

## API e integrações

| Método | Rota                   | Descrição                                                 | Respostas                                                                           |
| ------ | ---------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| POST   | `/api/v1/auth/sign-up` | Cria a conta pendente e envia a confirmação (`@Public()`) | 202 `{ "message": "Check your email to confirm your account." }`; 400 conforme RN10 |

Integração: `EmailService` de `003-email-service` (templates `account-confirmation` e `sign-up-attempt`).

## Requisitos não funcionais

- Performance: `POST /api/v1/auth/sign-up` responde em até 1 s localmente, incluindo o hash bcrypt, sem contar a latência do provedor de e-mail.
- Segurança: RN03, RN05 a RN08. Senha e token nunca aparecem em logs ou respostas.
- Observabilidade:
  - Log `info` `auth.sign_up` com `outcome` (`created`, `existing_confirmed`, `existing_unconfirmed`) e `userId` quando houver, sem o e-mail.
  - Log `info` `auth.confirmation_issued` com `userId`.
  - Métrica contador `auth_sign_up_total` com o atributo `outcome`.
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [x] CA01: Dado um e-mail novo, quando faço `POST /api/v1/auth/sign-up` com dados válidos, então recebo 202 com a mensagem neutra, a conta existe com e-mail normalizado, `email_confirmed_at` nulo e `password_hash` bcrypt de custo 12, e o `EmailService` falso recebeu `account-confirmation` para o e-mail (Vitest + Supertest + PGlite).
- [x] CA02: Dado o e-mail `account-confirmation` enviado, quando leio o link, então ele é `APP_URL/auth/confirm-account?token=<token>` e `user_tokens` tem só o SHA-256 desse token, com `purpose = email_confirmation` e `expires_at` = criação + 24 h (Vitest + PGlite).
- [x] CA03: Dado uma conta confirmada, quando faço sign-up com o mesmo e-mail, então recebo a mesma resposta 202, a conta não muda e o `EmailService` falso recebeu `sign-up-attempt` (Vitest + Supertest + PGlite).
- [x] CA04: Dado uma conta não confirmada com um token emitido, quando faço sign-up com o mesmo e-mail, então recebo 202, nome e senha não mudam, o token anterior foi apagado e um novo `account-confirmation` foi enviado (Vitest + Supertest + PGlite).
- [x] CA05: Dado bodies inválidos (cada linha de validação da tabela de casos de borda), quando faço o `POST`, então recebo 400 no formato de RN10 com o campo e a mensagem correspondentes (Vitest + Supertest).
- [x] CA06: Dado o `EmailService` falhando, quando faço sign-up com e-mail novo, então recebo 202 e a conta foi criada (Vitest + Supertest + PGlite).
- [x] CA07: Dado a página `/auth/sign-up`, quando envio o formulário vazio ou com senha fraca, então vejo as mensagens de erro nos campos e nenhuma requisição é feita; e quando envio dados válidos com a API simulada respondendo 202, então vejo "Check your email" com o e-mail informado (Vitest + Testing Library e Playwright com `page.route`).
- [x] CA08: Dado larguras de 360 px, 768 px e 1280 px, quando abro `/auth/sign-up`, então não há rolagem horizontal e o formulário é operável só pelo teclado; e os comandos de `.docs/QA.md` passam (Playwright).

## Questões em aberto

Nenhuma.

## Referências

- `.specs/001-platform-conventions.md`: rotas `/auth/*`, `/api/v1`, `APP_URL` e convenção en-US.
- `.specs/002-auth-base.md`: tabela `users`, regras de segurança e guard com `@Public()`.
- `.specs/003-email-service.md`: `EmailService`, layout base e comportamento em falha.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`: layout, paleta e componentes.
- Specs que dependem desta: `005-confirm-account`, `010-resend-confirmation`.
