import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, ClientPermissions, Profile } from "@/types/database";

export interface SessionContext {
  userId: string;
  profile: Profile;
}

/** Resolves the signed-in user's profile, or sends them to the login screen. */
export async function requireSession(): Promise<SessionContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  // Authenticated but un-provisioned: the handle_new_user trigger should have
  // created this row. Signing out is safer than guessing a role.
  if (!profile) redirect("/auth/signout");

  return { userId: user.id, profile: profile as Profile };
}

async function requireRole(role: AppRole): Promise<SessionContext> {
  const session = await requireSession();
  if (session.profile.role !== role) {
    redirect(session.profile.role === "admin" ? "/admin" : "/portal");
  }
  return session;
}

export const requireAdmin = () => requireRole("admin");
export const requireClient = () => requireRole("client");

export const DEFAULT_PERMISSIONS: Omit<ClientPermissions, "client_id" | "updated_at"> = {
  view_mutual_funds: false,
  view_bonds: false,
  can_download_reports: false,
};

/**
 * Permission flags for a client. Absent row means no access: a missing record
 * must never read as "allow".
 */
export async function getClientPermissions(
  clientId: string,
): Promise<Omit<ClientPermissions, "client_id" | "updated_at">> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("client_permissions")
    .select("view_mutual_funds, view_bonds, can_download_reports")
    .eq("client_id", clientId)
    .maybeSingle();

  return data ?? DEFAULT_PERMISSIONS;
}

/**
 * Non-redirecting session lookup, for Server Actions where a thrown redirect
 * would be the wrong response. Returns null when signed out or unprovisioned.
 */
export async function getSession(): Promise<SessionContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return profile ? { userId: user.id, profile: profile as Profile } : null;
}
