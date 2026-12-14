import { NextResponse } from "next/server";
import { z } from "zod";
import { getProviderForService } from "@/lib/providers/router";
import { isKnownDisco } from "@/lib/providers/vtpass/mapping";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { runVerification } from "@/lib/security/api-operations";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";
import { ApiAuthError } from "@/lib/security/api-auth";

const schema = z.object({
  discoCode: z.string().refine(isKnownDisco, "discoCode is not a supported electricity company"),
  meterNumber: z.string().regex(/^\d{6,13}$/, "meterNumber must be 6 to 13 digits"),
  meterType: z.enum(["PREPAID", "POSTPAID"]),
});

/** Looks up the customer name on a meter before a purchase. Read-only: no money moves. */
export const POST = withApiAuth("/api/v1/electricity/verify", async (req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.MAKE_TRANSACTION)) {
    throw new ApiAuthError(403, "This API key does not have MAKE_TRANSACTION permission");
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, { status: 422 });
  }

  const result = await runVerification(() => getProviderForService("ELECTRICITY").verifyElectricityCustomer(parsed.data));
  const raw = result.raw as { Address?: string; Min_Purchase_Amount?: string | number };
  const minNaira = Number(raw.Min_Purchase_Amount);
  return NextResponse.json({
    customerName: result.customerName,
    address: raw.Address || null,
    minPurchaseNaira: minNaira > 0 ? minNaira : null,
  });
});
