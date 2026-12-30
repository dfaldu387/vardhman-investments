import type { Metadata } from "next";
import { requireClient } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClientPermissions } from "@/lib/auth";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { ReportsSection } from "@/components/portal/reports-section";
import type { ClientReport } from "@/types/database";

export const metadata: Metadata = { title: "Reports" };

export default async function PortalReportsPage() {
  const { userId } = await requireClient();
  const permissions = await getClientPermissions(userId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_reports")
    .select("*")
    .eq("client_id", userId)
    .order("financial_year", { ascending: false })
    .order("title", { ascending: true });

  if (error) throw new Error(error.message);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & statements"
        description="Every document Vardhman Investment has published to your account, filed by financial year."
      />
      <Card>
        <CardContent className="pt-5">
          <ReportsSection
            reports={(data ?? []) as ClientReport[]}
            canDownload={permissions.can_download_reports}
          />
        </CardContent>
      </Card>
    </div>
  );
}
