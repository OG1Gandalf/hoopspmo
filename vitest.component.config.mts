import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["components/**/*.test.tsx", "tests/component/**/*.test.tsx"],
    setupFiles: ["./tests/setup/vitest-dom.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
    },
  },
});
