import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "backend/src/**/*.test.ts",
      "harness/src/**/*.test.ts",
      "tests/**/*.test.ts",
    ],
    globals: false,
    clearMocks: true,
  },
});