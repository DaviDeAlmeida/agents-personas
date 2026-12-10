# 0001. Autenticação própria na API

| Campo     | Valor                                                  |
| --------- | ------------------------------------------------------ |
| Status    | Aceita                                                 |
| Data      | 2026-12-09                                             |
| Substitui | Supabase Auth em `.docs/ARCHITECTURE.md`               |
| Specs     | `001-platform-conventions` a `010-resend-confirmation` |

## Contexto

O `.docs/ARCHITECTURE.md` previa o **Supabase Auth** para autenticação. O fluxo de autenticação pedido para o produto exige:

- Uma única sessão válida por pessoa: entrar em outro dispositivo invalida a sessão anterior.
- Token de sessão enviado como `Authorization: Bearer` e guardado no localStorage do APP.
- E-mails transacionais (confirmação, nova sessão, redefinição e troca de senha) enviados pelo próprio `EmailService`, com Mailtrap fora de produção e Resend em produção.
- Endpoints em `/api/v1/auth/*`, em en-US, sob o contrato definido pelo projeto.
- Código organizado nas camadas `domain`, `application`, `infrastructure` e `interface` (`.docs/DEVELOPMENT.md`) e desenvolvido com TDD.

Opções avaliadas:

| Opção                                          | Prós                                                                                                                                                           | Contras                                                                                                                                                                                                                              |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Supabase Auth**                              | Fluxos prontos; menos código de segurança                                                                                                                      | Envia os próprios e-mails (usar o `EmailService` exige SMTP customizado ou hook); sessão única não é nativa no fluxo básico; rotas e contrato são do Supabase; o domínio de contas fica fora da API                                  |
| **Better Auth** (biblioteca)                   | Confirmação com sign-in automático, revogação no reset e plugin Bearer prontos; menos código de segurança                                                      | Dita rotas (ex.: `/sign-up/email`) e schema (`user`, `session`, `account`, `verification`); sessão única exige hook; regras de negócio ficam espalhadas em configuração; compatibilidade com NestJS 12 e TypeScript 7 não verificada |
| **Própria na API** (NestJS + Drizzle + bcrypt) | Regras viram casos de uso testáveis; contrato `/api/v1/auth/*` sob controle; encaixe total nas camadas; escopo pequeno (sem login social, MFA ou organizações) | Mais código sensível de segurança para manter                                                                                                                                                                                        |

## Decisão

A autenticação é **própria da API**, no módulo `auth` (`apps/api/src/modules/auth`), com NestJS, Drizzle (Postgres do Supabase) e bcrypt. O Supabase continua como Postgres e Storage, mas o Supabase Auth sai da stack.

### Regras de segurança

Toda spec de autenticação segue estas regras:

1. **Token de sessão opaco.** 32 bytes de `crypto.randomBytes`, em base64url. O banco guarda só o hash SHA-256 (hex). A busca é sempre pelo hash; o token em texto puro nunca é salvo nem registrado em log.
2. **Uma sessão válida por conta.** Criar uma sessão revoga as abertas na mesma transação. Um índice único parcial em `sessions(user_id) WHERE revoked_at IS NULL` garante a regra no banco.
3. **Validade da sessão.** 7 dias a partir da criação, sem renovação pelo uso.
4. **Guard global.** Todo endpoint é privado por padrão; endpoints públicos são marcados com `@Public()`. Todo 401 tem o corpo `{ "statusCode": 401, "message": "Unauthorized" }`, sem o motivo.
5. **Senha.** Guardada só como hash bcrypt com custo 12. Política: de 8 a 72 bytes em UTF-8, com pelo menos uma letra maiúscula, um número e um símbolo.
6. **Sem enumeração de contas.** Sign-up, sign-in, forgot-password e resend-confirmation respondem igual exista ou não a conta. O tempo de resposta também não revela contas: bcrypt calculado mesmo sem conta e envio de e-mail depois da resposta quando necessário.
7. **Links de uso único.** Tokens de confirmação de conta (24 h) e de redefinição de senha (1 h) seguem a regra 1, ficam em `user_tokens` com `purpose`, são consumidos em transação e invalidados quando um novo token da mesma finalidade é emitido.
8. **Sem segredos em logs.** Senhas, tokens, corpo de e-mails e endereço completo de e-mail nunca aparecem em logs.

## Consequências

- O `.docs/ARCHITECTURE.md` deixa de citar o Supabase Auth e passa a citar a autenticação própria na API (`001-platform-conventions`).
- As tabelas `users`, `sessions` e `user_tokens` ficam no schema do Drizzle, com migrations em `apps/api/drizzle/`.
- O time mantém o código de segurança da autenticação. Toda mudança nele deve seguir esta ADR e ter testes.
- O APP guarda o token no localStorage. Isso expõe o token a XSS. Mitigação: nenhum HTML não confiável é renderizado e a sessão expira em 7 dias. Migrar para cookie `HttpOnly` exige uma nova ADR.

### Dívidas registradas

- **Rate limit** nos endpoints de `/api/v1/auth/*` (sign-in, sign-up, forgot-password, resend-confirmation): fora da primeira leva.
- **Limpeza** de sessões e tokens expirados ou revogados: fora da primeira leva.
