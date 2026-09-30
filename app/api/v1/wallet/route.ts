import { NextResponse } from "next/server";
import { withApiAuth } from "@/lib/security/api-route-helper";
import { getOrCreateWallet } from "@/lib/wallet/service";
import { BUSINESS_PERMISSIONS } from "@/lib/auth/rbac";

export const dynamic = "force-dynamic";

export const GET = withApiAuth("/api/v1/wallet", async (_req, ctx) => {
  if (!ctx.permissions.includes(BUSINESS_PERMISSIONS.VIEW_WALLET)) {
    return NextResponse.json({ error: "This API key does not have VIEW_WALLET permission" }, { status: 403 });
  }

  const wallet = await getOrCreateWallet("BUSINESS", ctx.businessId);
  return NextResponse.json({
    balanceKobo: wallet.spendableKobo,
    reservedKobo: wallet.reservedKobo,
    currency: "NGN",
  });
});
