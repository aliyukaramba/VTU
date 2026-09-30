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

  AMIGO_API_BASE_URL: z.string().url().default("https://amigo.ng/api"),
  AMIGO_API_KEY: z.string().min(1),
  AMIGO_ENVIRONMENT: z.enum(["test", "live"]).default("test"),
  AMIGO_IP_WHITELIST_ENABLED: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
  AMIGO_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),

  PRIMARY_DATA_PROVIDER: z.string().default("amigo"),
  FALLBACK_DATA_PROVIDER: z.string().optional(),
  PRIMARY_AIRTIME_PROVIDER: z.string().optional(),
  PRIMARY_ELECTRICITY_PROVIDER: z.string().optional(),
  PRIMARY_CABLE_PROVIDER: z.string().optional(),
  MAX_CONCURRENT_PROVIDER_REQUESTS: z.coerce.number().int().positive().default(5),

  PAYSTACK_SECRET_KEY: z.string().optional(),
  PAYSTACK_WEBHOOK_SECRET: z.string().optional(),
  FLUTTERWAVE_SECRET_KEY: z.string().optional(),
  FLUTTERWAVE_WEBHOOK_SECRET: z.string().optional(),

  REDIS_URL: z.string().optional(),

  WEBHOOK_SIGNING_SECRET: z.string().optional(),

  MAINTENANCE_MODE: z
    .string()
    .default("false")
    .transform((v) => v === "true"),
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
  AMIGO_API_KEY: "build-placeholder-key",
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
