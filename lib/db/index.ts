import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";
import { env } from "@/lib/env";

/**
 * IMPORTANT: we deliberately use `neon-serverless` (WebSocket-backed,
 * real Postgres protocol) rather than `neon-http`. The http driver
 * batches queries and does not support genuine interactive
 * transactions — no `SELECT ... FOR UPDATE` followed by a conditional
 * write in the same transaction. Every financial mutation in this app
 * (wallet debit/credit, Giveaway reservation) needs exactly that, so
 * we pay the small extra connection-setup cost for correctness.
 *
 * In a non-Node edge runtime, `ws` isn't needed; Neon's driver falls
 * back to the platform WebSocket. Setting it explicitly keeps this
 * working in plain Node contexts (scripts, tests, non-edge routes).
 */
neonConfig.webSocketConstructor = ws as unknown as typeof WebSocket;

const pool = new Pool({ connectionString: env.DATABASE_URL });

// An idle-client connection error (DB restart, network blip, or an unreachable
// placeholder DB during `next build`) is emitted as an 'error' event. With no
// listener Node treats it as an uncaught exception and kills the process/worker.
pool.on("error", (err) => {
  console.error("[db] pool error:", err.message);
});

export const db = drizzle(pool, { schema });

export type Database = typeof db;
export { schema };

/**
 * Convenience alias for the transaction callback type, so service
 * modules can type a `tx` parameter without importing drizzle internals
 * directly: `async function debitWallet(tx: DbTx, ...) { ... }`
 */
export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
