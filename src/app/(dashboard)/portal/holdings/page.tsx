import type { Metadata } from "next";
import { EyeOff, ShieldAlert } from "lucide-react";
import { requireClient } from "@/lib/auth";
import { loadClientPortfolio } from "@/lib/client-portfolio";
import { getAppSettings } from "@/lib/settings";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HoldingsExplorer } from "@/components/portal/holdings-explorer";
import { PortfolioSummary } from "@/components/portal/portfolio-summary";

export const metadata: Metadata = { title: "Holdings" };

export default async function PortalHoldingsPage() {
  const { userId } = await requireClient();
  const [{ permissions, mf, bonds, totals }, settings] = await Promise.all([
    loadClientPortfolio(userId),
    getAppSettings(),
  ]);

  const showMf = permissions.view_mutual_funds;
  const showBonds = permissions.view_bonds;

  if (!showMf && !showBonds) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Holdings"
          description="Your folios and fixed income positions."
        />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-warning-subtle text-warning">
              <ShieldAlert className="size-5" aria-hidden />
            </span>
            <div className="space-y-1">
              <h3 className="text-base font-semibold tracking-tight">
                Holdings are not enabled on this account
              </h3>
              <p className="mx-auto max-w-md text-[0.8125rem] leading-relaxed text-muted-foreground">
                Neither mutual funds nor bonds are enabled for your portal view. Your
                documents are still available under Reports &amp; returns.
              </p>
            </div>
            <Button asChild variant="secondary" size="sm">
              <a href={`mailto:${settings.support_email}`}>Contact your manager</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Holdings"
        description="Search, filter and sort every position on your account. Totals cover only what is enabled for your view."
      />

      <PortfolioSummary
        totals={totals}
        showMf={showMf}
        showBonds={showBonds}
        mfCount={mf.length}
        bondCount={bonds.length}
      />

      <HoldingsExplorer mf={mf} bonds={bonds} showMf={showMf} showBonds={showBonds} />

      {!showMf || !showBonds ? (
        <p className="flex items-start gap-2 text-[0.75rem] leading-relaxed text-muted-foreground">
          <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {!showMf
              ? "Mutual funds are not enabled on your portal view, so they are excluded from the totals above."
              : "Bonds and debentures are not enabled on your portal view, so they are excluded from the totals above."}
          </span>
        </p>
      ) : null}
    </div>
  );
}
