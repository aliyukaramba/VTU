import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { getPlatformPermissionKeys } from "@/lib/auth/rbac";

/** Tells the admin sign-in page whether the signed-in user holds any platform role. */
export async function GET() {
  const session = await getCurrentSession();
  if (!session?.user?.id) return NextResponse.json({ admin: false }, { status: 401 });

  const keys = await getPlatformPermissionKeys(session.user.id);
  return NextResponse.json({ admin: keys.length > 0 });
}
