/**
 * Run with `npm run db:migrate`. Uses a direct (non-edge) connection
 * because drizzle-kit's migrator needs a real Postgres connection, not
 * the HTTP-fetch driver used by the app at runtime.
 *
 * Deliberately NOT run automatically on every deploy (spec §80: "Never
 * run destructive migrations automatically during a normal deployment").
 * Wire this into a manual CI step or a Vercel deploy hook you trigger
 * intentionally.
 */
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

neonConfig.webSocketConstructor = ws as unknown as typeof WebSocket;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set");
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);

  console.log("Running migrations...");
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations complete.");

  await pool.end();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
