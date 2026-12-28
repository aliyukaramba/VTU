/** Shapes returned by the existing SC Data backend and the /api/mobile/* endpoints added for this app. */

export type TransactionType = "DATA" | "AIRTIME" | "ELECTRICITY" | "CABLE" | "GIVEAWAY" | "WALLET_FUNDING" | "REFUND";
export type TransactionStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCESS"
  | "FAILED"
  | "PENDING_RECONCILIATION"
  | "REFUNDED"
  | "CANCELLED";
export type Network = "MTN" | "GLO" | "AIRTEL" | "9MOBILE";
export type CableProvider = "DSTV" | "GOTV" | "STARTIMES";
export type MeterType = "PREPAID" | "POSTPAID";

export type AuthUser = { id: string; email: string; accountType: "CONSUMER" | "BUSINESS" };

export type LoginResponse = { token: string; expiresAt: string; user: AuthUser };
export type RefreshResponse = { token: string; expiresAt: string };

export type MeResponse = {
  account: {
    id: string;
    email: string;
    phoneNumber: string | null;
    accountType: "CONSUMER" | "BUSINESS";
    status: "ACTIVE" | "SUSPENDED" | "PENDING_VERIFICATION" | "DEACTIVATED";
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    hasTransactionPin: boolean;
    deletionScheduledAt: string | null;
  };
  profile: {
    firstName: string;
    lastName: string;
    dateOfBirth: string | null;
    address: { line1?: string; city?: string; state?: string } | null;
  } | null;
  wallet: { balanceKobo: number; reservedKobo: number; currency: string; isFrozen: boolean } | null;
  stats: { transactionCount: number };
};

export type TransactionSummary = {
  id: string;
  type: TransactionType;
  service: string | null;
  status: TransactionStatus;
  amountKobo: number;
  currency: string;
  clientReference: string;
  createdAt: string;
  completedAt: string | null;
};

export type TransactionDetail = TransactionSummary & {
  providerReference: string | null;
  /** Readable service name, e.g. "MTN Airtime". */
  serviceName: string;
  /** Phone, meter or smartcard number the service went to. Null when there is none. */
  recipient: string | null;
  /** Plain-language reason for a failed transaction, or null. */
  failureReason?: string | null;
};

export type TransactionPage = { data: TransactionSummary[]; nextCursor: string | null };

export type PurchaseResponse = {
  transactionId: string;
  status: TransactionStatus;
  message: string;
  /** Plain-language reason when a purchase fails. Null when none is safe to show. */
  reason?: string | null;
};

export type DataPlan = {
  id: string;
  network: Network;
  name: string;
  capacity: string;
  validity: string;
  priceKobo: number;
  isPromotional: boolean;
  merchantPrice?: boolean;
};

export type CablePackage = { id: string; name: string; priceKobo: number; isPromotional: boolean };

export type ElectricityVerifyResponse = {
  customerName: string;
  address: string | null;
  minPurchaseNaira: number | null;
};

export type CableVerifyResponse = {
  customerName: string;
  currentBouquet: string | null;
  status: string | null;
};

export type FundResponse = { authorizationUrl: string; internalReference: string };
export type FundVerifyResponse = { status: "SUCCESS" | "FAILED" | "PENDING"; amountKobo: number };
/** A wallet top-up the customer started but did not finish. They can reopen or cancel it. */
export type OpenFunding = { internalReference: string; amountKobo: number; authorizationUrl: string };

export type NotificationRow = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type ProfileUpdate = {
  firstName: string;
  lastName: string;
  dateOfBirth?: string;
  address?: { line1?: string; city?: string; state?: string };
};

export type NetworkStatus = {
  network: Network;
  status: "OK" | "SLOW";
  successPct: number;
  sample: number;
};
