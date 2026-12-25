import { api, call } from "./client";

export type SpendType = "AIRTIME" | "DATA" | "ELECTRICITY" | "CABLE" | "GIVEAWAY";

export type SpendingSummary = {
  currentMonth: string;
  months: { month: string; totalKobo: number; count: number }[];
  currentMonthByType: Record<SpendType, number>;
};

export const spendingApi = {
  summary: () => call(api.get<{ data: SpendingSummary }>("/api/mobile/spending")).then((r) => r.data),
};
