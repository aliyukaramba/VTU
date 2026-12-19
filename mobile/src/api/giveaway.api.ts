import { api, call } from "./client";
import type { Network } from "@/types/api";

export type GiveawayPreview = {
  sendableCount: number;
  skipped: { raw: string; reason: string }[];
  duplicateCount: number;
  networkCounts: Record<Network, number>;
  totalAmountKobo: number;
  walletBalanceKobo: number;
  sufficientFunds: boolean;
};

/** What to send. The network is never sent: each recipient's network is detected from their number. */
export type GiveawayRequest =
  | { type: "DATA"; dataSize: string; rawRecipientInput: string; transactionPin?: string }
  | { type: "AIRTIME"; amountPerRecipientNaira: number; rawRecipientInput: string; transactionPin?: string };

export type GiveawayBatch = { giveawayStatus: string; remainingPending: number; succeeded: number; failed: number };

export type RecipientGroup = { id: string; name: string; memberCount: number };

export const giveawayApi = {
  preview: (input: Omit<GiveawayRequest, "transactionPin">) =>
    call(api.post<GiveawayPreview>("/api/giveaways/preview", input)),

  create: (input: GiveawayRequest) => call(api.post<{ giveawayId: string }>("/api/giveaways", input)),

  /** Idempotent: each call processes one batch and returns the current status. */
  process: (id: string) => call(api.post<GiveawayBatch>(`/api/giveaways/${id}/process`)),

  groups: () => call(api.get<{ data: RecipientGroup[] }>("/api/groups")).then((r) => r.data),

  group: (id: string) => call(api.get<{ name: string; members: { phoneNumber: string }[] }>(`/api/groups/${id}`)),
};
