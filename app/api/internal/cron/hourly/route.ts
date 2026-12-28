import { NextResponse } from "next/server";
import { syncAllPlans } from "@/lib/providers/sync";
import { pruneHealthLogs } from "@/lib/providers/health";
import { purgeDueAccounts } from "@/lib/account/deletion";
import { sendRenewalReminders } from "@/lib/renewals/reminders";
import { sendInactivityReminders } from "@/lib/notifications/inactivity";
import { sendMonthlySpendSummaries } from "@/lib/notifications/monthly-summary";
import { sendPriceDropAlerts } from "@/lib/notifications/price-drops";
import { sendReferPrompts } from "@/lib/referrals/refer-prompt";
import { runSpendPatternChecks } from "@/lib/risk/spend-patterns";

export const dynamic = "force-dynamic";

/** Lower-frequency housekeeping — see frequent/route.ts for why this is fanned into one job. */
export const maxDuration = 60;

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;
  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  try {
    results.syncPlans = await syncAllPlans();
  } catch (err) {
    errors.syncPlans = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] syncPlans failed", err);
  }

  try {
    results.purgeAccounts = await purgeDueAccounts();
  } catch (err) {
    errors.purgeAccounts = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] purgeAccounts failed", err);
  }

  try {
    results.renewalReminders = await sendRenewalReminders();
  } catch (err) {
    errors.renewalReminders = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] renewalReminders failed", err);
  }

  try {
    results.inactivityReminders = await sendInactivityReminders();
  } catch (err) {
    errors.inactivityReminders = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] inactivityReminders failed", err);
  }

  try {
    results.monthlySpendSummaries = await sendMonthlySpendSummaries();
  } catch (err) {
    errors.monthlySpendSummaries = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] monthlySpendSummaries failed", err);
  }

  try {
    results.referPrompts = await sendReferPrompts();
  } catch (err) {
    errors.referPrompts = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] referPrompts failed", err);
  }

  try {
    results.priceDropAlerts = await sendPriceDropAlerts();
  } catch (err) {
    errors.priceDropAlerts = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] priceDropAlerts failed", err);
  }

  try {
    results.spendPatterns = await runSpendPatternChecks();
  } catch (err) {
    errors.spendPatterns = err instanceof Error ? err.message : "Unknown error";
    console.error("[cron:hourly] spendPatterns failed", err);
  }

  try {
    await pruneHealthLogs();
    results.pruneHealthLogs = "ok";
  } catch (err) {
    errors.pruneHealthLogs = err instanceof Error ? err.message : "Unknown error";
  }

  return NextResponse.json({ results, errors: Object.keys(errors).length ? errors : undefined });
}
