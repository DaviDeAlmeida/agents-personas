---
name: implement-me
description: Executa uma spec do projeto de ponta a ponta. Lê o contexto do projeto, refina a spec com a skill feature-concept, gera e salva o plano em ./.plans e implementa com TDD até todas as verificações de QA passarem. Use quando o usuário pedir para implementar, executar ou desenvolver uma spec pelo nome (ex.: "implement-me create-expert", "implemente a spec de conectores").
---

# Implement Me

Recebe o **nome de uma spec** e a transforma em código pronto, seguindo o fluxo obrigatório de `.docs/RULES.md`.

Entrada: `<nome-da-spec>`. A spec fica em `./.specs/<nome-da-spec>.md`.

## 1. Localizar a spec

- Abra `./.specs/<nome-da-spec>.md`.
- Se o arquivo não existir, procure por nome parecido em `./.specs/`. Se houver candidatos, pergunte qual usar; se não houver nenhum, pare e peça ao usuário a spec. Não implemente sem spec.

## 2. Adquirir contexto

Leia, nesta ordem, antes de qualquer outra ação:

1. `AGENTS.md` (raiz) e `.docs/AGENTS.md`.
2. Os documentos indicados por `.docs/AGENTS.md`: `BUSINESS.md`, `RULES.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `QA.md` e, se a spec envolver UI, `DESIGN.md` e `DESIGN_SYSTEM.md`.
3. O código existente nos módulos que a spec toca.

Identifique pela tabela de skills de `.docs/AGENTS.md` quais skills a tarefa exige e carregue-as.

## 3. Refinar com feature-concept

Use a skill `feature-concept` sobre a spec. Não pule esta etapa, mesmo que a spec pareça completa: confirme ao menos escopo, regras de negócio, casos de borda e critérios de aceite. Siga para o plano apenas com o resumo do conceito confirmado pelo usuário e sem pendências.

## 4. Gerar e salvar o plano

Salve o plano em `./.plans/<nome-da-spec>-plan.md` com esta estrutura:

```markdown
# Plano: <nome-da-spec>

Spec: ./.specs/<nome-da-spec>.md

## Resumo do conceito
<resumo confirmado na feature-concept>

## Decisões arquiteturais
<decisão, motivo, alternativas descartadas>

## Módulos e camadas afetados
<src/modules/<dominio>/{domain,application,infrastructure,interface}, packages, apps>

## Bibliotecas a instalar
<nome, versão, motivo; ou "nenhuma">

## Tarefas
- [ ] 1. <tarefa pequena e verificável, com o teste que a comprova>
- [ ] 2. ...

## Critérios de aceite
- [ ] <critério verificável>

## Estratégia de testes
<unitários, integração (Supertest), E2E (Playwright)>

## Riscos
```

Ordene as tarefas em fatias verticais: cada tarefa entrega um comportamento completo e testável. Apresente o plano ao usuário e só comece a implementar depois que ele aprovar.

## 5. Implementar

- Siga o plano tarefa por tarefa e marque `[x]` no arquivo do plano ao concluir cada uma.
- Use TDD (skill `tdd`): escreva o teste que falha, implemente o mínimo para passar, refatore.
- Respeite `.docs/DEVELOPMENT.md`: vertical slices em `src/modules/<dominio>`, camadas `domain`, `application`, `infrastructure`, `interface`, código compartilhado em `src/modules/shared`, logs para observabilidade, acessibilidade e responsividade.
- Antes de usar a API de qualquer biblioteca, consulte a documentação atual dela.
- Se surgir uma decisão que o plano não cobre, ou se o plano se mostrar errado, pare e pergunte ao usuário. Registre a decisão no plano em **Decisões arquiteturais**.

## 6. Verificar

Execute todas as verificações de `.docs/QA.md`. Corrija a causa de cada falha, sem desativar regras ou testes. Confira cada critério de aceite do plano e marque-o.

## 7. Commit e push

Com todas as verificações passando, use a skill `commit-and-push`, passando o nome da spec como contexto. Ela cria o branch `<tipo>/<nome-da-spec>` se você estiver no branch padrão, gera a mensagem em Conventional Commits com o Claude Code como co-autor, commita e faz push. Não rode esta etapa se alguma verificação de QA estiver falhando.

## 8. Relatório final

Apresente, conforme `.docs/RULES.md`:

1. Decisões arquiteturais.
2. Racional de cada decisão, implementação ou mudança.
3. Arquivos modificados (criados, alterados e removidos).
4. Bibliotecas instaladas (nome e versão).
5. Passos manuais de QA para validar a tarefa.

Inclua também o resultado de cada comando de QA, qualquer critério de aceite que não foi atendido, com o motivo, e o branch e o hash do commit enviado.
