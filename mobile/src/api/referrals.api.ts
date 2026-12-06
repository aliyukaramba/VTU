import { api, call } from "./client";

export type ReferralSummary = {
  code: string;
  sc: { balanceSc: number; isFrozen: boolean };
  stats: { referredCount: number; rewardedCount: number; totalEarnedSc: number };
  program: { enabled: boolean; rewardSc: number };
};

export const referralsApi = {
  me: () => call(api.get<ReferralSummary>("/api/referrals/me")),
};
