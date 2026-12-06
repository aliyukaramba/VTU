import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/session";

/**
 * Wallet funding is disabled: no payment gateway is connected.
 * Nothing is charged and no payment record is created.
 */
export async function POST() {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }
  return NextResponse.json(
    { error: "Wallet funding is not available right now. You have not been charged." },
    { status: 503 }
  );
}
