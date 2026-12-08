# QA

Execute todos os comandos abaixo, a partir da raiz do repositório, depois de qualquer mudança de código. A tarefa só está concluída quando todos passam.

| Verificação | Comando |
| --- | --- |
| Formatação | `npm run format` |
| Lint | `npm run lint` |
| Tipagem | `npm run check-types` |
| Testes unitários e de integração | `npm run test` |
| Testes end-to-end | `npm run test:e2e` |
| Build | `npm run build` |

> Os scripts `test` e `test:e2e` ainda não existem no `package.json`. Eles devem ser criados ao configurar Vitest e Playwright.

Se um comando falhar, corrija a causa. Não desative regras, testes ou verificações para fazê-lo passar.
