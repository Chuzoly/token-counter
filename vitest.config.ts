import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/core/**/*.test.ts", "web/**/*.test.ts", "extension/**/*.test.ts"],
    environment: "node",
  },
});
