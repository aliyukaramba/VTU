import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { merchants } from "@/lib/db/schema";
import { userRoute, HttpError } from "@/lib/http/user-route";
import { validationResponse } from "@/lib/http/validation";

export const dynamic = "force-dynamic";

/** The signed-in customer's merchant status. Discount is shown only once approved. */
export const GET = userRoute(async (_req, session) => {
  const merchant = await db.query.merchants.findFirst({ where: eq(merchants.userId, session.user.id) });
  if (!merchant) return NextResponse.json({ data: null });

  return NextResponse.json({
    data: {
      status: merchant.status,
      businessName: merchant.businessName,
      dataDiscountPercent: merchant.status === "APPROVED" ? merchant.dataDiscountPercent : null,
      approvedAt: merchant.approvedAt,
    },
  });
}, "merchant-status");

const applySchema = z.object({
  businessName: z.string().trim().min(2).max(80),
  ownerName: z.string().trim().min(2).max(80),
  shopAddress: z.string().trim().min(5).max(200),
});

/** Apply to become a merchant. An admin approves the application before merchant prices apply. */
export const POST = userRoute(async (req, session) => {
  const body = await req.json().catch(() => null);
  const parsed = applySchema.safeParse(body);
  if (!parsed.success) return validationResponse(parsed.error);

  const existing = await db.query.merchants.findFirst({ where: eq(merchants.userId, session.user.id) });
  if (existing) {
    throw new HttpError("You have already applied to be a merchant.", 409);
  }

  await db.insert(merchants).values({
    userId: session.user.id,
    businessName: parsed.data.businessName,
    ownerName: parsed.data.ownerName,
    shopAddress: parsed.data.shopAddress,
    status: "PENDING",
  });

  return NextResponse.json({ data: { status: "PENDING" } }, { status: 201 });
}, "merchant-apply");
