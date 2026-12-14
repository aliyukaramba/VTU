import { NextResponse } from "next/server";
import { z } from "zod";
import { getProviderForService } from "@/lib/providers/router";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { runVerification } from "@/lib/security/api-operations";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";
import { ApiAuthError } from "@/lib/security/api-auth";

const schema = z.object({
  cableProvider: z.enum(["DSTV", "GOTV", "STARTIMES"]),
  smartcardNumber: z.string().regex(/^\d{8,12}$/, "smartcardNumber must be 8 to 12 digits"),
});

/** Looks up the customer name on a smartcard / IUC number before a purchase. Read-only. */
export const POST = withApiAuth("/api/v1/cable/verify", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.MAKE_TRANSACTION)) {
    throw new ApiAuthError(403, "This API key does not have MAKE_TRANSACTION permission");
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const result = await runVerification(() => getProviderForService("CABLE").verifyCableCustomer(parsed.data));
  const raw = result.raw as { Current_Bouquet?: string; Status?: string };
  return NextResponse.json({
    customerName: result.customerName,
    currentBouquet: raw.Current_Bouquet || null,
    status: raw.Status || null,
  });
});
