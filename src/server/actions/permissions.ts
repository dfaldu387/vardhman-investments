"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, updatePermissionSchema } from "@/lib/validations";
import type { Database } from "@/types/database";
import { NOT_AUTHORIZED, type ActionResult } from "./types";

type PermissionUpsert =
  Database["public"]["Tables"]["client_permissions"]["Insert"];

/**
 * Flips one permission flag for one client.
 *
 * Three guards, intentionally redundant:
 *   1. Zod validates the payload shape.
 *   2. The session's role is checked here.
 *   3. `client_permissions_admin_all` RLS rejects the write regardless.
 */
export async function updateClientPermissionAction(input: {
  clientId: string;
  key: string;
  value: boolean;
}): Promise<ActionResult> {
  const parsed = updatePermissionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "That permission change was not understood.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const { clientId, key, value } = parsed.data;
  const supabase = await createClient();

  // Assigned after construction rather than as a computed property, so the
  // payload keeps its exact column types instead of widening to an index
  // signature that no longer matches the table's Insert type.
  const payload: PermissionUpsert = { client_id: clientId };
  payload[key] = value;

  const { error } = await supabase
    .from("client_permissions")
    .upsert(payload, { onConflict: "client_id" });

  if (error) {
    return {
      ok: false,
      error: "The permission could not be saved. Please try again.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/bonds");
  return { ok: true };
}
