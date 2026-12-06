import type { Network } from "@/types/api";

/**
 * Network list for airtime and data. The backend validates these exact values (zod enum in
 * app/api/airtime/purchase and app/api/data/plans). There is no list endpoint, so this mirrors
 * that enum. Plans and prices are NOT here; they always come from /api/data/plans.
 */
export const NETWORKS: { value: Network; label: string }[] = [
  { value: "MTN", label: "MTN" },
  { value: "GLO", label: "Glo" },
  { value: "AIRTEL", label: "Airtel" },
  { value: "9MOBILE", label: "9mobile" },
];
