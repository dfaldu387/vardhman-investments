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

// --------------------------------------------------------------- documents ---

export const reportCategorySchema = z.enum([
  "returns",
  "statement",
  "capital_gains",
  "tax_proof",
  "other",
]);

export type ReportCategoryKey = z.infer<typeof reportCategorySchema>;

export const REPORT_CATEGORY_LABELS: Record<ReportCategoryKey, string> = {
  returns: "Income tax return",
  statement: "Portfolio statement",
  capital_gains: "Capital gains",
  tax_proof: "Tax proof",
  other: "Other",
};

export const REPORT_CATEGORY_HINTS: Record<ReportCategoryKey, string> = {
  returns: "ITR filings and acknowledgements prepared for the client.",
  statement: "Periodic portfolio or account statements.",
  capital_gains: "Realised gain and loss statements for a financial year.",
  tax_proof: "80C / ELSS investment proofs.",
  other: "Anything that does not fit the categories above.",
};

/** 15 MB — comfortably above a scanned ITR pack, below anything abusive. */
export const MAX_REPORT_BYTES = 15 * 1024 * 1024;

export const ACCEPTED_REPORT_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
] as const;

export const ACCEPTED_REPORT_EXTENSIONS = ".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv";

export const financialYearSchema = z
  .string()
  .trim()
  .regex(/^FY \d{4}-\d{2}$/, "Choose a financial year.");

export const uploadReportSchema = z.object({
  clientId: uuid,
  financialYear: financialYearSchema,
  title: z
    .string()
    .trim()
    .min(3, "Give the document a title of at least 3 characters.")
    .max(160, "That title is too long."),
  category: reportCategorySchema,
  note: z.string().trim().max(500, "Keep the note under 500 characters.").optional(),
});

export const deleteReportSchema = z.object({ reportId: uuid });

// ----------------------------------------------------------------- account ---

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(120, "That name is too long."),
  phone: z
    .string()
    .trim()
    .max(20, "That phone number is too long.")
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v))
    .refine(
      (v) => v === undefined || /^[+]?[\d\s-]{7,20}$/.test(v),
      "Use digits, spaces, + or - only.",
    ),
});

const optionalHttpsUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === "" || v === undefined ? undefined : v))
  .refine(
    (v) => v === undefined || /^https:\/\/\S+$/i.test(v),
    "Enter a full https:// link, or leave it empty.",
  );

export const appSettingsSchema = z.object({
  defaultViewMutualFunds: z.coerce.boolean(),
  defaultViewBonds: z.coerce.boolean(),
  defaultCanDownloadReports: z.coerce.boolean(),
  iosAppUrl: optionalHttpsUrl,
  androidAppUrl: optionalHttpsUrl,
  supportEmail: z.string().trim().email("Enter a valid support e-mail address."),
});
