import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, EyeOff, ShieldAlert } from "lucide-react";
import { requireClient } from "@/lib/auth";
import { loadClientPortfolio } from "@/lib/client-portfolio";
import { getAppSettings } from "@/lib/settings";
import { allocationSlices } from "@/lib/portfolio";
import { financialYearOf } from "@/lib/format";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AllocationDonut } from "@/components/charts/allocation-donut";
import { PortfolioSummary } from "@/components/portal/portfolio-summary";
import { HoldingsPanel } from "@/components/portal/holdings-panel";
import { ReportsSection } from "@/components/portal/reports-section";
import {
  AppDownloadCard,
  resolveAppLinks,
} from "@/components/portal/app-download-card";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortalPage() {
  const { userId, profile } = await requireClient();
  const [{ permissions, mf, bonds, reports, totals }, settings] = await Promise.all([
    loadClientPortfolio(userId),
    getAppSettings(),
  ]);

  const showMf = permissions.view_mutual_funds;
  const showBonds = permissions.view_bonds;
  const nothingVisible = !showMf && !showBonds;
  const firstName = profile.full_name.split(" ")[0];
  const returnsOnFile = reports.filter((r) => r.category === "returns").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good to see you, ${firstName}`}
        description={`Your consolidated position as at ${financialYearOf()}. Values are indicative and update as registrar data is reconciled.`}
      />

      {nothingVisible ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-warning-subtle text-warning">
              <ShieldAlert className="size-5" aria-hidden />
            </span>
            <div className="space-y-1">
              <h3 className="text-base font-semibold tracking-tight">
                No portfolio sections are enabled yet
              </h3>
              <p className="mx-auto max-w-md text-[0.8125rem] leading-relaxed text-muted-foreground">
                Your relationship manager has not yet enabled mutual fund or bond
                visibility on this account. Your documents remain available below.
              </p>
            </div>
            <Button asChild variant="secondary" size="sm">
              <a href={`mailto:${settings.support_email}`}>Contact your manager</a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <PortfolioSummary
            totals={totals}
            showMf={showMf}
            showBonds={showBonds}
            mfCount={mf.length}
            bondCount={bonds.length}
          />

          <div className="grid gap-4 xl:grid-cols-[1fr_1.35fr]">
            <Card>
              <CardHeader>
                <CardTitle>Asset allocation</CardTitle>
                <p className="text-[0.8125rem] text-muted-foreground">
                  By registrar and asset class, on current value.
                </p>
              </CardHeader>
              <CardContent>
                <AllocationDonut
                  slices={allocationSlices(totals)}
                  totalLabel="Portfolio"
                />
              </CardContent>
            </Card>

            <AppDownloadCard links={resolveAppLinks(settings)} />
          </div>

          <HoldingsPanel mf={mf} bonds={bonds} showMf={showMf} showBonds={showBonds} />
        </>
      )}

      {/* Stated neutrally: this discloses no holdings, only what the view covers. */}
      {!nothingVisible && (!showMf || !showBonds) ? (
        <p className="flex items-start gap-2 text-[0.75rem] leading-relaxed text-muted-foreground">
          <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {!showMf
              ? "Mutual funds are not enabled on your portal view, so they are excluded from the totals above."
              : "Bonds and debentures are not enabled on your portal view, so they are excluded from the totals above."}
          </span>
        </p>
      ) : null}

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>Latest documents</CardTitle>
            <p className="text-[0.8125rem] text-muted-foreground">
              {reports.length === 0
                ? "Statements and tax return files appear here as they are prepared."
                : `${reports.length} document${reports.length === 1 ? "" : "s"} on file${
                    returnsOnFile > 0
                      ? `, including ${returnsOnFile} tax return file${
                          returnsOnFile === 1 ? "" : "s"
                        }`
                      : ""
                  }.`}
          </p>
          </div>
          <Button asChild variant="ghost" size="sm" className="shrink-0">
            <Link href="/portal/reports">
              All documents
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <ReportsSection
            reports={reports}
            canDownload={permissions.can_download_reports}
            variant="compact"
            limit={4}
          />
        </CardContent>
      </Card>
    </div>
  );
}
