import { NextResponse, type NextRequest } from "next/server";
import { homeForRole, updateSession } from "@/lib/supabase/middleware";

/**
 * Edge guard. First of three layers:
 *   1. this middleware        — keeps users out of the wrong route tree
 *   2. requireAdmin/Client()  — server-side assertion inside each page
 *   3. Postgres RLS           — authoritative, enforced on every row
 */
export async function middleware(request: NextRequest) {
  const { response, user, role } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  const isAuthRoute = pathname === "/" || pathname.startsWith("/auth");
  const isAdminRoute = pathname.startsWith("/admin");
  const isClientRoute = pathname.startsWith("/portal");
  // Shared by both roles: reachable signed in, whatever the role.
  const isAccountRoute =
    pathname === "/profile" ||
    pathname === "/settings" ||
    pathname.startsWith("/profile/") ||
    pathname.startsWith("/settings/");

  // Signed out: everything but the login screen redirects to it.
  if (!user) {
    if (isAdminRoute || isClientRoute || isAccountRoute) {
      const login = request.nextUrl.clone();
      login.pathname = "/";
      login.search =
        pathname === "/" ? "" : `?next=${encodeURIComponent(`${pathname}${search}`)}`;
      return NextResponse.redirect(login);
    }
    return response;
  }

  const home = homeForRole(role);

  // Signed in: bounce away from the login screen to the right portal.
  if (isAuthRoute && !pathname.startsWith("/auth/callback")) {
    const target = request.nextUrl.clone();
    const requested = request.nextUrl.searchParams.get("next");
    target.pathname =
      requested && requested.startsWith(home) ? requested.split("?")[0] : home;
    target.search = "";
    return NextResponse.redirect(target);
  }

  // Wrong tree for this role.
  if ((isAdminRoute && role !== "admin") || (isClientRoute && role !== "client")) {
    const target = request.nextUrl.clone();
    target.pathname = home;
    target.search = "";
    return NextResponse.redirect(target);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Everything except Next internals and static assets. Keeping the auth
     * cookie refresh on every page request is what prevents mid-session
     * expiry from logging people out unexpectedly.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
