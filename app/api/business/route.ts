import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { businesses, businessMembers } from "@/lib/db/schema";
import { getOrCreateWallet } from "@/lib/wallet/service";
import { recordAuditLog } from "@/lib/security/audit";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(120),
  supportEmail: z.string().email().optional(),
});

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export async function GET() {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const memberships = await db.query.businessMembers.findMany({
    where: eq(businessMembers.userId, session.user.id),
  });
  const businessIds = memberships.map((m) => m.businessId);
  const owned = businessIds.length
    ? await db.query.businesses.findMany({ where: (b, { inArray }) => inArray(b.id, businessIds) })
    : [];

  return NextResponse.json({ data: owned });
}

export async function POST(req: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return validationResponse(parsed.error);
  }

  const baseSlug = slugify(parsed.data.name) || "business";
  let slug = baseSlug;
  let attempt = 0;
  while (await db.query.businesses.findFirst({ where: eq(businesses.slug, slug) })) {
    attempt += 1;
    slug = `${baseSlug}-${attempt}`;
  }

  const [business] = await db
    .insert(businesses)
    .values({ ownerUserId: session.user.id, name: parsed.data.name, slug, supportEmail: parsed.data.supportEmail })
    .returning();
  if (!business) return NextResponse.json({ error: "We couldn't create your business just now. Please try again in a moment." }, { status: 500 });

  await db.insert(businessMembers).values({
    businessId: business.id,
    userId: session.user.id,
    role: "OWNER",
    acceptedAt: new Date(),
  });

  await getOrCreateWallet("BUSINESS", business.id);

  await recordAuditLog({
    actor: `USER:${session.user.id}`,
    action: "BUSINESS_CREATED",
    entity: "business",
    entityId: business.id,
  });

  return NextResponse.json(business, { status: 201 });
}
