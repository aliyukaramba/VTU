import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { idColumn, timestamps } from "./_shared";
import { accountTypeEnum, teamRoleEnum, userStatusEnum } from "./enums";

export const users = pgTable(
  "users",
  {
    id: idColumn(),
    email: text("email").notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    phoneNumber: text("phone_number"), // normalized E.164, see lib/security/phone.ts
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    passwordHash: text("password_hash").notNull(), // argon2id
    status: userStatusEnum("status").notNull().default("PENDING_VERIFICATION"),
    accountType: accountTypeEnum("account_type").notNull().default("CONSUMER"),
    transactionPinHash: text("transaction_pin_hash"), // argon2id, nullable until set
    twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
    twoFactorSecret: text("two_factor_secret"), // encrypted at rest, not plaintext TOTP secret
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    lastLoginIp: text("last_login_ip"),
    deletionScheduledAt: timestamp("deletion_scheduled_at", { withTimezone: true }), // set when the user asks to delete; purged after the grace period
    referralCode: text("referral_code"), // this user's shareable referral code; generated lazily, nullable until first use
    ...timestamps,
  },
  (t) => ({
    emailUnique: uniqueIndex("users_email_unique").on(t.email),
    phoneUnique: uniqueIndex("users_phone_unique").on(t.phoneNumber),
    statusIdx: index("users_status_idx").on(t.status),
    referralCodeUnique: uniqueIndex("users_referral_code_unique").on(t.referralCode),
  })
);

export const profiles = pgTable(
  "profiles",
  {
    id: idColumn(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    firstName: text("first_name"),
    lastName: text("last_name"),
    avatarUrl: text("avatar_url"),
    dateOfBirth: text("date_of_birth"), // YYYY-MM-DD, KYC-optional at this phase
    address: jsonb("address").$type<{
      line1?: string;
      city?: string;
      state?: string;
    }>(),
    ...timestamps,
  },
  (t) => ({
    userIdUnique: uniqueIndex("profiles_user_id_unique").on(t.userId),
  })
);

/**
 * Static permission catalogue (VIEW_WALLET, MAKE_TRANSACTION, etc. — see
 * spec §45). Seeded once via migration/seed script, not created at runtime.
 */
export const permissions = pgTable(
  "permissions",
  {
    id: idColumn(),
    key: text("key").notNull(), // e.g. "MAKE_TRANSACTION"
    description: text("description").notNull(),
    ...timestamps,
  },
  // Required: the seed script's ON CONFLICT (key) needs a unique index
  // to target, and getPlatformPermissionKeys assumes keys are unique.
  (t) => ({ keyUnique: uniqueIndex("permissions_key_unique").on(t.key) })
);

export const roles = pgTable(
  "roles",
  {
    id: idColumn(),
    key: text("key").notNull(), // e.g. "SUPER_ADMIN", "SUPPORT_AGENT"
    description: text("description").notNull(),
    isSystemRole: boolean("is_system_role").notNull().default(false),
    ...timestamps,
  },
  (t) => ({ keyUnique: uniqueIndex("roles_key_unique").on(t.key) })
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: idColumn(),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: text("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => ({
    unique: uniqueIndex("role_permissions_unique").on(t.roleId, t.permissionId),
  })
);

/** Platform-level roles (admin console), distinct from business team roles below. */
export const userRoles = pgTable(
  "user_roles",
  {
    id: idColumn(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => ({
    unique: uniqueIndex("user_roles_unique").on(t.userId, t.roleId),
  })
);

export const businesses = pgTable(
  "businesses",
  {
    id: idColumn(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    rcNumber: text("rc_number"), // CAC registration, optional at onboarding
    supportEmail: text("support_email"),
    isVerified: boolean("is_verified").notNull().default(false),
    ...timestamps,
  },
  (t) => ({
    slugUnique: uniqueIndex("businesses_slug_unique").on(t.slug),
  })
);

export const businessMembers = pgTable(
  "business_members",
  {
    id: idColumn(),
    businessId: text("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: teamRoleEnum("role").notNull().default("STAFF"),
    invitedByUserId: text("invited_by_user_id").references(() => users.id),
    invitedAt: timestamp("invited_at", { withTimezone: true }).notNull().defaultNow(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => ({
    unique: uniqueIndex("business_members_unique").on(t.businessId, t.userId),
  })
);
