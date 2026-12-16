import { NextResponse } from "next/server";
import { reportServerError } from "@/lib/bug-reports/report";
import type { Session } from "next-auth";
import { requireSession, UnauthenticatedError } from "@/lib/auth/session";
import { SESSION_EXPIRED, GENERIC_ERROR } from "@/lib/errors/friendly";

/** Throw this from a handler to return a specific, customer-readable error. */
export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 502 | 503,
    public readonly extra?: Record<string, unknown>
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * Wraps a signed-in customer route so that:
 *   - no session  -> 401 with the "please sign in again" message;
 *   - HttpError   -> its own message and status;
 *   - anything else -> logged for us, and a calm generic 500 for the customer
 *     (never the raw exception text).
 */
export function userRoute(handler: (req: Request, session: Session & { user: { id: string } }) => Promise<NextResponse>, label = "user-route") {
  return async function (req: Request): Promise<NextResponse> {
    try {
      const session = (await requireSession()) as Session & { user: { id: string } };
      return await handler(req, session);
    } catch (err) {
      if (err instanceof UnauthenticatedError) return NextResponse.json({ error: SESSION_EXPIRED }, { status: 401 });
      if (err instanceof HttpError) return NextResponse.json({ error: err.message, ...err.extra }, { status: err.status });
      console.error(`[${label}] unexpected error`, err);
      await reportServerError(label, err);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }
  };
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
