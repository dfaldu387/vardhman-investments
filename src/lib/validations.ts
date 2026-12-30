import { z } from "zod";

/**
 * Every Server Action validates its input here before touching the database.
 * Keep these schemas aligned with the CHECK constraints in
 * supabase/migrations/0001_schema.sql.
 */

const uuid = z.string().uuid("Expected a valid client id.");

const money = z
  .coerce
  .number({ invalid_type_error: "Enter an amount in rupees." })
  .finite()
  .nonnegative("Amount cannot be negative.")
  .max(1_000_000_000_000, "Amount looks implausibly large.");

export const permissionKeySchema = z.enum([
  "view_mutual_funds",
  "view_bonds",
  "can_download_reports",
]);

export type PermissionKey = z.infer<typeof permissionKeySchema>;

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  view_mutual_funds: "Mutual funds",
  view_bonds: "Bonds & debentures",
  can_download_reports: "Report downloads",
};

export const updatePermissionSchema = z.object({
  clientId: uuid,
  key: permissionKeySchema,
  value: z.coerce.boolean(),
});

export const bondSchema = z
  .object({
    clientId: uuid,
    issuer: z
      .string()
      .trim()
      .min(3, "Issuer name must be at least 3 characters.")
      .max(160, "Issuer name is too long."),
    couponRate: z.coerce
      .number({ invalid_type_error: "Enter the annual coupon in percent." })
      .min(0, "Coupon cannot be negative.")
      .max(100, "Coupon cannot exceed 100%."),
    maturityDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker to choose a maturity date.")
      .refine((value) => !Number.isNaN(new Date(value).getTime()), "That date is not valid."),
    investedAmount: money,
    currentValue: money,
  })
  .strict();

export const updateBondSchema = bondSchema.extend({ bondId: uuid });

export const deleteBondSchema = z.object({ bondId: uuid });

export const reportDownloadSchema = z.object({ reportId: uuid });

export type BondInput = z.infer<typeof bondSchema>;

/** Collapses a ZodError into the `{ field: message }` shape the forms render. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
