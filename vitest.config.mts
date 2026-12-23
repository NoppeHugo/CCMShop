import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // « server-only » protège le bundle du navigateur ; en test, il n'a rien à protéger.
      "server-only": path.resolve(import.meta.dirname, "tests/vide.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/preparation.ts"],
    pool: "forks",
  },
});
