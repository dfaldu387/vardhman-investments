import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getClientPermissions } from "@/lib/auth";
import { summarise, type PortfolioTotals } from "@/lib/portfolio";
import type { BondHolding, ClientReport, MfHolding } from "@/types/database";

export interface ClientPortfolio {
  permissions: {
    view_mutual_funds: boolean;
    view_bonds: boolean;
    can_download_reports: boolean;
  };
  mf: MfHolding[];
  bonds: BondHolding[];
  reports: ClientReport[];
  totals: PortfolioTotals;
}

/**
 * Everything the portal renders for one client, gathered once.
 *
 * Permission flags drive which queries run at all. RLS would reject the rows
 * anyway, but skipping the query avoids a pointless round-trip and makes the
 * intent explicit at the call site.
 */
export async function loadClientPortfolio(clientId: string): Promise<ClientPortfolio> {
  const permissions = await getClientPermissions(clientId);
  const supabase = await createClient();

  const [mfRes, bondRes, reportRes] = await Promise.all([
    permissions.view_mutual_funds
      ? supabase
          .from("mf_holdings")
          .select("*")
          .eq("client_id", clientId)
          .order("current_value", { ascending: false })
      : Promise.resolve({ data: [] as MfHolding[], error: null }),
    permissions.view_bonds
      ? supabase
          .from("bond_holdings")
          .select("*")
          .eq("client_id", clientId)
          .order("maturity_date", { ascending: true })
      : Promise.resolve({ data: [] as BondHolding[], error: null }),
    supabase
      .from("client_reports")
      .select("*")
      .eq("client_id", clientId)
      .order("financial_year", { ascending: false })
      .order("title", { ascending: true }),
  ]);

  if (mfRes.error) throw new Error(mfRes.error.message);
  if (bondRes.error) throw new Error(bondRes.error.message);
  if (reportRes.error) throw new Error(reportRes.error.message);

  const mf = (mfRes.data ?? []) as MfHolding[];
  const bonds = (bondRes.data ?? []) as BondHolding[];

  return {
    permissions,
    mf,
    bonds,
    reports: (reportRes.data ?? []) as ClientReport[],
    totals: summarise(mf, bonds, {
      mutualFunds: permissions.view_mutual_funds,
      bonds: permissions.view_bonds,
    }),
  };
}
