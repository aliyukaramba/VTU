import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    // "**/node_modules/**" catches dependency tests nested under mobile/. mobile/ has its own tooling and
    // aliases, so its tests are excluded here and must be run from that app.
    exclude: ["**/node_modules/**", ".next/**", "mobile/**"],
    setupFiles: ["./vitest.setup.ts"],
  },
});
