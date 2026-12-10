import { z } from "zod";

/**
 * Every environment variable the app depends on, validated once at
 * import time. This is what stands between "forgot to set a secret in
 * Vercel" and a silent runtime failure or, worse, an insecure fallback.
 * Import `env` instead of reading `process.env` directly anywhere else
 * in the codebase.
 */
const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  NEXTAUTH_SECRET: z.string().min(32),
  JWT_SIGNING_SECRET: z.string().min(32),
  PIN_HASH_PEPPER: z.string().min(16),
  ENCRYPTION_KEY: z.string().min(1), // base64-encoded 32-byte key; see lib/security/encryption.ts

  SMARTTECK_API_BASE_URL: z.string().url().default("https://app.lalita.ng"),
  SMARTTECK_API_TOKEN: z.string().min(1),
  SMARTTECK_WEBHOOK_SECRET: z.string().min(1),
  SMARTTECK_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),

  // Which provider sells mobile data. "smartteck" keeps the existing behaviour; "boltnet" switches
  // new data purchases to Boltnet. Pending purchases always requery the provider that handled them.
  DATA_PROVIDER: z.enum(["smartteck", "boltnet"]).default("smartteck"),
  BOLTNET_API_BASE_URL: z.string().url().default("https://api.boltnet.com.ng"),
  BOLTNET_API_KEY: z.string().optional(), // Bearer token from Boltnet dashboard → Settings
  BOLTNET_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),

  // VTpass: airtime, electricity and cable. Optional so the app still boots for data-only setups;
  // VtpassClient throws a clear error the first time an unconfigured service is used.
  VTPASS_ENVIRONMENT: z.enum(["sandbox", "live"]).default("sandbox"),
  VTPASS_API_BASE_URL: z.string().url().optional(), // override; defaults follow VTPASS_ENVIRONMENT
  VTPASS_API_KEY: z.string().optional(),
  VTPASS_PUBLIC_KEY: z.string().optional(), // PK_… — sent on GET requests
  VTPASS_SECRET_KEY: z.string().optional(), // SK_… — sent on POST requests
  VTPASS_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),

  MAX_CONCURRENT_PROVIDER_REQUESTS: z.coerce.number().int().positive().default(5),

  TOPIFY_PUBLIC_KEY: z.string().optional(),
  TOPIFY_SECRET_KEY: z.string().optional(),
  TOPIFY_WEBHOOK_SECRET: z.string().optional(),

  REDIS_URL: z.string().optional(),

  WEBHOOK_SIGNING_SECRET: z.string().optional(),

  // Verification codes. Email goes through Resend; SMS through the provider
  // adapter in lib/verification/delivery.ts. Both optional: with neither set,
  // sending a code fails with a clear message instead of pretending to work.
  APP_NAME: z.string().optional(), // shown in authenticator apps and emails; defaults to the site's hostname
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(), // e.g. "Your App <no-reply@yourdomain.com>"
  SMS_PROVIDER_API_KEY: z.string().optional(),
  SMS_SENDER_ID: z.string().optional(),
  // Termii assigns each account its own base URL (shown on the dashboard). Default is the common Nigerian one.
  SMS_BASE_URL: z.string().url().default("https://api.ng.termii.com"),
  // "dnd" reaches every number and is what Termii requires for OTPs; it must be activated on your account.
  // "generic" is promotional-only and skips DND numbers.
  SMS_CHANNEL: z.enum(["dnd", "generic"]).default("dnd"),

  // Admin self-registration (/admin-signup). Disabled unless a long invite
  // code is set. The role is capped below SUPER_ADMIN on purpose: the first
  // super admin always comes from `npm run db:make-admin`.
  ADMIN_SIGNUP_CODE: z.string().min(24).optional(),
  ADMIN_SIGNUP_ROLE: z.enum(["SUPPORT_AGENT", "RISK_ANALYST", "FINANCE_ADMIN"]).default("SUPPORT_AGENT"),

  // When "true", staff must have two-factor sign-in switched on to use /admin.
  REQUIRE_ADMIN_2FA: z
    .string()
    .default("false")
    .transform((v) => v === "true"),

  MAINTENANCE_MODE: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
}).superRefine((value, ctx) => {
  // Fail at boot, not on the first customer's purchase.
  if (value.DATA_PROVIDER === "boltnet" && !value.BOLTNET_API_KEY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["BOLTNET_API_KEY"],
      message: "BOLTNET_API_KEY is required when DATA_PROVIDER=boltnet",
    });
  }
});

export type Env = z.infer<typeof envSchema>;

/**
 * `next build` imports every route module to collect page data, so this
 * file is evaluated at build time — where runtime secrets may legitimately
 * be absent. During the build phase only, missing values are filled with
 * inert placeholders (real values always win) so the build can finish.
 * Nothing at build time connects to the DB or calls a provider. At runtime
 * (NEXT_PHASE is not the build phase) validation is strict and throws.
 */
const BUILD_PLACEHOLDERS: Record<string, string> = {
  DATABASE_URL: "postgresql://build:build@localhost:5432/build",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  NEXTAUTH_SECRET: "build-placeholder-secret-at-least-32-chars",
  JWT_SIGNING_SECRET: "build-placeholder-secret-at-least-32-chars",
  PIN_HASH_PEPPER: "build-placeholder-pepper",
  ENCRYPTION_KEY: "build-placeholder-key",
  SMARTTECK_API_TOKEN: "build-placeholder-key",
  SMARTTECK_WEBHOOK_SECRET: "build-placeholder-webhook-secret",
};

const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (parsed.success) return parsed.data;

  if (isBuildPhase) {
    console.warn(
      "[env] Missing/invalid env vars during build (set them in Vercel → Settings → Environment Variables):",
      Object.keys(parsed.error.flatten().fieldErrors).join(", ")
    );
    const lenient = envSchema.safeParse({ ...BUILD_PLACEHOLDERS, ...process.env });
    if (lenient.success) return lenient.data;
    // A var is present but malformed (e.g. a bad URL): fall back to placeholders for it too.
    const bad = Object.keys(lenient.error.flatten().fieldErrors);
    const patched: Record<string, string | undefined> = { ...BUILD_PLACEHOLDERS, ...process.env };
    for (const key of bad) patched[key] = BUILD_PLACEHOLDERS[key] ?? undefined;
    const retry = envSchema.safeParse(patched);
    if (retry.success) return retry.data;
  }

  const fieldErrors = parsed.error.flatten().fieldErrors;
  console.error("Invalid environment configuration:", fieldErrors);
  // Names only (never values) so the cause is visible in Vercel's runtime logs.
  throw new Error(
    `Invalid or missing environment variables: ${Object.keys(fieldErrors).join(", ")} — check .env.example`
  );
}

// Validated once per process. In dev this throws immediately and loudly
// instead of failing deep inside a provider call at 2am.
export const env = loadEnv();
