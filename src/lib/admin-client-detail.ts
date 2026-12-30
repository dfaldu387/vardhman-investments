import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type {
  BondHolding,
  ClientPermissions,
  ClientReport,
  MfHolding,
  Profile,
} from "@/types/database";

export interface AdminClientDetail {
  profile: Pick<
    Profile,
    "id" | "full_name" | "email" | "phone" | "pan_masked" | "created_at"
  >;
  permissions: Pick<
    ClientPermissions,
    "view_mutual_funds" | "view_bonds" | "can_download_reports"
  >;
  mf: MfHolding[];
  bonds: BondHolding[];
  reports: ClientReport[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One client's whole book, for the owner's full-page view.
 *
 * Wrapped in React `cache` so `generateMetadata` and the page body share a
 * single round-trip. That matters for more than cost: validating the id in
 * `generateMetadata` is what lets `notFound()` set a real 404 status, because
 * metadata runs before the streamed response has flushed its headers.
 *
 * Returns null for a malformed id or a profile that is not a client of this
 * firm; admin authorisation is still enforced by RLS on every row read here.
 */
export const loadAdminClientDetail = cache(
  async (clientId: string): Promise<AdminClientDetail | null> => {
    if (!UUID.test(clientId)) return null;

    const supabase = await createClient();

    const [profileRes, permissionRes, mfRes, bondRes, reportRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, pan_masked, created_at, role")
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
        .order("created_at", { ascending: false }),
    ]);

    const profile = profileRes.data;
    if (!profile || profile.role !== "client") return null;

    return {
      profile: {
        id: profile.id,
        full_name: profile.full_name,
        email: profile.email,
        phone: profile.phone,
        pan_masked: profile.pan_masked,
        created_at: profile.created_at,
      },
      permissions: permissionRes.data ?? {
        view_mutual_funds: false,
        view_bonds: false,
        can_download_reports: false,
      },
      mf: (mfRes.data ?? []) as MfHolding[],
      bonds: (bondRes.data ?? []) as BondHolding[],
      reports: (reportRes.data ?? []) as ClientReport[],
    };
  },
);
