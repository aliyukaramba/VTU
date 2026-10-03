import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

/**
 * withAuth handles the "is there a valid session at all" check and
 * redirects to /login when there isn't. Fine-grained checks (business
 * team permission, admin platform permission, resource ownership) are
 * NOT done here — middleware runs on the Edge runtime without DB
 * access in this setup, so those checks belong in the route handler /
 * Server Action itself (see lib/auth/rbac.ts). Treat this middleware
 * as the first, coarse gate — never the only one.
 */
export default withAuth(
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

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/wallet/:path*",
    "/giveaway/:path*",
    "/data/:path*",
    "/airtime/:path*",
    "/electricity/:path*",
    "/cable/:path*",
    "/activity/:path*",
    "/more/:path*",
    "/admin/:path*",
    "/business/:path*",
    "/settings/:path*",
    "/profile/:path*",
    "/developers/:path*",
    "/support/:path*",
    "/groups/:path*",
    "/notifications/:path*",
    "/favorites/:path*",
    // Note: /api/v1/* (the business-facing API) is NOT matched here —
    // it authenticates via API keys (lib/security/api-auth.ts), not
    // browser sessions. NextAuth's own /api/auth/* is also excluded.
    // The (app) route group's layout.tsx also does its own
    // requirePageSession() server-side check as defense in depth, in
    // case a page is ever added here without updating this matcher.
  ],
};
