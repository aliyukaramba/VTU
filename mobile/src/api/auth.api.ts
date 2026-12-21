import { api, call } from "./client";
import type { LoginResponse, RefreshResponse } from "@/types/api";

export type LoginInput = { identifier: string; password: string; totp?: string };
export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  referralCode?: string;
};

export const authApi = {
  login: (input: LoginInput) => call(api.post<LoginResponse>("/api/mobile/auth/login", input)),
  refreshWith: (token: string) =>
    call(api.post<RefreshResponse>("/api/mobile/auth/refresh", undefined, { headers: { Authorization: `Bearer ${token}` } })),
  register: (input: RegisterInput) =>
    call(api.post<{ id: string; email: string; status: string }>("/api/auth/signup", input)),
  forgotPassword: (email: string) =>
    call(api.post<{ ok: boolean; message: string }>("/api/auth/forgot-password", { email })),
  resetPassword: (input: { email: string; code: string; newPassword: string }) =>
    call(api.post<{ ok: boolean }>("/api/auth/reset-password", input)),
};
