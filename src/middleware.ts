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

  const isAuthRoute = pathname === "/" || pathname.startsWith("/auth");
  const isAdminRoute = pathname.startsWith("/admin");
  const isClientRoute = pathname.startsWith("/portal");
  const isAccountRoute =
    pathname === "/profile" ||
    pathname === "/settings" ||
    pathname.startsWith("/profile/") ||
    pathname.startsWith("/settings/");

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

  if (isAuthRoute && !pathname.startsWith("/auth/callback")) {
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
