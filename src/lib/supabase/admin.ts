import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Service-role client. Bypasses RLS entirely.
 *
 * Only for operations that are deliberately privileged — currently minting
 * signed report URLs after `can_download_reports` has been verified. Always
 * check authorization yourself before calling it; RLS will not do it for you.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(SUPABASE_URL(), SUPABASE_SERVICE_ROLE_KEY(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
