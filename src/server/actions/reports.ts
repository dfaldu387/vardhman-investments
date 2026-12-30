"use server";

import fs from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { UPLOAD_DIR } from "@/lib/env";
import {
  ACCEPTED_REPORT_TYPES,
  deleteReportSchema,
  fieldErrors,
  MAX_REPORT_BYTES,
  reportDownloadSchema,
  uploadReportSchema,
} from "@/lib/validations";
import { NOT_AUTHORIZED, type ActionResult } from "./types";

/** Returns an internal download URL served by the reports API route. */
export async function getReportDownloadUrlAction(input: {
  reportId: string;
}): Promise<ActionResult<{ url: string; filename: string }>> {
  const parsed = reportDownloadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That report reference was not understood." };
  }

  const session = await getSession();
  if (!session) return NOT_AUTHORIZED;

  const report = await queryOne<{ id: string; client_id: string; title: string; file_url: string; financial_year: string }>(
    "SELECT id, client_id, title, file_url, financial_year FROM client_reports WHERE id = $1",
    [parsed.data.reportId],
  );

  if (!report) return NOT_AUTHORIZED;

  if (session.profile.role !== "admin") {
    if (report.client_id !== session.userId) return NOT_AUTHORIZED;

    const perms = await queryOne<{ can_download_reports: boolean }>(
      "SELECT can_download_reports FROM client_permissions WHERE client_id = $1",
      [session.userId],
    );

    if (!perms?.can_download_reports) {
      return {
        ok: false,
        error: "Report downloads are not enabled on your account. Please contact your relationship manager.",
      };
    }
  }

  const filename = `${report.financial_year.replace(/\s+/g, "-")}-${report.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;

  return {
    ok: true,
    data: {
      url: `/api/reports/${report.id}/download`,
      filename,
    },
  };
}

function storagePath(clientId: string, financialYear: string, filename: string): string {
  const ext = (filename.split(".").pop() ?? "pdf").toLowerCase().replace(/[^a-z0-9]/g, "");
  const stamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  const fy = financialYear.replace(/\s+/g, "-").toLowerCase();
  return path.join("clients", clientId, fy, `${stamp}-${random}.${ext || "pdf"}`);
}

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
    return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a file to upload.", fieldErrors: { file: "Choose a file." } };
  }
  if (file.size > MAX_REPORT_BYTES) {
    return {
      ok: false,
      error: "That file is too large.",
      fieldErrors: { file: `Maximum ${Math.round(MAX_REPORT_BYTES / 1024 / 1024)} MB — this one is ${(file.size / 1024 / 1024).toFixed(1)} MB.` },
    };
  }
  if (!ACCEPTED_REPORT_TYPES.includes(file.type as (typeof ACCEPTED_REPORT_TYPES)[number])) {
    return { ok: false, error: "That file type is not accepted.", fieldErrors: { file: "Upload a PDF, image, spreadsheet or CSV." } };
  }

  const client = await queryOne<{ id: string; role: string }>(
    "SELECT id, role FROM profiles WHERE id = $1",
    [parsed.data.clientId],
  );

  if (!client || client.role !== "client") {
    return { ok: false, error: "That client could not be found." };
  }

  const relPath = storagePath(parsed.data.clientId, parsed.data.financialYear, file.name);
  const absPath = path.join(UPLOAD_DIR(), relPath);

  await fs.mkdir(path.dirname(absPath), { recursive: true });
  await fs.writeFile(absPath, Buffer.from(await file.arrayBuffer()));

  try {
    const row = await queryOne<{ id: string }>(
      `INSERT INTO client_reports
         (client_id, financial_year, title, category, note, file_url, file_size, mime_type, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (client_id, financial_year, category, title)
       DO UPDATE SET file_url = EXCLUDED.file_url, file_size = EXCLUDED.file_size,
                     mime_type = EXCLUDED.mime_type, note = EXCLUDED.note,
                     uploaded_by = EXCLUDED.uploaded_by
       RETURNING id`,
      [parsed.data.clientId, parsed.data.financialYear, parsed.data.title,
       parsed.data.category, parsed.data.note ?? null, relPath,
       file.size, file.type, session.userId],
    );

    if (!row) {
      await fs.unlink(absPath).catch(() => null);
      return { ok: false, error: "The document could not be saved. Please try again." };
    }

    revalidatePath("/admin/reports");
    revalidatePath("/admin/customers");
    revalidatePath("/portal");
    revalidatePath("/portal/reports");
    return { ok: true, data: { id: row.id } };
  } catch {
    await fs.unlink(absPath).catch(() => null);
    return { ok: false, error: "The document could not be saved. Please try again." };
  }
}

export async function deleteReportAction(input: { reportId: string }): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const parsed = deleteReportSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That document reference was not understood." };
  }

  const report = await queryOne<{ id: string; file_url: string }>(
    "SELECT id, file_url FROM client_reports WHERE id = $1",
    [parsed.data.reportId],
  );

  if (!report) return { ok: false, error: "That document could not be found." };

  try {
    await query("DELETE FROM client_reports WHERE id = $1", [parsed.data.reportId]);
  } catch {
    return { ok: false, error: "The document could not be removed. Please try again." };
  }

  await fs.unlink(path.join(UPLOAD_DIR(), report.file_url)).catch(() => null);

  revalidatePath("/admin/reports");
  revalidatePath("/admin/customers");
  revalidatePath("/portal");
  revalidatePath("/portal/reports");
  return { ok: true };
}
