import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { platformSettings } from "@/lib/db/schema";
import { TtlCache } from "@/lib/cache/ttl-cache";
import { recordAuditLog } from "@/lib/security/audit";
import { isProviderEnabledForService } from "@/lib/providers/availability";

export const SERVICE_KEYS = ["DATA", "AIRTIME", "ELECTRICITY", "CABLE", "GIVEAWAY"] as const;
export type ServiceKey = (typeof SERVICE_KEYS)[number];
export type ServiceAvailability = "ACTIVE" | "PAUSED" | "MAINTENANCE";

const availability = z.enum(["ACTIVE", "PAUSED", "MAINTENANCE"]);
const kobo = (max: number) => z.number().int().min(0).max(max);
// Empty means "don't show this link". Anything else must be https.
const socialLink = z
  .string()
  .trim()
  .max(500, "Keep the link under 500 characters.")
  .refine((v) => v === "" || v.startsWith("https://"), "Use an https:// link or leave it empty.");

/**
 * Every field has a default and a hard upper bound, so a fat-fingered
 * admin edit (an extra zero on the daily limit) is rejected instead of
 * silently applied to real money.
 */
export const settingsSchema = z.object({
  maintenance: z.object({
    // Pauses every PURCHASE (spec §78) without taking the app down —
    // wallet, history, receipts and support keep working.
    enabled: z.boolean(),
    message: z.string().max(280),
  }),
  services: z.object({
    DATA: availability,
    AIRTIME: availability,
    ELECTRICITY: availability,
    CABLE: availability,
    GIVEAWAY: availability,
  }),
  limits: z.object({
    minFundingKobo: kobo(100_000_000),
    maxFundingKobo: kobo(1_000_000_000),
    dailySpendKobo: kobo(5_000_000_000),
    maxTransactionsPerHour: z.number().int().min(1).max(1000),
    giveawayMaxRecipients: z.number().int().min(1).max(5000),
    giveawayPinThresholdKobo: kobo(1_000_000_000),
    // Cash-out is OFF by default: turning it on is a business/compliance
    // decision (KYC, AML, licensing), not a technical one.
    withdrawalsEnabled: z.boolean(),
    minWithdrawalKobo: kobo(100_000_000),
    maxWithdrawalKobo: kobo(1_000_000_000),
    lowBalanceThresholdKobo: kobo(50_000_000),
  }),
  // Referral program (SC coins). Paid to the referrer on the referee's first
  // successful purchase. Changing these only affects referrals not yet rewarded.
  referrals: z.object({
    enabled: z.boolean(),
    rewardSc: z.number().int().min(0).max(100_000),
    maxRewardsPerReferrer: z.number().int().min(0).max(100_000),
  }),
  // Welcome message shown once to new accounts, and an optional SC bonus granted at signup.
  welcome: z.object({
    popupEnabled: z.boolean(),
    popupTitle: z.string().trim().max(80, "Keep the title under 80 characters."),
    popupMessage: z.string().trim().max(400, "Keep the message under 400 characters."),
    bonusEnabled: z.boolean(),
    bonusSc: z.number().int().min(0).max(10_000),
  }),
  // "Follow us" links shown on the mobile home slider. A blank link hides that button.
  social: z.object({
    whatsapp: socialLink,
    instagram: socialLink,
    facebook: socialLink,
    x: socialLink,
  }),
});

export type PlatformSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: PlatformSettings = {
  maintenance: { enabled: false, message: "We're doing some maintenance. Purchases will be back shortly." },
  services: { DATA: "ACTIVE", AIRTIME: "ACTIVE", ELECTRICITY: "ACTIVE", CABLE: "ACTIVE", GIVEAWAY: "ACTIVE" },
  limits: {
    minFundingKobo: 100_00,
    maxFundingKobo: 500_000_00,
    dailySpendKobo: 500_000_00,
    maxTransactionsPerHour: 20,
    giveawayMaxRecipients: 500,
    giveawayPinThresholdKobo: 20_000_00,
    withdrawalsEnabled: false,
    minWithdrawalKobo: 1_000_00,
    maxWithdrawalKobo: 200_000_00,
    lowBalanceThresholdKobo: 5_000_00,
  },
  referrals: { enabled: false, rewardSc: 50, maxRewardsPerReferrer: 50 },
  welcome: {
    popupEnabled: false,
    popupTitle: "Welcome to SC Data",
    popupMessage: "Buy airtime and data at the best prices. Your wallet is ready.",
    bonusEnabled: false,
    bonusSc: 0,
  },
  social: { whatsapp: "", instagram: "", facebook: "", x: "" },
};

const SETTINGS_KEY = "platform";
const cache = new TtlCache<PlatformSettings>(15_000);

function merge(stored: Record<string, unknown> | undefined): PlatformSettings {
  const s = (stored ?? {}) as Partial<Record<keyof PlatformSettings, Record<string, unknown>>>;
  const candidate = {
    maintenance: { ...DEFAULT_SETTINGS.maintenance, ...(s.maintenance ?? {}) },
    services: { ...DEFAULT_SETTINGS.services, ...(s.services ?? {}) },
    limits: { ...DEFAULT_SETTINGS.limits, ...(s.limits ?? {}) },
    referrals: { ...DEFAULT_SETTINGS.referrals, ...(s.referrals ?? {}) },
    welcome: { ...DEFAULT_SETTINGS.welcome, ...(s.welcome ?? {}) },
    social: { ...DEFAULT_SETTINGS.social, ...(s.social ?? {}) },
  };
  const parsed = settingsSchema.safeParse(candidate);
  // A corrupt stored value must never brick purchases: fall back to defaults and say so loudly.
  if (!parsed.success) {
    console.error("[settings] stored settings failed validation — using defaults", parsed.error.flatten());
    return DEFAULT_SETTINGS;
  }
  return parsed.data;
}

export async function getSettings(): Promise<PlatformSettings> {
  return cache.getOrLoad(SETTINGS_KEY, async () => {
    const row = await db.query.platformSettings.findFirst({ where: eq(platformSettings.key, SETTINGS_KEY) });
    return merge(row?.value);
  });
}

export type SettingsPatch = { [K in keyof PlatformSettings]?: Partial<PlatformSettings[K]> };

export async function updateSettings(patch: SettingsPatch, adminUserId: string): Promise<PlatformSettings> {
  const before = await getSettings();
  const next = settingsSchema.parse({
    maintenance: { ...before.maintenance, ...(patch.maintenance ?? {}) },
    services: { ...before.services, ...(patch.services ?? {}) },
    limits: { ...before.limits, ...(patch.limits ?? {}) },
    referrals: { ...before.referrals, ...(patch.referrals ?? {}) },
    welcome: { ...before.welcome, ...(patch.welcome ?? {}) },
    social: { ...before.social, ...(patch.social ?? {}) },
  });

  if (next.limits.minFundingKobo > next.limits.maxFundingKobo) {
    throw new Error("Minimum funding cannot exceed maximum funding");
  }
  if (next.limits.minWithdrawalKobo > next.limits.maxWithdrawalKobo) {
    throw new Error("Minimum withdrawal cannot exceed maximum withdrawal");
  }

  await db
    .insert(platformSettings)
    .values({ key: SETTINGS_KEY, value: next as unknown as Record<string, unknown>, updatedByUserId: adminUserId })
    .onConflictDoUpdate({
      target: platformSettings.key,
      set: { value: next as unknown as Record<string, unknown>, updatedByUserId: adminUserId, updatedAt: new Date() },
    });

  cache.delete(SETTINGS_KEY);

  await recordAuditLog({
    actor: `ADMIN:${adminUserId}`,
    action: "SETTINGS_UPDATED",
    entity: "platform_settings",
    entityId: SETTINGS_KEY,
    metadata: { before, after: next },
  });

  return next;
}

export class ServiceUnavailableError extends Error {
  constructor(public readonly service: ServiceKey, public readonly userMessage: string) {
    super(`Service ${service} is unavailable`);
    this.name = "ServiceUnavailableError";
  }
}

/**
 * Call at the top of every purchase engine, BEFORE any money moves.
 * Throwing here means the wallet was never touched, which is what lets
 * the routes tell the customer "you have not been charged" truthfully.
 */
export async function assertServiceAvailable(service: ServiceKey): Promise<void> {
  const settings = await getSettings();

  if (settings.maintenance.enabled) {
    throw new ServiceUnavailableError(service, settings.maintenance.message);
  }
  const state = settings.services[service];
  if (state !== "ACTIVE") {
    const label = service === "GIVEAWAY" ? "Giveaway" : service.toLowerCase();
    throw new ServiceUnavailableError(
      service,
      state === "MAINTENANCE"
        ? `${label} is undergoing maintenance. Please try again shortly.`
        : `${label} is temporarily unavailable.`
    );
  }

  // Giveaways are checked against the service they actually buy (DATA or
  // AIRTIME) by their own callers, so only the four purchasable services
  // need the provider check here.
  if (service !== "GIVEAWAY" && !(await isProviderEnabledForService(service))) {
    throw new ServiceUnavailableError(service, `${service.toLowerCase()} is temporarily unavailable.`);
  }
}

/** For the UI: which services can't be used right now, and why. Never throws. */
export async function getUnavailableServices(): Promise<{ service: ServiceKey; message: string }[]> {
  const settings = await getSettings();
  if (settings.maintenance.enabled) {
    return SERVICE_KEYS.map((service) => ({ service, message: settings.maintenance.message }));
  }
  return SERVICE_KEYS.filter((k) => settings.services[k] !== "ACTIVE").map((service) => ({
    service,
    message: settings.services[service] === "MAINTENANCE" ? "Under maintenance" : "Temporarily unavailable",
  }));
}
