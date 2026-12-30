import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ClientReport, ClientReport as Report } from "@/types/database";

export interface DocumentRow extends Report {
  client_name: string;
  client_email: string;
  client_can_download: boolean;
}

/**
 * Every published document with its client attached.
 *
 * Joined in application code rather than with an embedded select: the
 * relationship names in the generated types are hand-maintained here, and a
 * three-query join of a few hundred rows is cheaper than getting that wrong.
 */
export async function loadDocumentRows(): Promise<DocumentRow[]> {
  const supabase = await createClient();

  const [reportsRes, profilesRes, permissionsRes] = await Promise.all([
    supabase
      .from("client_reports")
      .select("*")
      .order("financial_year", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name, email").eq("role", "client"),
    supabase.from("client_permissions").select("client_id, can_download_reports"),
  ]);

  if (reportsRes.error) throw new Error(reportsRes.error.message);
  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (permissionsRes.error) throw new Error(permissionsRes.error.message);

  const profiles = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p as { id: string; full_name: string; email: string }]),
  );
  const downloads = new Map(
    (permissionsRes.data ?? []).map((p) => [p.client_id, p.can_download_reports]),
  );

  return ((reportsRes.data ?? []) as ClientReport[]).map((report) => {
    const profile = profiles.get(report.client_id);
    return {
      ...report,
      client_name: profile?.full_name ?? "Unknown client",
      client_email: profile?.email ?? "—",
      client_can_download: downloads.get(report.client_id) ?? false,
    };
  });
}
