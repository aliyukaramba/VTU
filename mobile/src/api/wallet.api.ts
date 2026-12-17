import { api, call } from "./client";
import type { FundResponse, FundVerifyResponse, OpenFunding } from "@/types/api";

export const walletApi = {
  fund: (amountNaira: number) => call(api.post<FundResponse>("/api/wallet/fund", { amountNaira })),
  verifyFunding: (reference: string) =>
    call(api.get<FundVerifyResponse>("/api/wallet/fund/verify", { params: { reference } })),
  openFunding: () => call(api.get<{ pending: OpenFunding | null }>("/api/wallet/fund/open")),
  cancelFunding: (internalReference: string) => call(api.post<{ ok: true }>("/api/wallet/fund/cancel", { internalReference })),
};
