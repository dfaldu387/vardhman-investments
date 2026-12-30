"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bond_holdings")
    .insert({
      client_id: parsed.data.clientId,
      issuer: parsed.data.issuer,
      coupon_rate: parsed.data.couponRate,
      maturity_date: parsed.data.maturityDate,
      invested_amount: parsed.data.investedAmount,
      current_value: parsed.data.currentValue,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: "The bond could not be saved. Please try again." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/bonds");
  revalidatePath("/portal");
  return { ok: true, data: { id: data.id } };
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

  const supabase = await createClient();
  const { error } = await supabase
    .from("bond_holdings")
    .update({
      client_id: parsed.data.clientId,
      issuer: parsed.data.issuer,
      coupon_rate: parsed.data.couponRate,
      maturity_date: parsed.data.maturityDate,
      invested_amount: parsed.data.investedAmount,
      current_value: parsed.data.currentValue,
    })
    .eq("id", parsed.data.bondId);

  if (error) {
    return { ok: false, error: "The bond could not be updated. Please try again." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/bonds");
  revalidatePath("/portal");
  return { ok: true };
}

export async function deleteBondAction(input: { bondId: string }): Promise<ActionResult> {
  const parsed = deleteBondSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "That bond reference was not understood." };
  }

  const session = await getSession();
  if (!session || session.profile.role !== "admin") return NOT_AUTHORIZED;

  const supabase = await createClient();
  const { error } = await supabase
    .from("bond_holdings")
    .delete()
    .eq("id", parsed.data.bondId);

  if (error) {
    return { ok: false, error: "The bond could not be removed. Please try again." };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/bonds");
  revalidatePath("/portal");
  return { ok: true };
}
