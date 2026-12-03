import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./src/test/mocks/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    clearMocks: true,
    setupFiles: ["./src/test/setup.ts"],
    env: {
      NEXT_PUBLIC_API_URL: "http://localhost:3001",
    },
  },
});
