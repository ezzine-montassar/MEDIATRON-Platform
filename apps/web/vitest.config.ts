import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// Minimal setup — just enough to run the chat-pipeline unit tests. The `@/`
// alias mirrors tsconfig.json's paths so test files can import app modules
// the same way the app does.
export default defineConfig({
  resolve: {
    alias: { "@": resolve(__dirname, ".") },
  },
  test: {
    environment: "node",
    include: ["**/__tests__/**/*.test.ts", "**/*.test.ts"],
  },
});
