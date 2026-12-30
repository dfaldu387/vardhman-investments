"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import {
  bondSchema,
  deleteBondSchema,
  fieldErrors,
  updateBondSchema,
} from "@/lib/validations";
import { NOT_AUTHORIZED, type ActionResult } from "./types";

/** Shared shape of the bond form payload. */
export interface BondFormInput {
  clientId: string;
  issuer: string;
  couponRate: string | number;
  maturityDate: string;
  investedAmount: string | number;
  currentValue: string | number;
}

export async function createBondAction(
  input: BondFormInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = bondSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  try {
    const row = await queryOne<{ id: string }>(
      `INSERT INTO bond_holdings (client_id, issuer, coupon_rate, maturity_date, invested_amount, current_value)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [parsed.data.clientId, parsed.data.issuer, parsed.data.couponRate,
       parsed.data.maturityDate, parsed.data.investedAmount, parsed.data.currentValue],
    );
    if (!row) return { ok: false, error: "The bond could not be saved. Please try again." };
    revalidatePath("/admin");
    revalidatePath("/admin/bonds");
    revalidatePath("/portal");
    return { ok: true, data: { id: row.id } };
  } catch {
    return { ok: false, error: "The bond could not be saved. Please try again." };
  }
}

export async function updateBondAction(
  input: BondFormInput & { bondId: string },
): Promise<ActionResult> {
  const parsed = updateBondSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  try {
    await query(
      `UPDATE bond_holdings SET client_id=$1, issuer=$2, coupon_rate=$3,
       maturity_date=$4, invested_amount=$5, current_value=$6 WHERE id=$7`,
      [parsed.data.clientId, parsed.data.issuer, parsed.data.couponRate,
       parsed.data.maturityDate, parsed.data.investedAmount, parsed.data.currentValue,
       parsed.data.bondId],
    );
    revalidatePath("/admin");
    revalidatePath("/admin/bonds");
    revalidatePath("/portal");
    return { ok: true };
  } catch {
    return { ok: false, error: "The bond could not be updated. Please try again." };
  }
}

export async function deleteBondAction(input: { bondId: string }): Promise<ActionResult> {
  const parsed = deleteBondSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That bond reference was not understood." };
  }

  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  try {
    await query("DELETE FROM bond_holdings WHERE id = $1", [parsed.data.bondId]);
    revalidatePath("/admin");
    revalidatePath("/admin/bonds");
    revalidatePath("/portal");
    return { ok: true };
  } catch {
    return { ok: false, error: "The bond could not be removed. Please try again." };
  }
}
