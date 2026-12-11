import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    env: {
      LOG_LEVEL: "silent",
      // Placeholders so the EmailModule boots without real Mailtrap credentials. Tests that send
      // email replace the EmailService with InMemoryEmailService (see .docs/DEVELOPMENT.md).
      EMAIL_FROM: "Agents Personas <no-reply@agents-personas.test>",
      MAILTRAP_API_TOKEN: "test-token",
      MAILTRAP_SANDBOX_ID: "1",
    },
    include: ["test/**/*.test.ts", "src/**/*.test.ts"],
    // Each integration test file boots its own PGlite and runs bcrypt (cost 12): with one worker
    // per core, and the APP suite running at the same time (Turborepo), the CPU is oversubscribed
    // and `beforeAll` exceeds the hook timeout.
    maxWorkers: "33%",
  },
  // SWC emits the decorator metadata that NestJS dependency injection needs.
  plugins: [swc.vite({ module: { type: "es6" } })],
});
