import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Not offered: the only provider (Amigo) sells data only.
const unavailable = () =>
  NextResponse.json({ error: "This service isn't available yet. Please check back soon." }, { status: 503 });

export async function POST() {
  return unavailable();
}

