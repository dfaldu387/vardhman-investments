import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { AppSettings } from "@/types/database";

export const FALLBACK_SETTINGS: AppSettings = {
  singleton: true,
  default_view_mutual_funds: true,
  default_view_bonds: true,
  default_can_download_reports: true,
  ios_app_url: null,
  android_app_url: null,
  support_email: "support@vardhmaninvestment.in",
  updated_at: new Date(0).toISOString(),
  updated_by: null,
};

/**
 * Firm settings, readable by any signed-in user (the portal needs the support
 * address and store links). Falls back to sane defaults if the row is missing,
 * so a half-migrated database degrades rather than crashes.
 */
export async function getAppSettings(): Promise<AppSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("*")
    .eq("singleton", true)
    .maybeSingle();

  return (data as AppSettings | null) ?? FALLBACK_SETTINGS;
}
