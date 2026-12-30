import type { Metadata } from "next";
import { Suspense } from "react";
import { Landmark, Layers, Users, Wallet } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { computeReturns } from "@/lib/format";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/data/kpi-card";
import { AllocationDonut } from "@/components/charts/allocation-donut";
import { CustomersView } from "@/components/admin/customers-view";
import { loadCustomerRows } from "@/lib/admin-customers";
import type { AdminPortfolioTotals } from "@/types/database";

export const metadata: Metadata = { title: "Overview" };

/** Aggregates come from Postgres so the page is two round-trips, not N. */
async function loadOverview() {
  const supabase = await createClient();

  const [totalsRes, clients] = await Promise.all([
    supabase.rpc("admin_portfolio_totals"),
    loadCustomerRows(),
  ]);

  if (totalsRes.error) throw new Error(totalsRes.error.message);

  const totals = (totalsRes.data as AdminPortfolioTotals[] | null)?.[0] ?? null;
  return { totals, clients };
}

/**
 * The Suspense boundary is in the page, not a `loading.tsx`.
 *
 * A route-level `loading.tsx` at /admin would wrap every nested segment too,
 * including /admin/customers/[id] — and once that boundary flushes the shell, a
 * `notFound()` deeper in the tree can no longer set a 404 status. Scoping the
 * boundary to this page's own body keeps both the skeleton and the status code.
 */
function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-[var(--radius-card)]" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
        <Skeleton className="h-80 rounded-[var(--radius-card)]" />
        <Skeleton className="h-80 rounded-[var(--radius-card)]" />
      </div>
      <Skeleton className="h-96 rounded-[var(--radius-card)]" />
    </div>
  );
}

export default async function AdminOverviewPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Firm overview"
        description="Assets under management across every client account, and the access each client has to their portal."
      />
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewBody />
      </Suspense>
    </div>
  );
}

async function OverviewBody() {
  const { totals, clients } = await loadOverview();

  const aum = Number(totals?.total_aum ?? 0);
  const invested = Number(totals?.total_invested ?? 0);
  const mfTotal = Number(totals?.mf_aum_total ?? 0);
  const mfInvested = Number(totals?.mf_invested ?? 0);
  const bonds = Number(totals?.bonds_value ?? 0);
  const bondsInvested = Number(totals?.bonds_invested ?? 0);
  const cams = Number(totals?.mf_aum_cams ?? 0);
  const kfintech = Number(totals?.mf_aum_kfintech ?? 0);
  const activeClients = Number(totals?.active_clients ?? 0);

  const aumReturn = computeReturns(invested, aum);
  const mfReturn = computeReturns(mfInvested, mfTotal);
  const bondReturn = computeReturns(bondsInvested, bonds);

  const withHoldings = clients.filter((c) => Number(c.holdings_count) > 0).length;

  return (
    <div className="space-y-6">
      <section
        aria-label="Key figures"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Total AUM"
          value={aum}
          icon={Wallet}
          delta={{
            percent: aumReturn.percent,
            absolute: aumReturn.absolute,
            baselineLabel: "vs amount invested",
          }}
        />
        <KpiCard
          label="Active clients"
          value={null}
          displayValue={String(activeClients)}
          icon={Users}
          caption={
            activeClients === withHoldings
              ? "All accounts hold at least one position"
              : `${withHoldings} with holdings · ${activeClients - withHoldings} awaiting mapping`
          }
        />
        <KpiCard
          label="Mutual funds AUM"
          value={mfTotal}
          icon={Layers}
          delta={{
            percent: mfReturn.percent,
            absolute: mfReturn.absolute,
            baselineLabel: "vs amount invested",
          }}
        />
        <KpiCard
          label="Bonds & debentures"
          value={bonds}
          icon={Landmark}
          delta={{
            percent: bondReturn.percent,
            absolute: bondReturn.absolute,
            baselineLabel: "vs amount invested",
          }}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
        <Card>
          <CardHeader>
            <CardTitle>Asset mix</CardTitle>
            <p className="text-[0.8125rem] text-muted-foreground">
              Current value by registrar and asset class.
            </p>
          </CardHeader>
          <CardContent>
            <AllocationDonut
              slices={[
                { key: "mf_cams", name: "Mutual funds · CAMS", value: cams },
                { key: "mf_kfintech", name: "Mutual funds · KFintech", value: kfintech },
                { key: "bonds", name: "Bonds & debentures", value: bonds },
              ]}
              totalLabel="Total AUM"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registrar split</CardTitle>
            <p className="text-[0.8125rem] text-muted-foreground">
              Mutual fund assets by servicing registrar.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { name: "CAMS", value: cams, color: "var(--color-series-1)" },
              { name: "KFintech", value: kfintech, color: "var(--color-series-2)" },
            ].map((registrar) => {
              const share = mfTotal > 0 ? (registrar.value / mfTotal) * 100 : 0;
              return (
                <div key={registrar.name} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
                    <span className="font-medium">{registrar.name}</span>
                    <span className="num text-muted-foreground">
                      {share.toFixed(1)}% of MF assets
                    </span>
                  </div>
                  {/* Meter: filled share on a lighter track of the same hue. */}
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-accent"
                    role="img"
                    aria-label={`${registrar.name}: ${share.toFixed(1)} percent of mutual fund assets`}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${share}%`, backgroundColor: registrar.color }}
                    />
                  </div>
                </div>
              );
            })}

            <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-[0.8125rem] sm:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Clients</dt>
                <dd className="num mt-0.5 font-medium">{activeClients}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">MF folios</dt>
                <dd className="num mt-0.5 font-medium">
                  {clients.reduce((acc, c) => acc + Number(c.holdings_count), 0)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Funds share</dt>
                <dd className="num mt-0.5 font-medium">
                  {aum > 0 ? `${((mfTotal / aum) * 100).toFixed(1)}%` : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Bonds share</dt>
                <dd className="num mt-0.5 font-medium">
                  {aum > 0 ? `${((bonds / aum) * 100).toFixed(1)}%` : "—"}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle>Clients</CardTitle>
          <p className="text-[0.8125rem] text-muted-foreground">
            Toggle a permission to change what the client sees immediately. Select a
            row for full holdings and documents.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          <CustomersView rows={clients} variant="compact" />
        </CardContent>
      </Card>
    </div>
  );
}
