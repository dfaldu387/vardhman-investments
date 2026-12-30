"use server";

import { z } from "zod";
import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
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

export async function getClientDetailAction(input: {
  clientId: string;
}): Promise<ActionResult<ClientDetail>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That client reference was not understood." };
  }

  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const { clientId } = parsed.data;

  const [profile, permissions, mf, bonds, reports] = await Promise.all([
    queryOne<Pick<Profile, "id" | "full_name" | "email" | "phone" | "pan_masked" | "created_at">>(
      "SELECT id, full_name, email, phone, pan_masked, created_at FROM profiles WHERE id = $1",
      [clientId],
    ),
    queryOne<Pick<ClientPermissions, "view_mutual_funds" | "view_bonds" | "can_download_reports">>(
      "SELECT view_mutual_funds, view_bonds, can_download_reports FROM client_permissions WHERE client_id = $1",
      [clientId],
    ),
    query<MfHolding>(
      "SELECT * FROM mf_holdings WHERE client_id = $1 ORDER BY current_value DESC",
      [clientId],
    ),
    query<BondHolding>(
      "SELECT * FROM bond_holdings WHERE client_id = $1 ORDER BY maturity_date ASC",
      [clientId],
    ),
    query<ClientReport>(
      "SELECT * FROM client_reports WHERE client_id = $1 ORDER BY financial_year DESC, title ASC",
      [clientId],
    ),
  ]);

  if (!profile) {
    return { ok: false, error: "That client could not be found." };
  }

  return {
    ok: true,
    data: {
      profile,
      permissions: permissions ?? { view_mutual_funds: false, view_bonds: false, can_download_reports: false },
      mf,
      bonds,
      reports,
    },
  };
}
