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

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    throw new Error(
      "Invalid or missing environment variables — see the list above and check .env.example"
    );
  }
  return parsed.data;
}

// Validated once per process. In dev this throws immediately and loudly
// instead of failing deep inside a provider call at 2am.
export const env = loadEnv();
