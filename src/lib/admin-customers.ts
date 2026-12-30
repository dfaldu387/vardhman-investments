import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { CustomerRow } from "@/components/admin/customers-view";
import type { AdminClientRow, AdminReportSummary } from "@/types/database";

/**
 * The client book with document counts attached.
 *
 * Both halves are Postgres aggregates, so this is two round-trips regardless of
 * how many clients the firm has.
 */
export async function loadCustomerRows(): Promise<CustomerRow[]> {
  const supabase = await createClient();

  const [clientsRes, documentsRes] = await Promise.all([
    supabase.rpc("admin_client_overview"),
    supabase.rpc("admin_report_summary"),
  ]);

  if (clientsRes.error) throw new Error(clientsRes.error.message);
  if (documentsRes.error) throw new Error(documentsRes.error.message);

  const documents = new Map(
    ((documentsRes.data as AdminReportSummary[] | null) ?? []).map((row) => [
      row.client_id,
      row,
    ]),
  );

  return ((clientsRes.data as AdminClientRow[] | null) ?? []).map((row) => {
    const summary = documents.get(row.client_id);
    return {
      ...row,
      document_count: Number(summary?.total_documents ?? 0),
      returns_filed: Number(summary?.returns_filed ?? 0),
    };
  });
}
