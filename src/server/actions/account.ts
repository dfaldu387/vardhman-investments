"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { appSettingsSchema, fieldErrors, updateProfileSchema } from "@/lib/validations";
import { NOT_AUTHORIZED, type ActionResult } from "./types";

export async function updateProfileAction(input: {
  fullName: string;
  phone?: string;
}): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return NOT_AUTHORIZED;

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }

  try {
    await query(
      "UPDATE profiles SET full_name = $1, phone = $2 WHERE id = $3",
      [parsed.data.fullName, parsed.data.phone ?? null, session.userId],
    );
    revalidatePath("/profile");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, error: "Your details could not be saved. Please try again." };
  }
}

export async function updateAppSettingsAction(input: {
  defaultViewMutualFunds: boolean;
  defaultViewBonds: boolean;
  defaultCanDownloadReports: boolean;
  iosAppUrl?: string;
  androidAppUrl?: string;
  supportEmail: string;
}): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const parsed = appSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please correct the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }

  try {
    await query(
      `UPDATE app_settings SET
         default_view_mutual_funds = $1, default_view_bonds = $2,
         default_can_download_reports = $3, ios_app_url = $4,
         android_app_url = $5, support_email = $6, updated_by = $7
       WHERE singleton = true`,
      [parsed.data.defaultViewMutualFunds, parsed.data.defaultViewBonds,
       parsed.data.defaultCanDownloadReports, parsed.data.iosAppUrl ?? null,
       parsed.data.androidAppUrl ?? null, parsed.data.supportEmail, session.userId],
    );
    revalidatePath("/settings");
    revalidatePath("/portal/app");
    return { ok: true };
  } catch {
    return { ok: false, error: "Settings could not be saved. Please try again." };
  }
}
