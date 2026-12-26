import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import { NextRequest, NextResponse, type NextFetchEvent } from "next/server";

/**
 * Two jobs:
 *  1. Every page gets a Content-Security-Policy with a fresh nonce. Inline scripts must carry that
 *     nonce, so injected script can't run. (The policy is set here, not in next.config.js, so the
 *     nonce can change on every request.)
 *  2. Signed-in areas run withAuth, which redirects to /login when there is no session. Fine-grained
 *     checks (business team permission, admin permission, resource ownership) are NOT done here:
 *     the Edge runtime has no DB access. Those checks live in the route handlers (lib/auth/rbac.ts).
 *     Treat withAuth as the first, coarse gate, never the only one.
 */

const isDev = process.env.NODE_ENV !== "production";

/** Areas that need a signed-in session. Keep in step with the matcher's list below. */
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/wallet",
  "/giveaway",
  "/data",
  "/airtime",
  "/electricity",
  "/cable",
  "/activity",
  "/more",
  "/admin",
  "/business",
  "/settings",
  "/profile",
  "/developers",
  "/support",
  "/groups",
  "/notifications",
  "/favorites",
];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const authed = withAuth(
  function middleware(req) {
    const isMaintenanceMode = process.env.MAINTENANCE_MODE === "true";
    const pathname = req.nextUrl.pathname;
    const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");

    // Admin pages have their own sign-in screen. The session check is done
    // here (the `authorized` callback below lets admin paths through so this
    // branch can pick the redirect target).
    if (isAdminPath && !req.nextauth.token) {
      const url = new URL("/admin-login", req.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }

    if (isMaintenanceMode && !isAdminPath) {
      return NextResponse.rewrite(new URL("/maintenance", req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const p = req.nextUrl.pathname;
        if (p === "/admin" || p.startsWith("/admin/")) return true; // handled above
        return !!token;
      },
    },
    pages: {
      signIn: "/login",
    },
  }
);

export default async function middleware(req: NextRequest, event: NextFetchEvent) {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);

  // Next reads the policy from the request headers and applies the nonce to its own scripts.
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("content-security-policy", csp);
  // Passed to the root layout so its inline theme script can carry the same nonce.
  requestHeaders.set("x-nonce", nonce);
  const request = new NextRequest(req, { headers: requestHeaders });

  const response = isProtected(req.nextUrl.pathname)
    // withAuth adds the session token to the request itself; the cast reflects that.
    ? await authed(request as NextRequestWithAuth, event)
    : NextResponse.next({ request: { headers: requestHeaders } });

  response?.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Every page (so each one gets the policy). API routes, Next's own assets and static files are skipped.
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|json|webmanifest)$).*)",
  ],
};
