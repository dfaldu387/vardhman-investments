import "server-only";

import { query } from "@/lib/db";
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

export async function loadClientPortfolio(clientId: string): Promise<ClientPortfolio> {
  const permissions = await getClientPermissions(clientId);

  const [mf, bonds, reports] = await Promise.all([
    permissions.view_mutual_funds
      ? query<MfHolding>("SELECT * FROM mf_holdings WHERE client_id = $1 ORDER BY current_value DESC", [clientId])
      : Promise.resolve([] as MfHolding[]),
    permissions.view_bonds
      ? query<BondHolding>("SELECT * FROM bond_holdings WHERE client_id = $1 ORDER BY maturity_date ASC", [clientId])
      : Promise.resolve([] as BondHolding[]),
    query<ClientReport>("SELECT * FROM client_reports WHERE client_id = $1 ORDER BY financial_year DESC, title ASC", [clientId]),
  ]);

  return {
    permissions,
    mf,
    bonds,
    reports,
    totals: summarise(mf, bonds, { mutualFunds: permissions.view_mutual_funds, bonds: permissions.view_bonds }),
  };
}
