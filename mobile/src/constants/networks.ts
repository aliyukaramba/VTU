import type { Network } from "@/types/api";

/**
 * Network list for airtime and data. The backend validates these exact values (zod enum in
 * app/api/airtime/purchase and app/api/data/plans). There is no list endpoint, so this mirrors
 * that enum. Plans and prices are NOT here; they always come from /api/data/plans.
 */
/** Approximate network brand colours. Tweak the hex values here if they differ from the logos you use. */
export type NetworkBrand = { bg: string; fg: string };

export const NETWORKS: { value: Network; label: string; brand: NetworkBrand }[] = [
  { value: "MTN", label: "MTN", brand: { bg: "#FFCC00", fg: "#000000" } },
  { value: "GLO", label: "Glo", brand: { bg: "#00A651", fg: "#FFFFFF" } },
  { value: "AIRTEL", label: "Airtel", brand: { bg: "#E40000", fg: "#FFFFFF" } },
  { value: "9MOBILE", label: "9mobile", brand: { bg: "#006B3F", fg: "#FFFFFF" } },
];
