# Reenviar confirmação de conta (resend-confirmation)

| Campo         | Valor           |
| ------------- | --------------- |
| Status        | Pronta          |
| Criada em     | 2026-12-09      |
| Atualizada em | 2026-12-09      |
| Módulos       | auth (API); APP |

## Contexto

O link de confirmação de conta (`004-sign-up`) vale 24 h e só pode ser usado uma vez. Se o link expirar, se o e-mail se perder ou se o envio falhar, a pessoa fica sem como confirmar a conta e, portanto, sem como entrar (`006-sign-in`, RN02). Esta spec permite pedir um novo link de confirmação.

## Objetivo

A pessoa informa o e-mail em `/auth/resend-confirmation` e, se houver uma conta não confirmada com ele, recebe um novo e-mail `account-confirmation`. Saberemos que funcionou quando:

- Para conta não confirmada, um novo token `email_confirmation` substitui o anterior e o e-mail é enviado.
- Para conta confirmada ou e-mail sem conta, nada é gravado nem enviado.
- A resposta da API é a mesma em todos os casos, inclusive no tempo de resposta.

## Escopo

### Dentro

- Caso de uso `ResendAccountConfirmation` e endpoint `POST /api/v1/auth/resend-confirmation` (`@Public()`), reutilizando `IssueAccountConfirmation` de `004-sign-up`.
- Página `/auth/resend-confirmation`.
- Link "Request a new link" no estado de link inválido de `/auth/confirm-account` (`005-confirm-account`).
- Link "Resend confirmation email" no aviso de conta não confirmada de `/auth/sign-in` (`006-sign-in`), que leva o e-mail digitado para o campo da nova página.

### Fora

- O conteúdo do e-mail `account-confirmation`: definido em `004-sign-up`, sem mudanças.
- Intervalo mínimo entre reenvios e rate limit: fora desta leva (dívida na `.adrs/0001-own-authentication.md`).
- Trocar o e-mail de uma conta não confirmada: fora desta leva.

## Atores e permissões

| Ator                     | Pode                                                     | Não pode                                                      |
| ------------------------ | -------------------------------------------------------- | ------------------------------------------------------------- |
| Visitante (sem sessão)   | Pedir novo link de confirmação para um e-mail            | Descobrir se o e-mail tem conta ou se a conta está confirmada |
| Pessoa com sessão válida | Não se aplica: `/auth/resend-confirmation` leva a `/app` | Não se aplica                                                 |

## Fluxos

### Fluxo principal

1. A pessoa chega a `/auth/resend-confirmation` pelo link de `/auth/confirm-account` ou de `/auth/sign-in`, ou abre a URL direto.
2. Preenche Email (já preenchido quando veio do sign-in) e envia.
3. O APP valida o campo e chama `POST /api/v1/auth/resend-confirmation`.
4. A API normaliza o e-mail e encontra uma conta com `email_confirmed_at` nulo.
5. A API responde 202 com a mensagem neutra e, depois de responder, chama `IssueAccountConfirmation`, que apaga o token anterior, grava o novo hash com validade de 24 h e envia `account-confirmation`.
6. O APP troca o formulário pela confirmação "Check your email".

### Fluxos alternativos

- FA01: E-mail sem conta → nada é gravado nem enviado; a API responde 202 igual ao fluxo principal.
- FA02: Conta já confirmada → nada é gravado nem enviado; a API responde 202 igual ao fluxo principal.
- FA03: Falha no envio do e-mail → log de erro (`003-email-service`); a resposta já foi 202.
- FA04: Campo inválido → erro no campo sem chamar a API; body inválido na API → 400 no formato de `004-sign-up`, RN10.
- FA05: Falha de rede ou 5xx → "Something went wrong. Please try again.", mantendo o e-mail.
- FA06: A pessoa abre `/auth/resend-confirmation` com sessão válida → o APP leva a `/app`.

## Regras de negócio

- RN01: Email é obrigatório e normalizado como em `004-sign-up` (RN02).
- RN02: A resposta é sempre `202 { "message": "If your account still needs confirmation, we sent a new link." }` quando o body é válido, qualquer que seja o estado da conta.
- RN03: A API responde antes de emitir o token e enviar o e-mail, para o tempo de resposta não revelar contas.
- RN04: Só contas com `email_confirmed_at` nulo recebem novo link.
- RN05: O novo link invalida o anterior (`004-sign-up`, RN08) e vale 24 h.
- RN06: O e-mail digitado em `/auth/sign-in` chega a `/auth/resend-confirmation` pelo estado de navegação do router, nunca pela URL.

## Dados

Usa `users` (`002-auth-base`) e `user_tokens` (`004-sign-up`, `purpose = email_confirmation`). Nenhuma tabela nova.

Request:

| Campo   | Tipo   | Obrigatório | Regras                         |
| ------- | ------ | ----------- | ------------------------------ |
| `email` | string | Sim         | Formato de e-mail; normalizado |

E-mail: `account-confirmation`, definido em `004-sign-up`.

## Casos de borda e erros

| Situação                            | Comportamento esperado                      | Mensagem ao usuário                        |
| ----------------------------------- | ------------------------------------------- | ------------------------------------------ |
| E-mail vazio                        | Erro no campo                               | "Email is required."                       |
| E-mail com formato inválido         | Erro no campo                               | "Enter a valid email address."             |
| E-mail sem conta                    | FA01, 202                                   | "Check your email" (mesma tela do sucesso) |
| Conta já confirmada                 | FA02, 202                                   | "Check your email" (mesma tela do sucesso) |
| Dois pedidos seguidos               | Só o link do segundo pedido funciona (RN05) | "Check your email"                         |
| Link antigo usado depois do reenvio | 400 em `005-confirm-account`                | "This link is invalid or has expired."     |
| Falha do provedor de e-mail         | FA03, 202                                   | "Check your email"                         |
| Rede ou 5xx                         | FA05                                        | "Something went wrong. Please try again."  |

## Interface

Seguir `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`, dentro do layout público de `/auth/*` (`004-sign-up`).

- **`/auth/resend-confirmation`:**
  - Título (`h1`): "Resend confirmation email". Título do documento: "Resend confirmation · Agents Personas".
  - Texto: "Enter the email you signed up with and we'll send you a new confirmation link."
  - Campo "Email" (`type="email"`, `autocomplete="email"`), com `<label>` visível.
  - Botão "Send new link".
  - Link "Back to sign in" para `/auth/sign-in`.
- **Estados:**
  - Carregando: botão desabilitado com "Sending…" e `aria-busy`.
  - Erro de campo e erro geral: iguais a `004-sign-up`.
  - Sucesso: o card troca o formulário por `h1` "Check your email" e o texto "If <email> still needs confirmation, you'll receive a new link. The link expires in 24 hours.", com o link "Back to sign in".
  - Vazio: não se aplica.
- **`/auth/confirm-account`, estado de link inválido:** acrescenta o link "Request a new link" para `/auth/resend-confirmation`, antes de "Create an account".
- **`/auth/sign-in`, aviso de conta não confirmada:** acrescenta o link "Resend confirmation email" para `/auth/resend-confirmation`, levando o e-mail digitado (RN06).
- **Acessibilidade:** foco no `h1` ao mostrar o sucesso; navegação por teclado; foco visível; contraste WCAG AA.
- **Responsividade:** sem rolagem horizontal em 360 px, 768 px e 1280 px.

## API e integrações

| Método | Rota                               | Descrição                                   | Respostas                                                                                              |
| ------ | ---------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| POST   | `/api/v1/auth/resend-confirmation` | Reenvia o link de confirmação (`@Public()`) | 202 `{ "message": "If your account still needs confirmation, we sent a new link." }`; 400 de validação |

Integração: `EmailService` de `003-email-service` (template `account-confirmation`).

## Requisitos não funcionais

- Performance: o endpoint responde em até 300 ms localmente, em todos os casos (RN03).
- Segurança: RN02 a RN05. Token nunca aparece em logs; o e-mail não aparece na URL (RN06).
- Observabilidade:
  - Log `info` `auth.confirmation_resend_requested` com `outcome` (`issued`, `already_confirmed`, `no_account`) e `userId` quando houver, sem o e-mail.
  - Log `info` `auth.confirmation_issued` (já existente em `004-sign-up`).
  - Métrica contador `auth_confirmation_resend_total` com o atributo `outcome`.
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [ ] CA01: Dado uma conta não confirmada com um token emitido, quando faço `POST /api/v1/auth/resend-confirmation` com o e-mail (com maiúsculas e espaços), então recebo 202 com a mensagem neutra, o token anterior foi apagado, existe um novo com validade de 24 h e o `EmailService` falso recebeu `account-confirmation` (Vitest + Supertest + PGlite).
- [ ] CA02: Dado o novo link, quando confirmo com ele em `/api/v1/auth/confirm-account`, então recebo 200; e com o link anterior, recebo 400 (Vitest + Supertest + PGlite).
- [ ] CA03: Dado uma conta confirmada e, separadamente, um e-mail sem conta, quando faço o pedido, então recebo a mesma resposta 202, nenhum token é gravado e nenhum e-mail é enviado (Vitest + Supertest + PGlite).
- [ ] CA04: Dado o `EmailService` lento ou falhando, quando faço o pedido para conta não confirmada, então a resposta 202 chega sem esperar o envio (Vitest + Supertest + PGlite).
- [ ] CA05: Dado a página com a API simulada respondendo 202, quando envio um e-mail, então vejo "Check your email" com o e-mail informado; e com e-mail vazio ou inválido, vejo o erro no campo sem requisição (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA06: Dado o estado de link inválido de `/auth/confirm-account`, quando ativo "Request a new link", então vou para `/auth/resend-confirmation` (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA07: Dado o aviso de conta não confirmada em `/auth/sign-in` com `ada@example.com` digitado, quando ativo "Resend confirmation email", então vou para `/auth/resend-confirmation` com o campo preenchido com `ada@example.com` e a URL sem o e-mail; e com sessão válida, abrir a página leva a `/app` (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA08: Dado larguras de 360 px, 768 px e 1280 px, quando abro `/auth/resend-confirmation`, então não há rolagem horizontal e o formulário é operável só pelo teclado; e os comandos de `.docs/QA.md` passam (Playwright).

## Questões em aberto

Nenhuma.

## Referências

- `.specs/002-auth-base.md`: regras de segurança.
- `.specs/003-email-service.md`: `EmailService`.
- `.specs/004-sign-up.md`: `IssueAccountConfirmation`, `user_tokens`, e-mail `account-confirmation`, layout público e erro de validação.
- `.specs/005-confirm-account.md`: estado de link inválido.
- `.specs/006-sign-in.md`: aviso de conta não confirmada e redirecionamento de quem tem sessão.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.
