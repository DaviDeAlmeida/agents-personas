import { defineConfig } from "eslint/config";
import pluginReactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
import globals from "globals";
import { baseConfig } from "./base.js";

/**
 * ESLint config for React code (Vite apps and the shared UI library).
 *
 * @param {string} tsconfigRootDir Directory of the workspace being linted (use `import.meta.dirname`).
 */
export function reactConfig(tsconfigRootDir) {
  return defineConfig(
    baseConfig(tsconfigRootDir),
    pluginReactHooks.configs.flat.recommended,
    reactRefresh.configs.vite(),
    {
      languageOptions: {
        globals: { ...globals.browser },
      },
    },
  );
}
