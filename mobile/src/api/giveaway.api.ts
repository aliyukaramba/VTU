import { api, call } from "./client";
import type { Network } from "@/types/api";

export type GiveawayPreview = {
  recipientsFound: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  totalAmountKobo: number;
  walletBalanceKobo: number;
  sufficientFunds: boolean;
};

export type GiveawayBatch = { giveawayStatus: string; remainingPending: number; succeeded: number; failed: number };

export type RecipientGroup = { id: string; name: string; memberCount: number };

export const giveawayApi = {
  preview: (input: { rawRecipientInput: string; amountPerRecipientNaira: number }) =>
    call(api.post<GiveawayPreview>("/api/giveaways/preview", input)),

  /** The Idempotency-Key makes a retried create return the same Giveaway instead of a second one. */
  create: (
    input: {
      type: "DATA" | "AIRTIME";
      network: Network;
      serviceProductId?: string;
      amountPerRecipientNaira: number;
      rawRecipientInput: string;
      transactionPin?: string;
    },
    idempotencyKey?: string
  ) =>
    call(
      api.post<{ giveawayId: string }>("/api/giveaways", input, idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined)
    ),

  /** Idempotent: each call processes one batch and returns the current status. */
  process: (id: string) => call(api.post<GiveawayBatch>(`/api/giveaways/${id}/process`)),

  groups: () => call(api.get<{ data: RecipientGroup[] }>("/api/groups")).then((r) => r.data),

  group: (id: string) => call(api.get<{ name: string; members: { phoneNumber: string }[] }>(`/api/groups/${id}`)),
};
