import type { TransactionStatus, TransactionType } from "@/types/api";

export const queryKeys = {
  me: ["me"] as const,
  transactions: (filters: { type?: TransactionType; status?: TransactionStatus; q?: string }) =>
    ["transactions", filters] as const,
  transactionsAll: ["transactions"] as const,
  transaction: (id: string) => ["transaction", id] as const,
  dataPlans: (network: string) => ["data-plans", network] as const,
  cablePackages: (provider: string) => ["cable-packages", provider] as const,
  notifications: ["notifications"] as const,
  unreadCount: ["notifications", "unread"] as const,
  promotions: ["promotions"] as const,
  socialLinks: ["socialLinks"] as const,
  referrals: ["referrals"] as const,
  renewals: ["renewals"] as const,
  spending: ["spending"] as const,
  beneficiaries: ["beneficiaries"] as const,
};
