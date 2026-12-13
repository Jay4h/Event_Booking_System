import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Fixed, test-only values. Tests never load the real .env file.
    env: {
      JWT_SECRET: "test-only-jwt-secret-not-for-production",
    },
  },
});
