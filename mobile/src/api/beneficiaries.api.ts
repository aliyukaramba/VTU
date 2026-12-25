import { api, call } from "./client";
import type { Network } from "@/types/api";

export type Beneficiary = { id: string; nickname: string; phone: string; network: Network };

export const beneficiariesApi = {
  list: () => call(api.get<{ data: Beneficiary[] }>("/api/mobile/beneficiaries")).then((r) => r.data),
  create: (input: { nickname: string; phone: string; network: Network }) =>
    call(api.post<{ data: Beneficiary }>("/api/mobile/beneficiaries", input)).then((r) => r.data),
  remove: (id: string) => call(api.delete<{ ok: boolean }>(`/api/mobile/beneficiaries/${id}`)),
};
