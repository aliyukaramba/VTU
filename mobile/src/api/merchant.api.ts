import { api, call } from "./client";

export type MerchantStatusValue = "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";

export type MerchantInfo = {
  status: MerchantStatusValue;
  businessName: string;
  dataDiscountPercent: number | null;
  approvedAt: string | null;
};

export type MerchantSale = {
  id: string;
  createdAt: string;
  status: string;
  service: string;
  amountKobo: number;
  recipient: string | null;
  clientReference: string;
};

export const merchantApi = {
  me: () => call(api.get<{ data: MerchantInfo | null }>("/api/merchant")),
  apply: (details: { businessName: string; ownerName: string; shopAddress: string }) =>
    call(api.post<{ data: { status: MerchantStatusValue } }>("/api/merchant", details)),
  sales: () => call(api.get<{ data: MerchantSale[] }>("/api/merchant/sales")),
};
