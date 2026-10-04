import { NextResponse } from "next/server";
import { z } from "zod";
import { getProviderForService } from "@/lib/providers/router";
import { validationResponse } from "@/lib/http/validation";
import { authenticate, verifyErrorResponse } from "@/lib/http/purchase-route";

export const dynamic = "force-dynamic";

const schema = z.object({
  cableProvider: z.enum(["DSTV", "GOTV", "STARTIMES"]),
  smartcardNumber: z.string().regex(/^\d{8,12}$/, "Enter a valid smartcard / IUC number"),
});

/** Looks up the name on a smartcard BEFORE money moves, so a mistyped number is caught (spec §24). */
export async function POST(req: Request) {
  const auth = await authenticate("cable-verify", 20, 60);
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  try {
    const result = await getProviderForService("CABLE").verifyCableCustomer(parsed.data);
    const raw = result.raw as { Current_Bouquet?: string; Status?: string };
    return NextResponse.json({
      customerName: result.customerName,
      currentBouquet: raw.Current_Bouquet || null,
      status: raw.Status || null,
    });
  } catch (err) {
    return verifyErrorResponse(err, "cable-verify");
  }
}
