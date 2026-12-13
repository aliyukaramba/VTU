import { api, call } from "./client";
import type { FundResponse, FundVerifyResponse } from "@/types/api";

export const walletApi = {
  fund: (amountNaira: number) => call(api.post<FundResponse>("/api/wallet/fund", { amountNaira, client: "mobile" })),
  verifyFunding: (reference: string) =>
    call(api.get<FundVerifyResponse>("/api/wallet/fund/verify", { params: { reference } })),
};
