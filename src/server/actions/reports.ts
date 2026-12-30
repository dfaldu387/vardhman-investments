"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ACCEPTED_REPORT_TYPES,
  deleteReportSchema,
  fieldErrors,
  MAX_REPORT_BYTES,
  reportDownloadSchema,
  uploadReportSchema,
} from "@/lib/validations";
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


// ---------------------------------------------------------------- uploads ---

/** Safe object key: no traversal, no spaces, collision-resistant. */
function storageKey(clientId: string, financialYear: string, filename: string) {
  const ext = (filename.split(".").pop() ?? "pdf").toLowerCase().replace(/[^a-z0-9]/g, "");
  const stamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  const fy = financialYear.replace(/\s+/g, "-").toLowerCase();
  return `clients/${clientId}/${fy}/${stamp}-${random}.${ext || "pdf"}`;
}

/**
 * Publishes a document to a client's portal.
 *
 * Owner-only, three ways over: the session role is checked here, the storage
 * write goes through the service role *after* that check, and the metadata
 * insert is additionally gated by `client_reports_admin_all` RLS.
 */
export async function uploadReportAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const parsed = uploadReportSchema.safeParse({
    clientId: formData.get("clientId"),
    financialYear: formData.get("financialYear"),
    title: formData.get("title"),
    category: formData.get("category"),
    note: formData.get("note") ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a file to upload.", fieldErrors: { file: "Choose a file." } };
  }
  if (file.size > MAX_REPORT_BYTES) {
    return {
      ok: false,
      error: "That file is too large.",
      fieldErrors: {
        file: `Maximum ${Math.round(MAX_REPORT_BYTES / 1024 / 1024)} MB — this one is ${(
          file.size /
          1024 /
          1024
        ).toFixed(1)} MB.`,
      },
    };
  }
  if (!ACCEPTED_REPORT_TYPES.includes(file.type as (typeof ACCEPTED_REPORT_TYPES)[number])) {
    return {
      ok: false,
      error: "That file type is not accepted.",
      fieldErrors: { file: "Upload a PDF, image, spreadsheet or CSV." },
    };
  }

  const supabase = await createClient();

  // Confirm the target really is a client of this firm before writing anything.
  const { data: client } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", parsed.data.clientId)
    .maybeSingle();

  if (!client || client.role !== "client") {
    return { ok: false, error: "That client could not be found." };
  }

  const key = storageKey(parsed.data.clientId, parsed.data.financialYear, file.name);
  const admin = createAdminClient();

  const { error: uploadError } = await admin.storage
    .from("client-reports")
    .upload(key, file, { contentType: file.type, upsert: false });

  if (uploadError) {
    return { ok: false, error: "The file could not be stored. Please try again." };
  }

  const { data, error } = await supabase
    .from("client_reports")
    .upsert(
      {
        client_id: parsed.data.clientId,
        financial_year: parsed.data.financialYear,
        title: parsed.data.title,
        category: parsed.data.category,
        note: parsed.data.note ?? null,
        file_url: key,
        file_size: file.size,
        mime_type: file.type,
        uploaded_by: session.userId,
      },
      { onConflict: "client_id,financial_year,category,title" },
    )
    .select("id, file_url")
    .single();

  if (error || !data) {
    // Do not leave an orphan object behind if the metadata write failed.
    await admin.storage.from("client-reports").remove([key]);
    return { ok: false, error: "The document could not be saved. Please try again." };
  }

  revalidatePath("/admin/reports");
  revalidatePath("/admin/customers");
  revalidatePath("/portal");
  revalidatePath("/portal/reports");
  return { ok: true, data: { id: data.id } };
}

/** Removes a document and its stored object. Owner-only. */
export async function deleteReportAction(input: {
  reportId: string;
}): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const parsed = deleteReportSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That document reference was not understood." };
  }

  const supabase = await createClient();
  const { data: report } = await supabase
    .from("client_reports")
    .select("id, file_url")
    .eq("id", parsed.data.reportId)
    .maybeSingle();

  if (!report) return { ok: false, error: "That document could not be found." };

  const { error } = await supabase
    .from("client_reports")
    .delete()
    .eq("id", parsed.data.reportId);

  if (error) {
    return { ok: false, error: "The document could not be removed. Please try again." };
  }

  // Row first, object second: a stray object is recoverable, a row pointing at
  // nothing is not.
  await createAdminClient().storage.from("client-reports").remove([report.file_url]);

  revalidatePath("/admin/reports");
  revalidatePath("/admin/customers");
  revalidatePath("/portal");
  revalidatePath("/portal/reports");
  return { ok: true };
}
