import "server-only";

import { queryOne } from "@/lib/db";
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

export async function getAppSettings(): Promise<AppSettings> {
  const data = await queryOne<AppSettings>("SELECT * FROM app_settings WHERE singleton = true");
  return data ?? FALLBACK_SETTINGS;
}
