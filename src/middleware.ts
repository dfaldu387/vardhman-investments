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

function buildUrl(request: NextRequest, pathname: string, search = ""): string {
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "localhost";
  return `${proto}://${host}${pathname}${search}`;
}

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const { userId, role } = await readSession(request);

  const { pathname, search } = request.nextUrl;

  const isLoginPage = pathname === "/";
  const isAuthHandler = pathname.startsWith("/auth/");
  const isAdminRoute = pathname.startsWith("/admin");
  const isClientRoute = pathname.startsWith("/portal");
  const isAccountRoute =
    pathname === "/profile" ||
    pathname === "/settings" ||
    pathname.startsWith("/profile/") ||
    pathname.startsWith("/settings/");

  if (isAuthHandler) return response;

  if (!userId) {
    if (isAdminRoute || isClientRoute || isAccountRoute) {
      const qs =
        pathname === "/" ? "" : `?next=${encodeURIComponent(`${pathname}${search}`)}`;
      return NextResponse.redirect(buildUrl(request, "/", qs));
    }
    return response;
  }

  const home = homeForRole(role);

  if (isLoginPage) {
    const requested = request.nextUrl.searchParams.get("next");
    const dest =
      requested && requested.startsWith(home) ? requested.split("?")[0] : home;
    return NextResponse.redirect(buildUrl(request, dest));
  }

  if ((isAdminRoute && role !== "admin") || (isClientRoute && role !== "client")) {
    return NextResponse.redirect(buildUrl(request, home));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
