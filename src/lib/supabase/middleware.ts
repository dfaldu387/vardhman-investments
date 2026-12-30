import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

export const ADMIN_HOME = "/admin";
export const CLIENT_HOME = "/portal";

/**
 * Refreshes the auth cookie and resolves the caller's role in one pass.
 *
 * Role comes from `profiles`, read with the caller's own JWT — so the lookup is
 * itself subject to RLS and cannot be spoofed from the client.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(SUPABASE_URL(), SUPABASE_ANON_KEY(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // getUser() revalidates the token with Supabase Auth. Never trust getSession()
  // for an authorization decision — it only reads the cookie.
  //
  // If Auth is unreachable the request is treated as signed out: failing closed
  // keeps an outage from becoming an authorization bypass, and the login screen
  // is a better answer than a 500 on every route.
  let user: Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"] = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    user = null;
  }

  let role: Database["public"]["Enums"]["app_role"] | null = null;
  if (user) {
    try {
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      role = data?.role ?? null;
    } catch {
      role = null;
    }
  }

  return { response, user, role };
}

export function homeForRole(role: string | null): string {
  return role === "admin" ? ADMIN_HOME : CLIENT_HOME;
}
