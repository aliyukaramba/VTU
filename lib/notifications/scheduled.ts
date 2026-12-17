import { and, eq, isNull, or, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { scheduledNotifications } from "@/lib/db/schema";
import { broadcastAnnouncement } from "@/lib/notifications/broadcast";

const TIME_ZONE = "Africa/Lagos";

/** Today's date and time in Lagos, e.g. { date: "2026-12-17", time: "08:30" }. */
export function lagosNow(now: Date = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** Accepts "HH:MM" in 24-hour time. Returns the cleaned value, or null if it is not valid. */
export function parseSendAt(value: string): string | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return match ? `${match[1]}:${match[2]}` : null;
}

/**
 * Sends every enabled schedule whose time has passed today (Lagos time) and that has not
 * already been sent today. Each schedule is claimed in the database before sending, so two
 * overlapping cron runs cannot send the same announcement twice.
 */
export async function runDueScheduledNotifications(now: Date = new Date()): Promise<{ sent: number; skipped: number }> {
  const { date, time } = lagosNow(now);

  const candidates = await db
    .select({ id: scheduledNotifications.id })
    .from(scheduledNotifications)
    .where(
      and(
        eq(scheduledNotifications.enabled, true),
        or(isNull(scheduledNotifications.lastSentOn), ne(scheduledNotifications.lastSentOn, date))
      )
    );

  let sent = 0;
  let skipped = 0;
  for (const candidate of candidates) {
    const [row] = await db
      .select()
      .from(scheduledNotifications)
      .where(eq(scheduledNotifications.id, candidate.id))
      .limit(1);
    if (!row || !row.enabled || row.sendAt > time || row.lastSentOn === date) {
      skipped++;
      continue;
    }

    // Claim it first: only one run can move lastSentOn to today.
    const claimed = await db
      .update(scheduledNotifications)
      .set({ lastSentOn: date })
      .where(
        and(
          eq(scheduledNotifications.id, row.id),
          or(isNull(scheduledNotifications.lastSentOn), ne(scheduledNotifications.lastSentOn, date))
        )
      )
      .returning({ id: scheduledNotifications.id });
    if (claimed.length === 0) {
      skipped++;
      continue;
    }

    try {
      await broadcastAnnouncement({ title: row.title, body: row.body });
      sent++;
    } catch (err) {
      // Release the claim so the next run retries today.
      await db.update(scheduledNotifications).set({ lastSentOn: null }).where(eq(scheduledNotifications.id, row.id));
      console.error("[scheduled-notifications] send failed", err);
    }
  }

  return { sent, skipped };
}
