---
name: feature-concept
description: Entrevista profunda e estruturada sobre uma feature, spec ou plano até não restar ambiguidade, antes de qualquer implementação. Use ao planejar uma feature nova, ao refinar uma spec, quando o pedido estiver vago ou incompleto, ou quando o usuário pedir para ser questionado ("me pergunte", "grill me", "vamos detalhar"). Também é chamada pela skill implement-me.
---

# Feature Concept

Entreviste o usuário até que o entendimento da feature seja completo e preciso o bastante para virar um plano executável sem suposições. O objetivo é eliminar ambiguidade **antes** de escrever código: cada decisão importante deve ter sido tomada pelo usuário ou derivada de evidência no repositório.

## Antes de perguntar

1. Leia `AGENTS.md` (raiz) e `.docs/AGENTS.md`, e os documentos de `.docs/` relevantes para a feature (pelo menos `BUSINESS.md`, `ARCHITECTURE.md` e `DEVELOPMENT.md`).
2. Leia a spec, se houver, e explore o código relacionado.
3. **Não pergunte o que o repositório responde.** Se a resposta estiver no código ou nos documentos, use-a e cite a fonte. Pergunte apenas o que depende de decisão do usuário.

## Como conduzir a entrevista

- **Uma pergunta por vez.** Espere a resposta antes da próxima. Perguntas em lote produzem respostas rasas.
- **Percorra a árvore de decisões.** Comece pelas decisões de que outras dependem (escopo, atores, regra de negócio central) e desça galho por galho. Não avance para um galho cujo pai ainda está indefinido.
- **Sempre traga uma recomendação.** Para cada pergunta, apresente as opções relevantes, a sua recomendação e o motivo em uma frase. O usuário confirma ou corrige.
- **Seja concreto.** Use exemplos com dados reais do domínio (experts, conectores, pedidos) em vez de perguntas abstratas.
- **Desafie respostas vagas.** "Depende", "o normal" ou "tanto faz" não encerram uma pergunta: proponha um padrão e peça confirmação.
- **Aponte conflitos.** Se uma resposta contradiz a spec, os documentos de `.docs/` ou uma resposta anterior, diga isso e resolva antes de seguir.

## O que cobrir

Passe por todas as dimensões abaixo que se aplicam à feature. Pule apenas as que claramente não se aplicam, e diga que pulou.

1. **Objetivo e valor:** qual problema resolve, para quem, como saberemos que funcionou.
2. **Escopo:** o que está dentro, o que está explicitamente fora, o que fica para depois.
3. **Atores e permissões:** quem usa, quem pode ver e fazer o quê.
4. **Fluxos:** caminho feliz passo a passo; fluxos alternativos.
5. **Regras de negócio:** validações, limites, cálculos, estados e transições.
6. **Dados:** entidades, campos, relacionamentos, origem (conectores), retenção.
7. **Casos de borda e erros:** dados vazios, inválidos, duplicados, falha de serviço externo, concorrência. O que o usuário vê em cada caso.
8. **Interface:** telas, estados (carregando, vazio, erro, sucesso), responsividade e acessibilidade, seguindo `.docs/DESIGN.md`.
9. **API e integrações:** endpoints, contratos, serviços externos, autenticação.
10. **Não funcionais:** performance, segurança, observabilidade (logs, métricas, traces).
11. **Testes e aceite:** critérios de aceite verificáveis; o que será coberto por testes unitários, de integração e E2E.
12. **Impacto:** módulos afetados, migrations, mudanças que quebram compatibilidade.

## Quando parar

Pare quando conseguir escrever, sem nenhuma suposição, os critérios de aceite e a lista de tarefas da feature. Antes de encerrar, pergunte: "Há mais algo que eu deveria saber?".

## Saída

Ao final, apresente um **resumo do conceito** para o usuário confirmar:

```markdown
## Conceito: <nome da feature>

### Objetivo
### Escopo (dentro / fora)
### Atores e permissões
### Fluxos
### Regras de negócio
### Dados
### Casos de borda e erros
### Interface
### API e integrações
### Requisitos não funcionais
### Critérios de aceite
### Decisões tomadas (decisão, motivo)
### Pendências
```

Só considere o conceito pronto quando o usuário confirmar o resumo e a seção **Pendências** estiver vazia. Se foi chamada pela `implement-me`, devolva o resumo confirmado para que ela gere o plano.
