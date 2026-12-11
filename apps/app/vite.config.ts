import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The router plugin must come before react(): it generates src/routeTree.gen.ts from src/routes.
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
    // `npm run test` runs the API and APP suites at the same time (Turborepo). One worker per
    // core oversubscribes the CPU and first renders exceed the Testing Library timeout.
    maxWorkers: "33%",
  },
});
