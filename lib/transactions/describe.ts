import { formatNaira } from "@/lib/wallet/money";

/**
 * Plain-language details for a transaction: the service name, and who it was sent to.
 * Used by push notifications and the receipt API so the wording stays consistent.
 */

const NETWORK_NAMES: Record<string, string> = {
  MTN: "MTN",
  GLO: "Glo",
  AIRTEL: "Airtel",
  "9MOBILE": "9mobile",
};

const DISCO_NAMES: Record<string, string> = {
  IKEDC: "Ikeja Electric",
  EKEDC: "Eko Electric",
  AEDC: "Abuja Electric",
  PHED: "Port Harcourt Electric",
  KEDCO: "Kano Electric",
  JED: "Jos Electric",
  IBEDC: "Ibadan Electric",
  EEDC: "Enugu Electric",
  KAEDC: "Kaduna Electric",
  BEDC: "Benin Electric",
};

const CABLE_NAMES: Record<string, string> = {
  DSTV: "DStv",
  GOTV: "GOtv",
  STARTIMES: "StarTimes",
};

/** A readable name such as "MTN Airtime", "Glo Data" or "Ikeja Electric (prepaid)". */
export function describeService(type: string, service: string | null, metadata?: Record<string, unknown> | null): string {
  const prefix = (service ?? "").split("_")[0] ?? "";
  switch (type) {
    case "AIRTIME":
      return `${NETWORK_NAMES[prefix] ?? (prefix || "Network")} Airtime`;
    case "DATA":
      return `${NETWORK_NAMES[prefix] ?? (prefix || "Network")} Data`;
    case "ELECTRICITY": {
      const disco = (metadata?.discoCode as string | undefined) ?? prefix;
      const meterType = (metadata?.meterType as string | undefined)?.toLowerCase();
      const name = DISCO_NAMES[disco] ?? "Electricity";
      return meterType ? `${name} (${meterType})` : name;
    }
    case "CABLE": {
      const provider = (metadata?.cableProvider as string | undefined) ?? prefix;
      return `${CABLE_NAMES[provider] ?? "Cable TV"} subscription`;
    }
    case "GIVEAWAY":
      return "Giveaway";
    case "WALLET_FUNDING":
      return "Wallet funding";
    case "REFUND":
      return "Refund";
    default:
      return service ?? type;
  }
}

/** The number or meter or smartcard the service was sent to, or null when there is none. */
export function recipientOf(type: string, metadata?: Record<string, unknown> | null): string | null {
  const value =
    type === "ELECTRICITY"
      ? metadata?.meterNumber
      : type === "CABLE"
        ? metadata?.smartcardNumber
        : metadata?.recipient;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Hides the middle of a number for notifications, e.g. 0803 ••• 4567. Short values are returned as they are. */
export function maskRecipient(value: string): string {
  if (value.length <= 7) return value;
  return `${value.slice(0, 4)} ••• ${value.slice(-4)}`;
}

export type NotifiedRow = { type: string; service: string | null; metadata: Record<string, unknown> | null };

/** Customer-facing wording for a successful purchase, including the service and who it went to. */
export function purchaseSucceededBody(row: NotifiedRow, amountKobo: number): string {
  const service = describeService(row.type, row.service, row.metadata);
  const to = recipientOf(row.type, row.metadata);
  const target = to ? ` to ${maskRecipient(to)}` : "";
  return `${formatNaira(amountKobo)} ${service}${target} was completed successfully.`;
}

/** Customer-facing wording for a failed purchase that has been refunded. */
export function purchaseFailedBody(row: NotifiedRow, amountKobo: number): string {
  const service = describeService(row.type, row.service, row.metadata);
  const to = recipientOf(row.type, row.metadata);
  const target = to ? ` to ${maskRecipient(to)}` : "";
  return `Your ${formatNaira(amountKobo)} ${service} request${target} could not be completed. The amount has been refunded to your wallet.`;
}
