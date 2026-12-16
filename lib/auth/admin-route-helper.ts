import { NextResponse } from "next/server";
import { reportServerError } from "@/lib/bug-reports/report";
import { requireAdminSession, ForbiddenError } from "./rbac";
import { UnauthenticatedError } from "./session";
import type { Session } from "next-auth";

type AdminHandler<P> = (req: Request, session: Session, ctx: { params: P }) => Promise<NextResponse>;

export function withAdminAuth<P = Record<string, string>>(permissionKey: string, handler: AdminHandler<P>) {
  return async function (req: Request, ctx: { params: P }): Promise<NextResponse> {
    let session: Session;
    try {
      session = await requireAdminSession(permissionKey);
    } catch (err) {
      if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
      if (err instanceof UnauthenticatedError) return NextResponse.json({ error: err.message }, { status: 401 });
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      return await handler(req, session, ctx);
    } catch (err) {
      console.error(`[admin:${permissionKey}] unexpected error`, err);
      await reportServerError(`admin:${permissionKey}`, err);
      return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
  };
}
