import "server-only";

import { cache } from "react";
import { query, queryOne } from "@/lib/db";
import type {
  BondHolding,
  ClientPermissions,
  ClientReport,
  MfHolding,
  Profile,
} from "@/types/database";

export interface AdminClientDetail {
  profile: Pick<Profile, "id" | "full_name" | "email" | "phone" | "pan_masked" | "created_at">;
  permissions: Pick<ClientPermissions, "view_mutual_funds" | "view_bonds" | "can_download_reports">;
  mf: MfHolding[];
  bonds: BondHolding[];
  reports: ClientReport[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const loadAdminClientDetail = cache(
  async (clientId: string): Promise<AdminClientDetail | null> => {
    if (!UUID.test(clientId)) return null;

    const [profile, permissions, mf, bonds, reports] = await Promise.all([
      queryOne<Profile & { role: string }>(
        "SELECT id, full_name, email, phone, pan_masked, created_at, role FROM profiles WHERE id = $1",
        [clientId],
      ),
      queryOne<Pick<ClientPermissions, "view_mutual_funds" | "view_bonds" | "can_download_reports">>(
        "SELECT view_mutual_funds, view_bonds, can_download_reports FROM client_permissions WHERE client_id = $1",
        [clientId],
      ),
      query<MfHolding>("SELECT * FROM mf_holdings WHERE client_id = $1 ORDER BY current_value DESC", [clientId]),
      query<BondHolding>("SELECT * FROM bond_holdings WHERE client_id = $1 ORDER BY maturity_date ASC", [clientId]),
      query<ClientReport>("SELECT * FROM client_reports WHERE client_id = $1 ORDER BY financial_year DESC, created_at DESC", [clientId]),
    ]);

    if (!profile || profile.role !== "client") return null;

    return {
      profile: { id: profile.id, full_name: profile.full_name, email: profile.email, phone: profile.phone, pan_masked: profile.pan_masked, created_at: profile.created_at },
      permissions: permissions ?? { view_mutual_funds: false, view_bonds: false, can_download_reports: false },
      mf,
      bonds,
      reports,
    };
  },
);
