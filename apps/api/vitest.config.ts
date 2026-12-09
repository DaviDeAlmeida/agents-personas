import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    env: { LOG_LEVEL: "silent" },
    include: ["test/**/*.test.ts", "src/**/*.test.ts"],
  },
  // SWC emits the decorator metadata that NestJS dependency injection needs.
  plugins: [swc.vite({ module: { type: "es6" } })],
});
