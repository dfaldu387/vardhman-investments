"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { fieldErrors, updatePermissionSchema } from "@/lib/validations";
import { NOT_AUTHORIZED, type ActionResult } from "./types";

const ALLOWED_PERMISSION_KEYS = ["view_mutual_funds", "view_bonds", "can_download_reports"] as const;
type PermissionKey = typeof ALLOWED_PERMISSION_KEYS[number];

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

  if (!ALLOWED_PERMISSION_KEYS.includes(key as PermissionKey)) {
    return { ok: false, error: "That permission key is not recognised." };
  }

  try {
    await query(
      `INSERT INTO client_permissions (client_id, ${key})
       VALUES ($1, $2)
       ON CONFLICT (client_id) DO UPDATE SET ${key} = EXCLUDED.${key}, updated_at = now()`,
      [clientId, value],
    );
    revalidatePath("/admin");
    revalidatePath("/admin/bonds");
    return { ok: true };
  } catch {
    return { ok: false, error: "The permission could not be saved. Please try again." };
  }
}
