import { reactConfig } from "@repo/eslint-config/react";
import { defineConfig } from "eslint/config";

export default defineConfig(reactConfig(import.meta.dirname), {
  // TanStack Router file routes and their route guards: `throw redirect(...)` is the router's
  // documented way to redirect in `beforeLoad`, so the thrown Redirect is allowed there.
  files: ["src/routes/**/*.tsx", "src/lib/route-guards.ts"],
  rules: {
    "@typescript-eslint/only-throw-error": [
      "error",
      { allow: [{ from: "package", package: "@tanstack/router-core", name: "Redirect" }] },
    ],
  },
});
