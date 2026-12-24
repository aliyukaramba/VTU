import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings/service";

export const dynamic = "force-dynamic";

/** "Follow us" links for the mobile home slider. Blank links are left out so the app hides those buttons. */
export async function GET() {
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const { social } = await getSettings();
  const links = Object.fromEntries(Object.entries(social).filter(([, url]) => url !== ""));
  return NextResponse.json({ data: links });
}
