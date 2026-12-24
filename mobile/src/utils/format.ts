export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
}

export function initials(first?: string | null, last?: string | null, fallback = "?"): string {
  const value = `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
  return value || fallback;
}

export function serviceLabel(type: string, service: string | null): string {
  const labels: Record<string, string> = {
    AIRTIME: "Airtime",
    DATA: "Data",
    ELECTRICITY: "Electricity",
    CABLE: "Cable TV",
    GIVEAWAY: "Send to many",
    WALLET_FUNDING: "Wallet funding",
    REFUND: "Refund",
  };
  return labels[type] ?? service ?? type;
}
