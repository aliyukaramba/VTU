import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/session";
import { requireBusinessPermission, BUSINESS_PERMISSIONS, ForbiddenError } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { apiLiveApplications } from "@/lib/db/schema";
import { latestLiveApplication } from "@/lib/api-live/access";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const schema = z.object({
  useCase: z
    .string()
    .trim()
    .min(20, "Tell us how you will use the API (at least 20 characters)")
    .max(1000, "Keep it under 1000 characters"),
});

async function authorize(businessId: string) {
  const session = await requireSession();
  await requireBusinessPermission(session.user.id, businessId, BUSINESS_PERMISSIONS.MANAGE_API);
  return session;
}

function authError(err: unknown) {
  if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
  return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
}

/** The latest live-access application for this business. */
export async function GET(_req: Request, props: { params: Promise<{ businessId: string }> }) {
  const params = await props.params;
  try {
    await authorize(params.businessId);
  } catch (err) {
    return authError(err);
  }
  const latest = await latestLiveApplication(params.businessId);
  return NextResponse.json({
    status: latest?.status ?? "NONE",
    application: latest
      ? {
          useCase: latest.useCase,
          reviewNote: latest.reviewNote,
          createdAt: latest.createdAt,
          reviewedAt: latest.reviewedAt,
        }
      : null,
  });
}

/** Applies for live access. Not allowed while an application is pending or access is already approved. */
export async function POST(req: Request, props: { params: Promise<{ businessId: string }> }) {
  const params = await props.params;
  let session;
  try {
    session = await authorize(params.businessId);
  } catch (err) {
    return authError(err);
  }

  const latest = await latestLiveApplication(params.businessId);
  if (latest?.status === "APPROVED") {
    return NextResponse.json({ error: "This business already has live access." }, { status: 409 });
  }
  if (latest?.status === "PENDING") {
    return NextResponse.json({ error: "An application is already under review." }, { status: 409 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const [row] = await db
    .insert(apiLiveApplications)
    .values({
      businessId: params.businessId,
      useCase: parsed.data.useCase,
      requestedByUserId: session.user.id,
    })
    .returning({ id: apiLiveApplications.id, status: apiLiveApplications.status });

  await recordAuditLog({
    actor: `USER:${session.user.id}`,
    action: "API_LIVE_ACCESS_REQUESTED",
    entity: "business",
    entityId: params.businessId,
    metadata: { applicationId: row?.id },
  });

  return NextResponse.json({ status: "PENDING" }, { status: 201 });
}
