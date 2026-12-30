import "server-only";

import { redirect } from "next/navigation";
import { getSession as getIronSession } from "@/lib/session";
import { queryOne } from "@/lib/db";
import type { AppRole, ClientPermissions, Profile } from "@/types/database";

export interface SessionContext {
  userId: string;
  profile: Profile;
}

/** Resolves the signed-in user's profile, or sends them to the login screen. */
export async function requireSession(): Promise<SessionContext> {
  const session = await getIronSession();
  if (!session.userId) redirect("/");

  const profile = await queryOne<Profile>(
    "SELECT * FROM profiles WHERE id = $1",
    [session.userId],
  );

  if (!profile) redirect("/auth/signout");

  return { userId: session.userId, profile };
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

export async function getClientPermissions(
  clientId: string,
): Promise<Omit<ClientPermissions, "client_id" | "updated_at">> {
  const row = await queryOne<Pick<ClientPermissions, "view_mutual_funds" | "view_bonds" | "can_download_reports">>(
    "SELECT view_mutual_funds, view_bonds, can_download_reports FROM client_permissions WHERE client_id = $1",
    [clientId],
  );
  return row ?? DEFAULT_PERMISSIONS;
}

/** Non-redirecting session lookup for Server Actions. */
export async function getSession(): Promise<SessionContext | null> {
  const session = await getIronSession();
  if (!session.userId) return null;

  const profile = await queryOne<Profile>(
    "SELECT * FROM profiles WHERE id = $1",
    [session.userId],
  );

  return profile ? { userId: session.userId, profile } : null;
}
