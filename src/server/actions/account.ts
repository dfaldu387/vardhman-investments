"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { appSettingsSchema, fieldErrors, updateProfileSchema } from "@/lib/validations";
import { NOT_AUTHORIZED, type ActionResult } from "./types";

/**
 * Updates the caller's own contact details.
 *
 * Note what is *not* here: role, e-mail and PAN. Role is immutable from the
 * client by RLS (`profiles_update_self` re-asserts the existing value), e-mail
 * belongs to Supabase Auth, and PAN is held masked and changed only by the
 * owner as part of KYC.
 */
export async function updateProfileAction(input: {
  fullName: string;
  phone?: string;
}): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return NOT_AUTHORIZED;

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone ?? null,
    })
    .eq("id", session.userId);

  if (error) {
    return { ok: false, error: "Your details could not be saved. Please try again." };
  }

  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Firm-wide settings. Owner-only. */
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
    return {
      ok: false,
      error: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .update({
      default_view_mutual_funds: parsed.data.defaultViewMutualFunds,
      default_view_bonds: parsed.data.defaultViewBonds,
      default_can_download_reports: parsed.data.defaultCanDownloadReports,
      ios_app_url: parsed.data.iosAppUrl ?? null,
      android_app_url: parsed.data.androidAppUrl ?? null,
      support_email: parsed.data.supportEmail,
      updated_by: session.userId,
    })
    .eq("singleton", true);

  if (error) {
    return { ok: false, error: "Settings could not be saved. Please try again." };
  }

  revalidatePath("/settings");
  revalidatePath("/portal/app");
  return { ok: true };
}
