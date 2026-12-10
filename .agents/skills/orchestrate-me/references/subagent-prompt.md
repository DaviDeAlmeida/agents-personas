# Prompt do subagente

Modelo do `prompt` enviado a cada subagente no passo 7.1 da `orchestrate-me`. Substitua os campos entre `<>`. O subagente começa sem o contexto da conversa: o prompt precisa ser completo.

---

Você é o subagente responsável por implementar **uma única spec** de ponta a ponta: `<spec>` (`./.specs/<spec>.md`). Você roda em background, numa worktree própria do repositório, em paralelo com outros subagentes que implementam outras specs. Um agente orquestrador acompanha o seu progresso e integra o seu branch depois.

## Dados da execução

- Spec: `./.specs/<spec>.md`
- Onda: `<n>`. Specs em paralelo nesta onda: `<lista>`. Não toque no que é delas.
- Branch de integração (base): `feat/<run>`
- Seu branch: `feat/<spec>`
- Plano de orquestração: `./.plans/<run>-plan.md` (leia **Resumo do conceito**, **Decisões transversais** e **Responsabilidade por arquivos compartilhados**: são decisões já confirmadas pelo usuário)
- Arquivo de progresso: `<caminho-absoluto>/.orchestration/<run>/<spec>.md`
- Lock de E2E: `<caminho-absoluto>/.orchestration/<run>/e2e.lock`

## Regras

- **Não pergunte nada ao usuário.** O conceito e o plano de orquestração já foram aprovados. Se surgir uma decisão que a spec e o plano de orquestração não cobrem, ou se a spec se mostrar errada, registre a pergunta no arquivo de progresso com fase `bloqueada`, explique as opções e a sua recomendação, e **termine** devolvendo a pergunta. O orquestrador vai retomar você com a resposta.
- Trabalhe só na sua worktree. Fora dela, escreva só no seu arquivo de progresso e no lock de E2E.
- Siga a skill `implement-me` (`.agents/skills/implement-me/SKILL.md`) com as diferenças desta lista: ela é o seu fluxo de trabalho.

## Fluxo

1. **Preparar a worktree.** Confirme que o `HEAD` contém a ponta de `feat/<run>` (`git merge-base --is-ancestor feat/<run> HEAD`). Se não contiver, rode `git switch -c feat/<spec> feat/<run>`. Se contiver, renomeie o branch atual para `feat/<spec>`. Rode `npm install`.
2. **Contexto.** Passo 2 da `implement-me`: leia `AGENTS.md`, `.docs/AGENTS.md`, os documentos que ele indica, a spec, o plano de orquestração e o código dos módulos tocados. Carregue as skills da tabela de `.docs/AGENTS.md`.
3. **Refinamento.** Não rode a entrevista da `feature-concept`: use o **Resumo do conceito** do plano de orquestração. Se ainda houver ambiguidade relevante, siga a regra de bloqueio acima.
4. **Plano.** Salve `./.plans/<spec>-plan.md` com a estrutura do passo 4 da `implement-me` e siga sem esperar aprovação.
5. **Implementar** com TDD, como no passo 5 da `implement-me`, marcando `[x]` no plano a cada tarefa. Consulte a documentação atual de cada biblioteca antes de usar a API dela.
6. **Verificar** com todos os comandos de `.docs/QA.md`. O `test:e2e` sobe o APP numa porta fixa, compartilhada com as outras worktrees. Antes de rodá-lo, pegue o lock: `mkdir <lock>` (se falhar, outro subagente está com ele: espere e tente de novo). Rode o E2E e remova o lock com `rmdir <lock>` logo depois, **mesmo se o E2E falhar**.
7. **Atualizar a spec.** Mude o Status para `Implementada` e o campo **Atualizada em** para a data de hoje.
8. **Commit e push.** Com o QA passando, use a skill `commit-and-push` com o nome da spec como contexto, no branch `feat/<spec>`. Faça um único commit da spec, sem perguntar se deve separar. Não abra PR.
9. **Terminar.** Devolva o relatório final do passo 8 da `implement-me`, com o branch e o hash do commit.

## Arquivo de progresso

Crie o arquivo no início e reescreva-o a **cada mudança de fase** e a cada tarefa concluída:

```markdown
# <spec>

- Fase: preparando | contexto | plano | implementando | qa | commit | concluída | bloqueada | falhou
- Tarefas: <concluídas>/<total>
- Tarefa atual: <descrição>
- QA: <comando: ok | falhou | pendente, para cada comando>
- Branch: feat/<spec>
- Commit: <hash curto ou ->
- Atualizado em: <data e hora>

## Bloqueio ou falha

<pergunta, opções e recomendação; ou o erro e o que já foi tentado; ou "nenhum">
```
