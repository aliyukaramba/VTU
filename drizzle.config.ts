import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

// drizzle-kit does not load env files itself. .env.local (if present) wins.
config({ path: ".env" });
config({ path: ".env.local", override: true });

if (!process.env.DATABASE_URL) {
  // Loaded at CLI time only; the running app validates env separately
  // via lib/env.ts. We don't throw here so `drizzle-kit generate`
  // can still run against a .env file loaded by dotenv in CI.
  console.warn("DATABASE_URL is not set — drizzle-kit commands will fail.");
}

export default defineConfig({
  schema: "./lib/db/schema/*.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
});
