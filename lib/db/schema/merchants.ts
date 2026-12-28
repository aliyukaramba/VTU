import { check, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { idColumn, koboColumn, timestamps } from "./_shared";
import { users } from "./identity";
import { serviceProducts } from "./providers";

export const MERCHANT_STATUSES = ["PENDING", "APPROVED", "SUSPENDED", "REJECTED"] as const;
export type MerchantStatus = (typeof MERCHANT_STATUSES)[number];

/**
 * A customer approved to buy data at merchant prices. Only APPROVED merchants
 * get merchant pricing, and only for data plans. Their purchases still come
 * from their own wallet.
 */
export const merchants = pgTable(
  "merchants",
  {
    id: idColumn(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    businessName: text("business_name").notNull(),
    /** Full name of the person behind the shop. Required on new applications. */
    ownerName: text("owner_name"),
    /** Where the shop is. Required on new applications. */
    shopAddress: text("shop_address"),
    status: text("status").$type<MerchantStatus>().notNull().default("PENDING"),
    /** Percentage off the consumer price for data plans with no per-product price. 0–100. */
    dataDiscountPercent: integer("data_discount_percent").notNull().default(0),
    /** Internal note for admins. Never shown to the merchant. */
    adminNote: text("admin_note"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    userUnique: uniqueIndex("merchants_user_unique").on(t.userId),
    discountRange: check("merchants_discount_range", sql`${t.dataDiscountPercent} >= 0 AND ${t.dataDiscountPercent} <= 100`),
  })
);

/** Optional fixed price for one data plan for one merchant. Overrides the percentage discount. */
export const merchantPrices = pgTable(
  "merchant_prices",
  {
    id: idColumn(),
    merchantId: text("merchant_id")
      .notNull()
      .references(() => merchants.id, { onDelete: "cascade" }),
    serviceProductId: text("service_product_id")
      .notNull()
      .references(() => serviceProducts.id, { onDelete: "restrict" }),
    priceKobo: koboColumn("price_kobo").notNull(),
    ...timestamps,
  },
  (t) => ({
    merchantProductUnique: uniqueIndex("merchant_prices_merchant_product_unique").on(t.merchantId, t.serviceProductId),
    priceNonNegative: check("merchant_prices_price_non_negative", sql`${t.priceKobo} >= 0`),
  })
);

export type Merchant = typeof merchants.$inferSelect;
