# `@repo/eslint-config`

Configurações compartilhadas do ESLint.

| Preset                      | Uso                                               |
| --------------------------- | ------------------------------------------------- |
| `@repo/eslint-config/base`  | Regras de JS e TypeScript com informação de tipos |
| `@repo/eslint-config/nest`  | API NestJS (`apps/api`)                           |
| `@repo/eslint-config/react` | Código React (`apps/app` e `packages/ui`)         |

Cada preset é uma função que recebe o diretório do workspace (`import.meta.dirname`):

```js
import { nestConfig } from "@repo/eslint-config/nest";

export default nestConfig(import.meta.dirname);
```

O parser do typescript-eslint usa o TypeScript 6 instalado neste pacote, porque o TypeScript 7 não expõe a API JavaScript do compilador. O resto do monorepo usa o TypeScript 7.
