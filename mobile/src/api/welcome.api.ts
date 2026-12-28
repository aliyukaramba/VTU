import { api, call } from "./client";
import { getDeviceId } from "@/storage/device-id";

export type WelcomeResponse = {
  id: string;
  /** Null when the popup is off, the account is too old, or the bonus was already claimed. */
  popup: { title: string; message: string; bonus: { amountSc: number; canClaim: boolean } | null } | null;
};

export type ClaimWelcomeResponse = { claimed: true; amountSc: number; alreadyClaimed: boolean };

export const welcomeApi = {
  get: () => call(api.get<WelcomeResponse>("/api/welcome")),
  claim: async () => {
    const deviceId = await getDeviceId();
    return call(api.post<ClaimWelcomeResponse>("/api/welcome/claim", {}, { headers: { "X-Device-Id": deviceId } }));
  },
};
