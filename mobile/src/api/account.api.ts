import { api, call } from "./client";
import type { MeResponse, ProfileUpdate } from "@/types/api";

export const accountApi = {
  me: () => call(api.get<MeResponse>("/api/mobile/me")),
  updateProfile: (input: ProfileUpdate) => call(api.patch<{ ok: boolean }>("/api/profile", input)),
  changePassword: (input: { currentPassword: string; newPassword: string }) =>
    call(api.post<{ ok: boolean }>("/api/profile/password", input)),
  setTransactionPin: (input: { currentPin?: string; newPin: string }) =>
    call(api.post<{ ok?: boolean; error?: string }>("/api/settings/pin", input)),
  sendVerificationCode: (channel: "EMAIL" | "PHONE") =>
    call(api.post<{ ok: boolean }>("/api/profile/verification/send", { channel })),
  confirmVerificationCode: (channel: "EMAIL" | "PHONE", code: string) =>
    call(api.post<{ ok: boolean }>("/api/profile/verification/confirm", { channel, code })),
  requestDeletion: (input: { password: string; acknowledgedForfeit: boolean }) =>
    call(api.post<{ ok: boolean; scheduledAt: string }>("/api/account/delete", input)),
  cancelDeletion: () => call(api.post<{ ok: boolean }>("/api/account/delete/cancel")),
};
