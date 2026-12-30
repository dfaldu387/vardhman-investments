import type { BondHolding, MfHolding } from "@/types/database";
import type { AllocationSlice } from "@/components/charts/allocation-donut";

export interface PortfolioTotals {
  mfCams: number;
  mfKfintech: number;
  mfTotal: number;
  mfInvested: number;
  bondsTotal: number;
  bondsInvested: number;
  total: number;
  invested: number;
  blendedXirr: number | null;
}

/**
 * Rolls a set of holdings into the figures every surface shows.
 *
 * `include` is how permission gating stays honest: when a category is hidden,
 * its rows are excluded from the totals as well, so the portfolio value a
 * client sees always equals the sum of the holdings they can see.
 */
export function summarise(
  mf: MfHolding[],
  bonds: BondHolding[],
  include: { mutualFunds: boolean; bonds: boolean } = {
    mutualFunds: true,
    bonds: true,
  },
): PortfolioTotals {
  const mfRows = include.mutualFunds ? mf : [];
  const bondRows = include.bonds ? bonds : [];

  const mfCams = sum(mfRows.filter((h) => h.source === "CAMS"), "current_value");
  const mfKfintech = sum(mfRows.filter((h) => h.source === "KFintech"), "current_value");
  const mfTotal = mfCams + mfKfintech;
  const mfInvested = sum(mfRows, "invested_amount");
  const bondsTotal = sum(bondRows, "current_value");
  const bondsInvested = sum(bondRows, "invested_amount");

  // Value-weighted so a large folio moves the blended figure more than a small
  // one. Folios without an XIRR are left out of both numerator and weight.
  const rated = mfRows.filter((h) => h.xirr !== null && h.xirr !== undefined);
  const weight = sum(rated, "current_value");
  const blendedXirr =
    weight > 0
      ? Number(
          (
            rated.reduce((acc, h) => acc + (h.xirr ?? 0) * h.current_value, 0) / weight
          ).toFixed(2),
        )
      : null;

  return {
    mfCams,
    mfKfintech,
    mfTotal,
    mfInvested,
    bondsTotal,
    bondsInvested,
    total: mfTotal + bondsTotal,
    invested: mfInvested + bondsInvested,
    blendedXirr,
  };
}

function sum<T, K extends keyof T>(rows: T[], key: K): number {
  return rows.reduce((acc, row) => acc + Number(row[key] ?? 0), 0);
}

/** Donut slices in fixed order, so colour never tracks rank. */
export function allocationSlices(totals: PortfolioTotals): AllocationSlice[] {
  return [
    { key: "mf_cams", name: "Mutual funds · CAMS", value: totals.mfCams },
    { key: "mf_kfintech", name: "Mutual funds · KFintech", value: totals.mfKfintech },
    { key: "bonds", name: "Bonds & debentures", value: totals.bondsTotal },
  ];
}
