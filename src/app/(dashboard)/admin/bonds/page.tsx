import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shell/page-header";
import {
  BondsManager,
  type BondClientOption,
} from "@/components/admin/bonds-manager";
import type { BondHolding } from "@/types/database";

export const metadata: Metadata = { title: "Bonds & debentures" };

/**
 * Bonds and client names are fetched separately and joined in memory. Avoiding
 * a PostgREST embed keeps the query unambiguous and the row types exact.
 */
async function loadBonds() {
  const supabase = await createClient();

  const [bondsRes, clientsRes] = await Promise.all([
    supabase
      .from("bond_holdings")
      .select("*")
      .order("maturity_date", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("role", "client")
      .order("full_name", { ascending: true }),
  ]);

  if (bondsRes.error) throw new Error(bondsRes.error.message);
  if (clientsRes.error) throw new Error(clientsRes.error.message);

  return {
    bonds: (bondsRes.data ?? []) as BondHolding[],
    clients: (clientsRes.data ?? []) as BondClientOption[],
  };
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
