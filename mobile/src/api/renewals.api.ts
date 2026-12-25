import { api, call } from "./client";

export type RenewalItem = {
  kind: "ELECTRICITY" | "CABLE";
  /** Full meter or smartcard number. Mask it when showing it on screen. */
  reference: string;
  lastPurchasedAt: string;
  lastAmountKobo: number;
  /** The purchase fields needed to buy again. */
  details: Record<string, unknown>;
};

export const renewalsApi = {
  list: () => call(api.get<{ data: RenewalItem[] }>("/api/mobile/renewals")).then((r) => r.data),
};
