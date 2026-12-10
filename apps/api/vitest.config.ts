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
  },
  // SWC emits the decorator metadata that NestJS dependency injection needs.
  plugins: [swc.vite({ module: { type: "es6" } })],
});
