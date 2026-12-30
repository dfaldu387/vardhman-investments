"use server";

import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { reportDownloadSchema } from "@/lib/validations";
import { NOT_AUTHORIZED, type ActionResult } from "./types";

const SIGNED_URL_TTL_SECONDS = 60;

/**
 * Issues a short-lived signed URL for a report.
 *
 * The `client-reports` bucket is private and clients hold no storage policy, so
 * the only route to the bytes is this action — and it mints a URL only after
 * `can_download_reports` has been verified for the row's owner. Revoking the
 * flag therefore blocks the download itself, not merely the button.
 */
export async function getReportDownloadUrlAction(input: {
  reportId: string;
}): Promise<ActionResult<{ url: string; filename: string }>> {
  const parsed = reportDownloadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That report reference was not understood." };
  }

  const session = await getSession();
  if (!session) return NOT_AUTHORIZED;

  const supabase = await createClient();

  // RLS limits this read to the caller's own rows (or everything, for an admin).
  const { data: report } = await supabase
    .from("client_reports")
    .select("id, client_id, title, file_url, financial_year")
    .eq("id", parsed.data.reportId)
    .maybeSingle();

  if (!report) return NOT_AUTHORIZED;

  if (session.profile.role !== "admin") {
    if (report.client_id !== session.userId) return NOT_AUTHORIZED;

    const { data: permissions } = await supabase
      .from("client_permissions")
      .select("can_download_reports")
      .eq("client_id", session.userId)
      .maybeSingle();

    if (!permissions?.can_download_reports) {
      return {
        ok: false,
        error:
          "Report downloads are not enabled on your account. Please contact your relationship manager.",
      };
    }
  }

  const admin = createAdminClient();
  const { data: signed, error } = await admin.storage
    .from("client-reports")
    .createSignedUrl(report.file_url, SIGNED_URL_TTL_SECONDS, { download: true });

  if (error || !signed?.signedUrl) {
    return {
      ok: false,
      error:
        "This statement is not available for download yet. Please contact your relationship manager.",
    };
  }

  const filename = `${report.financial_year.replace(/\s+/g, "-")}-${report.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}.pdf`;

  return { ok: true, data: { url: signed.signedUrl, filename } };
}
