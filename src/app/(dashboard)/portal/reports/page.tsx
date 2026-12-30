import type { Metadata } from "next";
import { getClientPermissions, requireClient } from "@/lib/auth";
import { query } from "@/lib/db";
import { getAppSettings } from "@/lib/settings";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { ReportsSection } from "@/components/portal/reports-section";
import type { ClientReport } from "@/types/database";

export const metadata: Metadata = { title: "Reports & returns" };

export default async function PortalReportsPage() {
  const { userId } = await requireClient();

  const [permissions, settings, reports] = await Promise.all([
    getClientPermissions(userId),
    getAppSettings(),
    query<ClientReport>(
      "SELECT * FROM client_reports WHERE client_id = $1 ORDER BY financial_year DESC, created_at DESC",
      [userId],
    ),
  ]);

  const years = new Set(reports.map((r) => r.financial_year)).size;
  const returnsFiled = reports.filter((r) => r.category === "returns").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & returns"
        description={
          reports.length === 0
            ? "Statements, capital gains summaries and your tax return files are published here as they are prepared."
            : `${reports.length} document${reports.length === 1 ? "" : "s"} across ${years} financial year${
                years === 1 ? "" : "s"
              }${returnsFiled > 0 ? `, including ${returnsFiled} tax return file${returnsFiled === 1 ? "" : "s"}` : ""}.`
        }
      />

      <Card>
        <CardContent className="pt-5">
          <ReportsSection
            reports={reports}
            canDownload={permissions.can_download_reports}
          />
        </CardContent>
      </Card>

      <p className="text-[0.75rem] leading-relaxed text-muted-foreground">
        Missing something you expected? Write to{" "}
        <a
          href={`mailto:${settings.support_email}`}
          className="num font-medium text-primary underline-offset-2 hover:underline"
        >
          {settings.support_email}
        </a>
        . Download links are generated on request and expire after a minute, so each
        download is tied to your own session.
      </p>
    </div>
  );
}
