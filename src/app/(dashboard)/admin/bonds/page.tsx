import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { PageHeader } from "@/components/shell/page-header";
import {
  BondsManager,
  type BondClientOption,
} from "@/components/admin/bonds-manager";
import type { BondHolding } from "@/types/database";

export const metadata: Metadata = { title: "Bonds & debentures" };

async function loadBonds() {
  const [bonds, clients] = await Promise.all([
    query<BondHolding>("SELECT * FROM bond_holdings ORDER BY maturity_date ASC"),
    query<BondClientOption>("SELECT id, full_name, email FROM profiles WHERE role = 'client' ORDER BY full_name ASC"),
  ]);

  return { bonds, clients };
}

export default async function AdminBondsPage() {
  await requireAdmin();
  const { bonds, clients } = await loadBonds();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bonds & debentures"
        description="Every fixed income position across the book. Add or amend a holding and the client's portal totals update on their next view."
      />
      <BondsManager bonds={bonds} clients={clients} />
    </div>
  );
}
