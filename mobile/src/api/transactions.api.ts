import { api, call } from "./client";
import type { TransactionDetail, TransactionPage, TransactionStatus, TransactionType } from "@/types/api";

export type TransactionQuery = {
  cursor?: string | null;
  limit?: number;
  type?: TransactionType;
  status?: TransactionStatus;
  q?: string;
};

export const transactionsApi = {
  list: (query: TransactionQuery) =>
    call(
      api.get<TransactionPage>("/api/mobile/transactions", {
        params: {
          limit: query.limit ?? 20,
          ...(query.cursor ? { cursor: query.cursor } : {}),
          ...(query.type ? { type: query.type } : {}),
          ...(query.status ? { status: query.status } : {}),
          ...(query.q ? { q: query.q } : {}),
        },
      })
    ),
  get: (id: string) => call(api.get<TransactionDetail>(`/api/mobile/transactions/${encodeURIComponent(id)}`)),
};
