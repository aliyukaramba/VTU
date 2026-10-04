import { NextResponse } from "next/server";
import { z } from "zod";
import { purchaseAirtime } from "@/lib/transactions/airtime-purchase";
import { enforceVelocityLimits } from "@/lib/risk/velocity";
import { validationResponse } from "@/lib/http/validation";
import { authenticate, findUserWalletId, purchaseErrorResponse, purchaseResponse, walletMissingResponse } from "@/lib/http/purchase-route";

export const dynamic = "force-dynamic";

const schema = z.object({
  network: z.enum(["MTN", "GLO", "AIRTEL", "9MOBILE"]),
  phoneNumber: z.string().min(10).max(15),
  amountNaira: z.number().int().min(50).max(50_000),
});

/** Consumer (session) airtime purchase. Airtime has no plan/margin: the customer pays face value. */
export async function POST(req: Request) {
  const auth = await authenticate("airtime-purchase");
  if ("response" in auth) return auth.response;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return validationResponse(parsed.error);

  const walletId = await findUserWalletId(auth.userId);
  if (!walletId) return walletMissingResponse();

  try {
    const amountKobo = parsed.data.amountNaira * 100;
    await enforceVelocityLimits(auth.userId, amountKobo);

    const result = await purchaseAirtime({
      userId: auth.userId,
      walletId,
      network: parsed.data.network,
      rawPhoneNumber: parsed.data.phoneNumber,
      amountKobo,
    });
    return purchaseResponse(result);
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Invalid Nigerian phone number")) {
      return NextResponse.json({ error: "That phone number doesn't look right. Check it and try again." }, { status: 422 });
    }
    return purchaseErrorResponse(err, "airtime-purchase");
  }
}
