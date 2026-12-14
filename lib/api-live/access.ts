import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiLiveApplications } from "@/lib/db/schema";

/** The most recent live-access application for a business, or null if it never applied. */
export async function latestLiveApplication(businessId: string) {
  return db.query.apiLiveApplications.findFirst({
    where: eq(apiLiveApplications.businessId, businessId),
    orderBy: [desc(apiLiveApplications.createdAt)],
  });
}

/** True only when the latest application was approved. This is the check that gates LIVE key creation. */
export async function businessHasLiveAccess(businessId: string): Promise<boolean> {
  const latest = await latestLiveApplication(businessId);
  return latest?.status === "APPROVED";
}
