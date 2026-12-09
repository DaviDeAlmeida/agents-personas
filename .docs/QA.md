# QA

Execute todos os comandos abaixo, a partir da raiz do repositório, depois de qualquer mudança de código. A tarefa só está concluída quando todos passam.

| Verificação                      | Comando               |
| -------------------------------- | --------------------- |
| Formatação                       | `npm run format`      |
| Lint                             | `npm run lint`        |
| Tipagem                          | `npm run check-types` |
| Testes unitários e de integração | `npm run test`        |
| Testes end-to-end                | `npm run test:e2e`    |
| Build                            | `npm run build`       |

Para corrigir automaticamente a formatação e os problemas de lint corrigíveis, use `npm run code:fix`.

Se um comando falhar, corrija a causa. Não desative regras, testes ou verificações para fazê-lo passar.

## Pré-requisitos

- **Testes end-to-end:** na primeira vez, instale o navegador do Playwright com `npx playwright install chromium`. O `test:e2e` sobe o APP sozinho.
- **Banco, infra e observabilidade:** precisam do Docker rodando. Suba com `npm run infra:up`, aplique as migrations com `npm run db:migrate` e derrube com `npm run infra:down`. Os comandos da tabela acima não dependem da infra.
