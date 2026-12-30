import { NextResponse, type NextRequest } from "next/server";
import { unsealData } from "iron-session";
import type { SessionData } from "@/lib/session";

export const ADMIN_HOME = "/admin";
export const CLIENT_HOME = "/portal";

function homeForRole(role: string | undefined): string {
  return role === "admin" ? ADMIN_HOME : CLIENT_HOME;
}

/** Decode the iron-session cookie using Web Crypto (Edge-compatible). */
async function readSession(request: NextRequest): Promise<Partial<SessionData>> {
  const raw = request.cookies.get("vi_session")?.value;
  if (!raw) return {};
  try {
    return await unsealData<SessionData>(raw, { password: process.env.SESSION_SECRET! });
  } catch {
    return {};
  }
}

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const { userId, role } = await readSession(request);

  const { pathname, search } = request.nextUrl;

  // Only the sign-in *page* bounces a signed-in visitor away. Everything under
  // /auth is a route handler — /auth/signout in particular — and must be
  // allowed to run: redirecting it here meant the POST never reached the
  // handler, so the session was never destroyed and Sign out did nothing.
  const isLoginPage = pathname === "/";
  const isAuthHandler = pathname.startsWith("/auth/");
  const isAdminRoute = pathname.startsWith("/admin");
  const isClientRoute = pathname.startsWith("/portal");
  const isAccountRoute =
    pathname === "/profile" ||
    pathname === "/settings" ||
    pathname.startsWith("/profile/") ||
    pathname.startsWith("/settings/");

  // Auth handlers are self-guarding and never render anything.
  if (isAuthHandler) return response;

  if (!userId) {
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

  if (isLoginPage) {
    const target = request.nextUrl.clone();
    const requested = request.nextUrl.searchParams.get("next");
    target.pathname =
      requested && requested.startsWith(home) ? requested.split("?")[0] : home;
    target.search = "";
    return NextResponse.redirect(target);
  }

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
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
