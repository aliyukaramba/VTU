import { index, pgTable, text } from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./_shared";

/**
 * Expo push tokens, one row per device. A token belongs to whichever account
 * registered it last, so a shared phone never sends one person's alerts to another.
 */
export const pushTokens = pgTable(
  "push_tokens",
  {
    id: idColumn(),
    userId: text("user_id").notNull(),
    token: text("token").notNull().unique(),
    platform: text("platform").notNull(),
    ...timestamps,
  },
  (t) => ({ userIdx: index("push_tokens_user_idx").on(t.userId) })
);
