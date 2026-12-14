import Constants from "expo-constants";

type Extra = { apiBaseUrl?: string; appEnv?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

const baseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? extra.apiBaseUrl ?? "").replace(/\/+$/, "");

if (!baseUrl) {
  // Fail loudly in development; in production a missing base URL is a build misconfiguration.
  console.warn("[config] EXPO_PUBLIC_API_BASE_URL is not set. API calls will fail.");
}

export const env = {
  apiBaseUrl: baseUrl,
  appEnv: (process.env.EXPO_PUBLIC_APP_ENV ?? extra.appEnv ?? "development") as "development" | "preview" | "production",
  // Long enough for a cold server start (the first request after idle can take 20+ seconds).
  requestTimeoutMs: 40_000,
} as const;
