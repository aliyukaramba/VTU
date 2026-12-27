import { NextResponse } from "next/server";
import { getNetworkStatus } from "@/lib/network/status";

export const dynamic = "force-dynamic";

/** Public, anonymous summary per network. Holds no customer data: only counts of recent purchase outcomes. */
export async function GET() {
  const data = await getNetworkStatus();
  return NextResponse.json({ data }, { headers: { "Cache-Control": "public, max-age=60" } });
}
