---
name: orchestrate-me
description: Implementa um intervalo de specs de uma vez (ex.: "orchestrate-me 001-010"), com o agente principal como orquestrador. Ordena as specs por dependência em ondas, refina todas com o usuário de uma vez e sobe um subagente em background, numa worktree própria, para cada spec. Cada subagente executa a spec de ponta a ponta como na implement-me e reporta o progresso. O orquestrador integra os branches e roda o QA. Use quando o usuário pedir para implementar, executar ou orquestrar várias specs juntas, em paralelo ou por intervalo (ex.: "orchestrate-me 002-005", "implemente as specs 004 a 007 em paralelo").
---

# Orchestrate Me

Recebe um **intervalo de specs** e implementa todas, com o máximo de paralelismo que as dependências permitem. O agente principal **não implementa specs**. Ele orquestra: prepara, dispara os subagentes, acompanha o progresso, responde aos bloqueios, integra e verifica. Cada spec é desenvolvida de ponta a ponta por **um subagente**, seguindo o mesmo fluxo da `implement-me`.

Entrada: `<inicio>-<fim>` (ex.: `001-010`). Também aceita uma lista (`002,004,007`) e combinações (`002-004,007`). Opcional: `--max <n>`, o número máximo de subagentes rodando ao mesmo tempo (padrão: sem limite dentro da onda).

Neste documento, `<run>` é o identificador da execução: `orchestrate-<inicio>-<fim>` (ex.: `orchestrate-001-010`). Numa lista, use o primeiro e o último número.

## 1. Resolver o intervalo

- Para cada número do intervalo, localize `./.specs/<numero>-*.md`. Números sem arquivo são listados ao usuário e ignorados.
- Leia o campo **Status** de cada spec:
  - `Implementada`: fica de fora e é marcada como "já implementada" no relatório.
  - `Rascunho` ou `Em refinamento`, ou qualquer spec com a seção **Questões em aberto** preenchida: pare e proponha rodar a `refine-spec` nela antes. Não dispare subagentes para specs que não estão `Pronta`.
- Se não sobrar nenhuma spec, pare e avise o usuário.

## 2. Adquirir contexto

Leia, nesta ordem:

1. `AGENTS.md` (raiz) e `.docs/AGENTS.md`.
2. `BUSINESS.md`, `RULES.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md` e `QA.md` de `.docs/`, as ADRs de `./.adrs/` e todas as specs do intervalo.

O orquestrador precisa deste contexto para montar as ondas, refinar as specs e resolver conflitos de integração. O código de cada spec fica com o subagente dela.

## 3. Montar o grafo de dependências e as ondas

- As dependências de uma spec são as specs citadas como `.specs/<numero>-*.md` na seção **Referências** dela. Ignore as linhas "Specs que dependem desta", que apontam o caminho inverso.
- Dependências fora do intervalo precisam estar `Implementada`. Se alguma não estiver, pare e avise o usuário: ou o intervalo aumenta, ou a spec espera.
- Agrupe em **ondas**: a onda 1 tem as specs sem dependências pendentes no intervalo. A onda N tem as specs cujas dependências estão todas nas ondas anteriores.
- Specs da mesma onda rodam **em paralelo**. Uma onda só começa depois que a anterior foi integrada (passo 7). Se houver ciclo de dependência, pare e mostre o ciclo ao usuário.

Exemplo, com 000 e 001 já implementadas:

| Onda | Specs                                                            |
| ---- | ---------------------------------------------------------------- |
| 1    | `002-auth-base`, `003-email-service`                             |
| 2    | `004-sign-up`                                                    |
| 3    | `005-confirm-account`                                            |
| 4    | `006-sign-in`                                                    |
| 5    | `007-sign-out`, `008-forgot-password`, `010-resend-confirmation` |
| 6    | `009-reset-password`                                             |

## 4. Refinar com feature-concept, uma vez para todas

Os subagentes rodam em background e **não falam com o usuário**. Toda a entrevista acontece aqui, antes do disparo:

- Use a skill `feature-concept` sobre o conjunto de specs. Pergunte só o que as specs não respondem: escopo, regras de negócio, casos de borda e critérios de aceite de cada uma, além das decisões transversais (bibliotecas, padrões compartilhados, nomes de tabelas, contratos entre specs).
- Dê atenção especial ao que **specs da mesma onda** podem criar ao mesmo tempo: arquivos compartilhados (schema do banco, migrations, módulos do Nest, rotas do APP, `.docs/`). Combine com o usuário quem cria o quê, para reduzir conflitos na integração.
- Termine com o resumo do conceito confirmado pelo usuário e sem pendências.

## 5. Salvar e aprovar o plano de orquestração

Salve em `./.plans/<run>-plan.md`:

```markdown
# Plano de orquestração: <run>

Specs: <lista com links para ./.specs/...>
Branch de integração: feat/<run>

## Resumo do conceito

<resumo confirmado na feature-concept, por spec>

## Decisões transversais

<decisão, motivo, specs afetadas>

## Ondas

| Onda | Spec | Depende de | Branch |
| ---- | ---- | ---------- | ------ |

## Responsabilidade por arquivos compartilhados

<arquivo ou área → spec que cria ou altera>

## Progresso

| Spec | Onda | Fase | CAs | QA  | Commit | Merge | Observações |
| ---- | ---- | ---- | --- | --- | ------ | ----- | ----------- |

## Riscos
```

Apresente o plano ao usuário. **Esta é a única aprovação**: o usuário aprova de uma vez as ondas e os planos que cada subagente vai escrever a partir das specs e deste documento. Só dispare subagentes depois da aprovação.

## 6. Preparar a execução

1. Confirme que o working tree está limpo (`git status --short`). Se não estiver, pare e pergunte ao usuário.
2. Confirme que `.orchestration/` e `.claude/worktrees/` estão no `.gitignore`. As worktrees dos subagentes ficam em `.claude/worktrees/agent-<id>/`; sem a entrada, elas aparecem como pasta não rastreada no checkout principal.
3. A partir do branch padrão atualizado, crie o **branch de integração** `feat/<run>` e faça push com upstream. O plano de orquestração é commitado nele.
4. Crie a pasta `<raiz-do-repo>/.orchestration/<run>/` no checkout principal. Ela guarda só o que é do orquestrador:
   - `agents.md`: a spec, a onda e o id de cada subagente, para retomá-lo com SendMessage. O id é interno: não o mostre ao usuário nem o commite.
   - `e2e.lock`: o lock de E2E, criado e removido pelos subagentes com `mkdir` e `rmdir`.

   O isolamento de worktree **impede o subagente de gravar arquivos fora da worktree dele** (só `mkdir` e `rmdir` passam). Por isso o arquivo de progresso de cada spec fica **dentro da worktree do subagente**, em `.orchestration/<run>/<spec>.md`, relativo à raiz dela. O orquestrador lê em `.claude/worktrees/agent-<id>/.orchestration/<run>/<spec>.md`.

## 7. Executar cada onda

Para cada onda, em ordem:

### 7.1 Disparar

- Deixe o checkout principal no branch de integração, com as ondas anteriores já integradas. As worktrees dos subagentes partem dele.
- Para cada spec da onda, suba **um subagente** com a ferramenta Agent:
  - `subagent_type`: `general-purpose`;
  - `isolation`: `worktree`, para cada subagente ter a própria cópia do repositório;
  - `run_in_background`: `true`;
  - `description`: `implement <spec>`;
  - `prompt`: o modelo de [references/subagent-prompt.md](references/subagent-prompt.md), preenchido com os dados da spec.
- Preencha a seção **O que já existe** do prompt com os pontos de reutilização que os relatórios das ondas anteriores trouxeram: onde ficaram os contratos, helpers, componentes e utilitários de teste que esta spec deve usar, e os avisos de ambiente já descobertos. Sem isso, cada subagente redescobre o código e tende a duplicar abstrações.
- Dispare todos os subagentes da onda **na mesma mensagem**, para rodarem em paralelo. Com `--max <n>`, dispare até `n` e suba o próximo a cada término.
- Registre o subagente de cada spec em `.orchestration/<run>/agents.md`, para poder retomá-lo depois com SendMessage.

### 7.2 Acompanhar

- Os subagentes atualizam `.orchestration/<run>/<spec>.md` dentro da própria worktree a cada mudança de fase (veja o modelo do prompt). Você é notificado quando cada um termina: não fique checando em loop.
- A cada notificação, e sempre que o usuário perguntar, leia os arquivos de progresso nas worktrees e mostre ao usuário a tabela consolidada: spec, fase, tarefas concluídas sobre o total, QA e commit. A tabela **Progresso** do plano de orquestração é preenchida no fim (passo 8), para não gerar commits a cada notificação.
- Se um subagente terminar **bloqueado** (decisão que o plano não cobre, ou spec que se mostrou errada), leve a pergunta ao usuário com a sua recomendação, registre a resposta em **Decisões transversais** e retome o mesmo subagente com SendMessage, enviando a decisão. Não suba um subagente novo para a mesma spec: ele perderia o contexto.
- Se um subagente terminar com **falha** (QA que não passa depois de várias tentativas, erro de ambiente), mostre ao usuário o motivo e as opções: retomar o subagente com orientação, você corrigir na integração ou adiar a spec e as dependentes dela.
- Se um subagente for **interrompido por erro da API** (limite de uso, sobrecarga, erro 5xx), o trabalho dele fica salvo na worktree. Quando a API voltar a aceitar requisições:
  1. Confira o estado na worktree: `git status --short`, `git log --oneline -3`, o arquivo de progresso e se o branch já está no remoto (`git ls-remote origin feat/<spec>`).
  2. Retome o **mesmo** subagente com SendMessage, dizendo exatamente o que já está feito e o que falta (ex.: "o commit existe, falta só o push e o relatório"), para ele não refazer trabalho.
  3. Se o usuário perguntar antes, informe o estado e quando o limite volta. Não suba um subagente novo para a mesma spec.

### 7.3 Integrar

Quando todos os subagentes da onda terminarem com sucesso:

1. No checkout principal, no branch de integração, faça `git fetch` e um merge de cada branch da onda: `git merge --no-ff origin/feat/<spec>`, na ordem numérica. Pare no primeiro conflito, resolva e conclua esse merge antes do próximo.
2. Resolva os conflitos respeitando as duas specs:
   - Listas de registro (módulos, controllers, providers, imports): mantenha os itens dos dois lados.
   - Arquivos gerados (lockfile, árvore de rotas, migrations e journal do Drizzle) são **regenerados**, nunca editados à mão: escolha um lado e rode o comando que gera o arquivo (`npm install`, o build do app, `db:generate` a partir do schema combinado).
   - Se o conflito exigir uma decisão de produto, pergunte ao usuário.
3. Rode `npm install` e depois **todas** as verificações de `.docs/QA.md` no branch de integração. Corrija a causa de cada falha, sem desativar regras ou testes, e commite a correção com a skill `commit-and-push`.
4. **Falha que nenhum branch teve sozinho.** A suíte combinada é maior que a de cada branch. Se os testes falharem por timeout, ou falharem testes diferentes a cada rodada, a causa provável é carga (workers demais disputando CPU), não o código das specs. Antes de mexer em código:
   - confira se sobrou processo de worktree rodando e a carga da máquina;
   - rode cada suíte isolada e com menos workers, para confirmar a hipótese;
   - corrija a causa na configuração (ex.: limitar os workers do runner), sem aumentar timeouts nem desativar testes;
   - confirme a estabilidade rodando a suíte mais de uma vez.
5. Faça push do branch de integração e limpe as worktrees da onda, **uma de cada vez**, nunca em paralelo:
   1. confira que a worktree está limpa (`git -C <caminho> status --short`) e que o commit está no remoto (`git ls-remote origin feat/<spec>`);
   2. rode `git worktree remove <caminho>`; no Windows ele costuma desregistrar a worktree e deixar a pasta (com `node_modules`), então apague o que sobrar (`Remove-Item -Recurse -Force`) e rode `git worktree prune`;
   3. confira com `git worktree list` que só sobrou o checkout principal.

Só então comece a próxima onda.

## 8. Concluir

1. Confira que toda spec do intervalo está com Status `Implementada` e os critérios de aceite marcados. Preencha a tabela **Progresso** do plano de orquestração com a fase, o commit e o merge de cada spec, as correções feitas na integração e o resultado do QA final.
2. Com o QA passando no branch de integração, use a skill `commit-and-push` para enviar o que sobrou, como o plano de orquestração atualizado.
3. Não abra PR nem faça merge no branch padrão, a não ser que o usuário peça. Informe o link para abrir o PR de `feat/<run>`.
4. Apague `.orchestration/<run>/` depois de copiar o progresso final para o plano.

## 9. Relatório final

Apresente, conforme `.docs/RULES.md`, de forma consolidada e depois por spec:

1. Decisões arquiteturais.
2. Racional de cada decisão, implementação ou mudança.
3. Arquivos modificados (criados, alterados e removidos).
4. Bibliotecas instaladas (nome e versão).
5. Passos manuais de QA para validar a tarefa.

Inclua também: as ondas e o tempo de cada uma, o resultado de cada comando de QA no branch de integração, os conflitos de integração e como foram resolvidos, os critérios de aceite não atendidos, com o motivo, e o branch e o hash do commit de cada spec e do branch de integração.

## Regras do orquestrador

- Não implemente spec no checkout principal. Código de spec é sempre de um subagente, numa worktree. O orquestrador só altera código para resolver conflitos e falhas de integração.
- Nunca dispare uma spec antes de as dependências dela estarem integradas.
- Nunca faça push no branch padrão, nunca use `--force`, `--no-verify` ou `--amend`.
- Toda pergunta ao usuário passa pelo orquestrador. Subagentes não perguntam: param e reportam.
- Trabalhe sempre na raiz do checkout principal, com caminhos absolutos. Não entre (`cd`) nas worktrees dos subagentes: use `git -C <caminho>` para inspecioná-las.
