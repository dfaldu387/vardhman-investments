import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadDocumentRows } from "@/lib/admin-documents";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { DocumentsLibrary } from "@/components/admin/documents-library";
import type { AdminReportSummary } from "@/types/database";

export const metadata: Metadata = { title: "Reports & returns" };

export default async function AdminReportsPage() {
  await requireAdmin();

  const supabase = await createClient();
  const [rows, summaryRes] = await Promise.all([
    loadDocumentRows(),
    supabase.rpc("admin_report_summary"),
  ]);

  if (summaryRes.error) throw new Error(summaryRes.error.message);
  const summary = (summaryRes.data as AdminReportSummary[] | null) ?? [];

  const clients = summary.map((row) => ({
    id: row.client_id,
    full_name: row.full_name,
    email: row.email,
  }));

  const returnsFiled = rows.filter((row) => row.category === "returns").length;
  const withoutDocuments = summary.filter((row) => Number(row.total_documents) === 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & returns"
        description={`${rows.length} document${rows.length === 1 ? "" : "s"} published across ${
          clients.length
        } client${clients.length === 1 ? "" : "s"} · ${returnsFiled} tax return file${
          returnsFiled === 1 ? "" : "s"
        }${withoutDocuments > 0 ? ` · ${withoutDocuments} client${withoutDocuments === 1 ? " has" : "s have"} nothing on file` : ""}.`}
      />

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <DocumentsLibrary rows={rows} clients={clients} />
        </CardContent>
      </Card>
    </div>
  );
}
