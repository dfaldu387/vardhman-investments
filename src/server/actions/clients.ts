"use server";

import { z } from "zod";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NOT_AUTHORIZED, type ActionResult } from "./types";
import type {
  BondHolding,
  ClientPermissions,
  ClientReport,
  MfHolding,
  Profile,
} from "@/types/database";

export interface ClientDetail {
  profile: Pick<Profile, "id" | "full_name" | "email" | "phone" | "pan_masked" | "created_at">;
  permissions: Pick<
    ClientPermissions,
    "view_mutual_funds" | "view_bonds" | "can_download_reports"
  >;
  mf: MfHolding[];
  bonds: BondHolding[];
  reports: ClientReport[];
}

const schema = z.object({ clientId: z.string().uuid() });

/**
 * Full detail for one client, for the admin slide-over.
 *
 * Admins read every row by policy, so the client's own permission flags do not
 * filter this response — the drawer deliberately shows the owner everything and
 * reports the flags separately.
 */
export async function getClientDetailAction(input: {
  clientId: string;
}): Promise<ActionResult<ClientDetail>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That client reference was not understood." };
  }

  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const supabase = await createClient();
  const { clientId } = parsed.data;

  const [profileRes, permissionRes, mfRes, bondRes, reportRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, pan_masked, created_at")
      .eq("id", clientId)
      .maybeSingle(),
    supabase
      .from("client_permissions")
      .select("view_mutual_funds, view_bonds, can_download_reports")
      .eq("client_id", clientId)
      .maybeSingle(),
    supabase
      .from("mf_holdings")
      .select("*")
      .eq("client_id", clientId)
      .order("current_value", { ascending: false }),
    supabase
      .from("bond_holdings")
      .select("*")
      .eq("client_id", clientId)
      .order("maturity_date", { ascending: true }),
    supabase
      .from("client_reports")
      .select("*")
      .eq("client_id", clientId)
      .order("financial_year", { ascending: false })
      .order("title", { ascending: true }),
  ]);

  if (!profileRes.data) {
    return { ok: false, error: "That client could not be found." };
  }

  return {
    ok: true,
    data: {
      profile: profileRes.data,
      permissions: permissionRes.data ?? {
        view_mutual_funds: false,
        view_bonds: false,
        can_download_reports: false,
      },
      mf: (mfRes.data ?? []) as MfHolding[],
      bonds: (bondRes.data ?? []) as BondHolding[],
      reports: (reportRes.data ?? []) as ClientReport[],
    },
  };
}
