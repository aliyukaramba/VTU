import { bigint, text, timestamp } from "drizzle-orm/pg-core";
import { ulid } from "ulid";

/**
 * ULIDs instead of UUIDv4: lexicographically sortable by creation time,
 * which matters a lot for a financial ledger (range scans, pagination,
 * "most recent N transactions" without a separate index-only sort).
 */
export const idColumn = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => ulid());

export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/**
 * Money is always stored as an integer number of kobo (₦1,000 = 100000).
 * bigint (mode "number") gives us a JS-safe integer up to ~9 quadrillion
 * kobo, which is more than enough headroom and avoids float arithmetic
 * entirely. Application code must never divide/multiply these with
 * floating point — see lib/wallet/money.ts.
 */
export const koboColumn = (name: string) => bigint(name, { mode: "number" });
