import { api, call } from "./client";
import type { NetworkStatus } from "@/types/api";

export const networkApi = {
  status: () => call(api.get<{ data: NetworkStatus[] }>("/api/network-status")),
};
