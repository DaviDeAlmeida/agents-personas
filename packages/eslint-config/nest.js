import { defineConfig } from "eslint/config";
import globals from "globals";
import { baseConfig } from "./base.js";

/**
 * ESLint config for the NestJS API.
 *
 * @param {string} tsconfigRootDir Directory of the workspace being linted (use `import.meta.dirname`).
 */
export function nestConfig(tsconfigRootDir) {
  return defineConfig(baseConfig(tsconfigRootDir), {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      // NestJS modules are classes decorated with @Module and no members.
      "@typescript-eslint/no-extraneous-class": "off",
    },
  });
}
