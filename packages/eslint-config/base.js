import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import turboPlugin from "eslint-plugin-turbo";
import tseslint from "typescript-eslint";

/**
 * Base ESLint config for every workspace: JS and TypeScript rules with type information.
 * The TypeScript parser runs on TypeScript 6 (installed in this package), because
 * TypeScript 7 does not expose the compiler JS API that typescript-eslint needs.
 *
 * @param {string} tsconfigRootDir Directory of the workspace being linted (use `import.meta.dirname`).
 */
export function baseConfig(tsconfigRootDir) {
  return defineConfig(
    globalIgnores([
      "**/dist/**",
      "**/coverage/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "**/routeTree.gen.ts",
    ]),
    js.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
      plugins: { turbo: turboPlugin },
      rules: {
        "turbo/no-undeclared-env-vars": "error",
      },
    },
    {
      files: ["**/*.{js,mjs,cjs}"],
      extends: [tseslint.configs.disableTypeChecked],
    },
    eslintConfigPrettier,
  );
}
