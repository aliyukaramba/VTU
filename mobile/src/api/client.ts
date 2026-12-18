import { Platform } from "react-native";
import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from "axios";
import { env } from "@/config/env";
import { useAuthStore } from "@/store/auth.store";
import { toApiError } from "./errors";
import type { RefreshResponse } from "@/types/api";

/**
 * One Axios instance for the whole app.
 *  - attaches the bearer token from memory (which mirrors SecureStore);
 *  - on 401, refreshes ONCE per burst of requests (single-flight), then retries the original call;
 *  - if refresh fails, clears the session so the auth gate sends the user to sign-in.
 */
export const api = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.requestTimeoutMs,
  // X-Client-Platform lets the server split purchases into app and web for analytics.
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Client-Platform": Platform.OS === "ios" ? "ios-app" : "android-app",
  },
});

const AUTH_PATHS = ["/api/mobile/auth/login", "/api/mobile/auth/refresh", "/api/auth/"];

let refreshInFlight: Promise<string | null> | null = null;

async function refreshToken(currentToken: string): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = axios
      .post<RefreshResponse>(`${env.apiBaseUrl}/api/mobile/auth/refresh`, undefined, {
        headers: { Authorization: `Bearer ${currentToken}` },
        timeout: env.requestTimeoutMs,
      })
      .then(async (res) => {
        await useAuthStore.getState().replaceToken(res.data.token);
        return res.data.token;
      })
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().token;
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retried?: boolean }) | undefined;
    const url = original?.url ?? "";
    const isAuthCall = AUTH_PATHS.some((p) => url.includes(p));

    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      const current = useAuthStore.getState().token;
      if (current) {
        const next = await refreshToken(current);
        if (next) {
          original.headers = { ...(original.headers as object), Authorization: `Bearer ${next}` };
          return api.request(original);
        }
      }
      await useAuthStore.getState().signOut();
    }
    return Promise.reject(toApiError(error));
  }
);

/** Run any API call and get a normalised ApiError on failure. */
export async function call<T>(promise: Promise<{ data: T }>): Promise<T> {
  try {
    const res = await promise;
    return res.data;
  } catch (err) {
    throw toApiError(err);
  }
}
