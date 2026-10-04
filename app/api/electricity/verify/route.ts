import { NextResponse } from "next/server";
import { z } from "zod";
import { getProviderForService } from "@/lib/providers/router";
import { isKnownDisco } from "@/lib/providers/vtpass/mapping";
import { validationResponse } from "@/lib/http/validation";
import { authenticate, verifyErrorResponse } from "@/lib/http/purchase-route";

export const dynamic = "force-dynamic";

const schema = z.object({
  discoCode: z.string().refine(isKnownDisco, "Choose your electricity company"),
  meterNumber: z.string().regex(/^\d{6,13}$/, "Enter a valid meter number"),
  meterType: z.enum(["PREPAID", "POSTPAID"]),
});

/** Looks up the name on a meter BEFORE money moves, so a mistyped number is caught (spec §23). */
export async function POST(req: Request) {
  const auth = await authenticate("electricity-verify", 20, 60);
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  try {
    const result = await getProviderForService("ELECTRICITY").verifyElectricityCustomer(parsed.data);
    const raw = result.raw as { Address?: string; Min_Purchase_Amount?: string | number };
    return NextResponse.json({
      customerName: result.customerName,
      address: raw.Address || null,
      minPurchaseNaira: Number(raw.Min_Purchase_Amount) > 0 ? Number(raw.Min_Purchase_Amount) : null,
    });
  } catch (err) {
    return verifyErrorResponse(err, "electricity-verify");
  }
}
