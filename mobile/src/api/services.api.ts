import { api, call } from "./client";
import type {
  CablePackage,
  CableProvider,
  CableVerifyResponse,
  DataPlan,
  ElectricityVerifyResponse,
  MeterType,
  Network,
  PurchaseResponse,
} from "@/types/api";

/** Sends the per-purchase Idempotency-Key header so a repeated request can never debit twice. */
const keyed = (idempotencyKey?: string) => (idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined);

export const servicesApi = {
  airtimePurchase: (input: { network: Network; phoneNumber: string; amountNaira: number; transactionPin?: string; scAmount?: number }, idempotencyKey?: string) =>
    call(api.post<PurchaseResponse>("/api/airtime/purchase", input, keyed(idempotencyKey))),

  /** Without a network, returns the plans for every network (used by the Giveaway, which picks each recipient's network). */
  dataPlans: (network?: Network) =>
    call(api.get<{ data: DataPlan[] }>("/api/data/plans", { params: network ? { network } : undefined })).then((r) => r.data),
  dataPurchase: (input: { serviceProductId: string; phoneNumber: string; transactionPin?: string; scAmount?: number }, idempotencyKey?: string) =>
    call(api.post<PurchaseResponse>("/api/data/purchase", input, keyed(idempotencyKey))),

  electricityVerify: (input: { discoCode: string; meterNumber: string; meterType: MeterType }) =>
    call(api.post<ElectricityVerifyResponse>("/api/electricity/verify", input)),
  electricityPurchase: (
    input: {
      discoCode: string;
      meterNumber: string;
      meterType: MeterType;
      amountNaira: number;
      phoneNumber: string;
      transactionPin?: string;
    },
    idempotencyKey?: string
  ) => call(api.post<PurchaseResponse>("/api/electricity/purchase", input, keyed(idempotencyKey))),

  cablePackages: (provider: CableProvider) =>
    call(api.get<{ data: CablePackage[] }>("/api/cable/packages", { params: { provider } })).then((r) => r.data),
  cableVerify: (input: { cableProvider: CableProvider; smartcardNumber: string }) =>
    call(api.post<CableVerifyResponse>("/api/cable/verify", input)),
  cablePurchase: (
    input: {
      cableProvider: CableProvider;
      smartcardNumber: string;
      serviceProductId: string;
      phoneNumber: string;
      transactionPin?: string;
    },
    idempotencyKey?: string
  ) => call(api.post<PurchaseResponse>("/api/cable/purchase", input, keyed(idempotencyKey))),
};
