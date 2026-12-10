# Regras

Fluxo de trabalho obrigatório para qualquer tarefa de desenvolvimento.

As specs ficam em `./.specs/<nome-da-spec>.md` e seguem o template `./.specs/_template.md`. Ciclo de uma spec:

1. `create-spec`: cria a spec a partir de um prompt. Se o prompt cobrir mais de uma feature (ex.: autenticação inteira, CRUD de produtos), use `breakdown-specs`: ela quebra o prompt em várias specs pequenas e ordenadas, uma feature por spec, e cria cada uma com a `create-spec`.
2. `refine-spec`: refina uma spec existente até a seção **Questões em aberto** ficar vazia.
3. `implement-me`: executa a spec seguindo todo o fluxo abaixo. Para executar várias specs de uma vez (ex.: `001-010`), use `orchestrate-me`: ela sobe um subagente por spec, em paralelo quando as dependências permitem, cada um seguindo o fluxo da `implement-me`, e integra os resultados.

## 1. Antes de desenvolver: plano

1. Use a skill `feature-concept` para fazer todas as perguntas necessárias até entender de forma completa e precisa o que deve ser implementado.
2. Escreva o plano e salve em `./.plans/<nome-da-spec>-plan.md`.
3. Só comece a implementação depois que o plano estiver salvo.

## 2. Durante o desenvolvimento

- Siga [DEVELOPMENT.md](./DEVELOPMENT.md) e, em tarefas de UI, [DESIGN.md](./DESIGN.md) e [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
- Use as skills indicadas em [AGENTS.md](./AGENTS.md) para o contexto da tarefa.

## 3. Antes de concluir: verificação

- Execute todas as verificações de [QA.md](./QA.md).

## 4. Ao concluir uma spec: commit e push

- Com o QA passando, use a skill `commit-and-push` para commitar e enviar as mudanças. A mensagem segue Conventional Commits (veja [DEVELOPMENT.md](./DEVELOPMENT.md#mensagens-de-commit)) e leva o Claude como co-autor.

## 5. Ao final de cada interação: relatório

Apresente, nesta ordem:

1. **Decisões arquiteturais** tomadas.
2. **Racional** de cada decisão, implementação ou mudança.
3. **Arquivos modificados** (criados, alterados e removidos).
4. **Bibliotecas instaladas** (nome e versão).
5. **Passos manuais de QA** para validar a tarefa.
