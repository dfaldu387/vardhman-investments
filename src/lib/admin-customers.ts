import "server-only";

import { query } from "@/lib/db";
import type { CustomerRow } from "@/components/admin/customers-view";
import type { AdminClientRow, AdminReportSummary } from "@/types/database";

export async function loadCustomerRows(): Promise<CustomerRow[]> {
  const [clients, documents] = await Promise.all([
    query<AdminClientRow>("SELECT * FROM admin_client_overview()"),
    query<AdminReportSummary>("SELECT * FROM admin_report_summary()"),
  ]);

  const docMap = new Map(documents.map((row) => [row.client_id, row]));

  return clients.map((row) => {
    const summary = docMap.get(row.client_id);
    return {
      ...row,
      document_count: Number(summary?.total_documents ?? 0),
      returns_filed: Number(summary?.returns_filed ?? 0),
    };
  });
}
