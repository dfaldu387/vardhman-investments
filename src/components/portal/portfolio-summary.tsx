import { Landmark, Layers, TrendingUp, Wallet } from "lucide-react";
import { KpiCard } from "@/components/data/kpi-card";
import { computeReturns, formatPercent } from "@/lib/format";
import type { PortfolioTotals } from "@/lib/portfolio";

/**
 * Portfolio KPI row. Which tiles appear follows the client's permissions, and
 * `totals` is already computed from the permitted holdings only — so the
 * headline value always equals the sum of what is on screen.
 */
export function PortfolioSummary({
  totals,
  showMf,
  showBonds,
  mfCount,
  bondCount,
}: {
  totals: PortfolioTotals;
  showMf: boolean;
  showBonds: boolean;
  mfCount: number;
  bondCount: number;
}) {
  const returns = computeReturns(totals.invested, totals.total);

  return (
    <section aria-label="Portfolio summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Portfolio value"
        value={totals.total}
        icon={Wallet}
        delta={{
          percent: returns.percent,
          absolute: returns.absolute,
          baselineLabel: "vs amount invested",
        }}
      />

      {showMf ? (
        <KpiCard
          label="Mutual funds"
          value={totals.mfTotal}
          icon={Layers}
          caption={`${mfCount} ${mfCount === 1 ? "folio" : "folios"} · CAMS and KFintech`}
        />
      ) : null}

      {showBonds ? (
        <KpiCard
          label="Bonds & debentures"
          value={totals.bondsTotal}
          icon={Landmark}
          caption={`${bondCount} ${bondCount === 1 ? "position" : "positions"}`}
        />
      ) : null}

      {showMf ? (
        <KpiCard
          label="Blended XIRR"
          value={null}
          displayValue={
            totals.blendedXirr === null ? "—" : formatPercent(totals.blendedXirr)
          }
          icon={TrendingUp}
          caption="Value-weighted across your folios"
        />
      ) : (
        <KpiCard
          label="Unrealised gain"
          value={returns.absolute}
          icon={TrendingUp}
          caption="Current value less amount invested"
        />
      )}
    </section>
  );
}
